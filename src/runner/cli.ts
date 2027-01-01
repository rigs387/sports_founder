import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { parseArgs } from "node:util";
import { ContentValidationError, type GrowthCategory } from "../content";
import { anchorGenomeHints, GROWTH_TRACKS, MAX_SEED, type World } from "../sim";
import { RunBudget } from "./budget";
import type { CampaignPlan } from "./campaign";
import {
  DEFAULT_CONTENT_DIR,
  loadWorldFromDisk,
  withoutReversals,
  withoutSwings,
} from "./content-from-disk";
import { type DriftReport, driftPlans, runDrift } from "./drift";
import {
  type DifferentiationReport,
  differentiationPlans,
  RANKINGS,
  runDifferentiation,
} from "./experiment";
import {
  type BenchmarkReport,
  type CollapseReport,
  collapsePlans,
  contrastingAnchors,
  DIAL_PHASES,
  type DialsReport,
  dialsPlans,
  type ForksReport,
  forksPlans,
  type HardAnchorReport,
  hardAnchorPlans,
  type OptionsReport,
  optionsPlans,
  type PacingReport,
  pacingPlans,
  type RivalLowPoint,
  type RivalsPersistReport,
  rivalsPersistPlans,
  runBenchmark,
  runCollapse,
  runDials,
  runForks,
  runHardAnchor,
  runOptions,
  runPacing,
  runRivalsPersist,
  sampledAnchors,
  typicalAnchors,
} from "./experiments";
import { formatGenome, parseGenomeArg, randomGenome } from "./genome-arg";
import { BOT_IDS, type BotId, isBotId } from "./policy";
import { defaultWorkers, distinctPlans, type Play, type PlayedSummary, playAll } from "./pool";
import {
  aggregate,
  type CampaignResult,
  type CountryRow,
  campaignsCsv,
  championshipAggregate,
  countriesCsv,
  dealsAggregate,
  directorsAggregate,
  eventAggregate,
  federationAggregate,
  flagshipAggregate,
  growthAggregate,
  median,
  moneyAggregate,
  nodeOutcomesCsv,
  optionOutcomesCsv,
  relocationAggregate,
  remembersAggregate,
  resentmentAggregate,
  reversalsAggregate,
  rulesAggregate,
  spendAggregate,
  storiesAggregate,
  type TurnRow,
  ticketsAggregate,
  turnsCsv,
  venuesAggregate,
  youthAggregate,
} from "./report";
import { type ReversalReport, reversalPlans, runReversal } from "./reversal";
import { rivalLeaguesLine } from "./rival-league-facts";
import { rivalStarsLine } from "./rival-star-facts";
import { rivalTraditionsLine } from "./rival-tradition-facts";
import { starsLine } from "./star-story-facts";
import { swingsLine } from "./swing-facts";
import { traditionsLine } from "./tradition-facts";
import { earlyLine, windowsLines } from "./window-facts";

const EXPERIMENTS = [
  "differentiation",
  "collapse",
  "hard-anchor",
  "pacing",
  "dials",
  "forks",
  "options",
  "rivals",
  "benchmark",
  "drift",
  "reversal",
] as const;
type ExperimentId = (typeof EXPERIMENTS)[number];

/** Bots for hard-anchor and rivals unless --bots says otherwise. */
const EXPERIMENT_BOTS = ["builder", "greedy-spread", "anchor-turtle"];

const HELP = `Headless runner: plays seeded campaigns with no UI and writes a summary.

Every run states its plan (campaign count) first, prints progress every 15 s, and stops after the
first campaign if it is projected to run past --max-minutes. Keep runs small enough to watch.

Usage: npm run sim -- [options]
  --campaigns <n>    campaigns (plain run) or seeds per cell (experiments) (default 5; more
                     anchors beat more seeds for the same time)
  --max-minutes <n>  time budget; a run projected to take longer stops early (default 5)
  --turns <n>        maximum turns per campaign; a campaign stops early if it ends (default 100)
  --seed <n>         first seed; campaign i uses seed + i (default 1)
  --anchor <id>      anchor country (default: first country in content)
  --genome <spec>    preset id, "random" (a seeded random genome per campaign), or
                     [preset:]axis=option,... overrides (default: the first preset)
  --bot <id>         bot for plain runs, differentiation, pacing, options and benchmark:
                     ${BOT_IDS.join(", ")} (default builder)
  --experiment <list>
                     comma-separated, or "all":
                       differentiation  preset pairs on the same seeds and anchor must share fewer
                                        than half their top-10 countries by population share
                       collapse         anchor collapse rate for every anchor × bot (random
                                        genomes); every anchor must sometimes collapse under the
                                        naive bot named in config, which plays
                                        balanceTargets.naiveBotCollapseSeeds seeds per anchor (or
                                        --campaigns if higher)
                       hard-anchor      wins from the hard anchor, per bot; the best bot must
                                        win some of the time; and the builder from the
                                        harder anchors (balanceTargets.harderAnchors, stopping
                                        at the win), which must win at least once
                       pacing           turns to each PP tier and to the first win against the
                                        GDD budget table (campaigns stop at the win)
                       dials            the dial check: the builder holds each split in
                                        balanceTargets.dials for a whole campaign; no split may
                                        be the fastest through nearly every anchor and phase
                                        (start → tier 3 → tier 5 → the win)
                       forks            forced-side fork measurement: for each fork of one
                                        track (--track), the builder forced to each side on the
                                        same anchors and genomes; flags a side that is almost
                                        never the better pick (balanceTargets.forkSides)
                       options          per-option and per-growth-node outcomes from random
                                        genomes, per anchor (no option or node in more than 40%
                                        of top-quartile runs)
                       rivals           rivals persist: no rival's hardcore fans ever reach zero in
                                        any country or worldwide, for every anchor × bot (random
                                        genomes); reports the lowest rival share seen and where
                       benchmark        a 120-year campaign: time, save size, load time, and
                                        seconds per 100 turns against the ceiling
                                        (balanceTargets.secondsPer100Turns)
                       drift            the world without the player (GDD v1.47): the none bot
                                        with no player at all, one campaign per seed
                                        (--campaigns); each sport's world fans against the
                                        projection, leader changes, the ceiling and eliminations
                                        (give it --turns 340 --campaigns 3); gates balance runs
                       reversal         one forced reversal (--reversal), each seed played with
                                        and without it: the region year by year (GDD v1.49; give
                                        it 50 turns after the start)
  --anchors <ids>    anchors for collapse, rivals, pacing and options. Defaults:
                     collapse and rivals, a sample of balanceTargets.experimentAnchors markets
                     spread across the population range; pacing, the same sample drawn from
                     typical-size markets (balanceTargets.pacingAnchorPopulationQuantiles);
                     options, the median-population country of each climate
  --bots <ids>       bots for collapse (default: anchor-turtle,random, plus the naive bot), and
                     for hard-anchor and rivals (default: ${EXPERIMENT_BOTS.join(",")})
  --hard-anchor <id> anchor for hard-anchor (default: config balanceTargets.hardAnchor)
  --reversal <spec>  what the reversal experiment forces: country:sport[:turn[:cause]], sport
                     "none" for a cause without a rival (default turn 100, and the first cause
                     that fits), e.g. japan:baseball:100
  --track <id>       track for forks: grassroots, media, institutions or culture (default:
                     grassroots); one track's forks fit the time box
  --presets <ids>    presets for differentiation (default: all)
  --rivals <ids>     play only these rival sports (the sweep, GDD v1.45): a left-out rival's
                     hardcore fans return to "other sports" and its casual fans vanish; content
                     on disk is untouched (default: every rival)
  --no-swings        no rival sport booms or slumps (GDD v1.57), to compare with a run where they do
  --no-reversals     no reversal starts by itself (GDD v1.49), to compare with a run where they do
  --workers <n>      worker threads for campaigns; results are identical at any count, 1 plays
                     in this thread (default: one fewer than the cores, ${defaultWorkers()} here)
  --content <dir>    content directory (default: ./content)
  --out <dir>        output directory (default: runs/latest)

Writes summary.json, campaigns.csv, countries.csv, turns.csv (plain runs and differentiation only),
options.csv and nodes.csv (options experiment) and one JSON file per experiment. Every run also
prints the growth tracks report: levels opened, fork choices, units invested. Exits with code 1 if any
campaign produced an invalid state. Experiment misses are reported, not treated as errors.`;

function wholeNumber(value: string, name: string, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`--${name} must be a whole number from ${min} to ${max} (got "${value}")`);
  }
  return parsed;
}

const fmt = (value: number | null) =>
  value === null ? "-" : Math.round(value).toLocaleString("en-US");
const pct = (value: number) => `${(value * 100).toFixed(0)}%`;
const passFail = (passed: boolean) => (passed ? "PASS" : "FAIL");

interface Collected {
  results: CampaignResult[];
  turnRows: TurnRow[];
  countryRows: CountryRow[];
}

function listOf(value: string | undefined): string[] | undefined {
  return value === undefined ? undefined : value.split(",").filter((part) => part !== "");
}

function checkAnchors(world: World, anchors: string[]): string[] {
  for (const anchor of anchors) {
    if (!world.countries.some((country) => country.id === anchor)) {
      throw new Error(`Unknown anchor country "${anchor}"`);
    }
  }
  return anchors;
}

function checkBots(bots: string[]): BotId[] {
  return bots.map((bot) => {
    if (!isBotId(bot)) throw new Error(`Unknown bot "${bot}" (available: ${BOT_IDS.join(", ")})`);
    return bot;
  });
}

// ---- Printing ------------------------------------------------------------------------------

function printDifferentiation(report: DifferentiationReport): void {
  console.log(
    `\nDifferentiation: anchor ${report.anchorCountryId}, bot ${report.bot}, ${report.seeds.length} seed(s), up to ${report.turns} turns. Target: mean shared top-${report.topN} below ${report.sharedLimit}`,
  );
  for (const outcome of report.outcomes) {
    console.log(
      `  ${outcome.preset.padEnd(18)} median Fandom Score ${fmt(median(outcome.fandomScoreBySeed))}; collapsed on ${outcome.collapsedSeeds.length} seed(s)`,
    );
  }
  for (const ranking of RANKINGS) {
    const label =
      ranking === "byShare"
        ? "by population share (the criterion)"
        : "by raw Fandom Score (reference only)";
    console.log(`  Ranking ${label}:`);
    for (const pair of report.pairs) {
      const c = pair[ranking];
      console.log(
        `    ${passFail(c.passed)} ${pair.a} vs ${pair.b}: mean shared ${c.meanShared.toFixed(2)}; by seed [${c.sharedBySeed.join(", ")}]`,
      );
    }
    console.log(
      `    ${report.pairsPassed[ranking]} pair(s) passed, ${report.pairsFailed[ranking]} failed`,
    );
  }
  console.log(`  Differentiation criterion: ${report.passed ? "PASSED" : "FAILED"}`);
  console.log(
    "  With rule amendments (reported, not judged): mean shared top-10 by population share",
  );
  for (const pair of report.amended)
    console.log(`    ${pair.a} vs ${pair.b}: ${pair.meanShared.toFixed(2)}`);
}

function printCollapse(report: CollapseReport): void {
  console.log(
    `\nCollapse: ${report.seeds.length} seed(s) per anchor × bot (${report.naiveSeeds.length} for the naive bot, ${report.naiveBot}), random genomes, up to ${report.turns} turns`,
  );
  const bots = [...new Set(report.cells.map((cell) => cell.bot))];
  console.log(`  ${"anchor".padEnd(14)}${bots.map((bot) => bot.padStart(16)).join("")}`);
  const anchors = [...new Set(report.cells.map((cell) => cell.anchor))];
  for (const anchor of anchors) {
    const row = bots.map((bot) => {
      const cell = report.cells.find((c) => c.anchor === anchor && c.bot === bot);
      return (cell ? `${cell.collapses}/${cell.campaigns} ${pct(cell.rate)}` : "-").padStart(16);
    });
    console.log(`  ${anchor.padEnd(14)}${row.join("")}`);
  }
  const naive = report.cells.filter((cell) => cell.bot === report.naiveBot);
  const early = naive.reduce((sum, cell) => sum + cell.earlyCollapses, 0);
  const total = naive.reduce((sum, cell) => sum + cell.campaigns, 0);
  console.log(
    `  Collapses within ${report.earlyCollapseQuarters} quarters under ${report.naiveBot}: ${early}/${total} campaigns; all bots: ${report.cells.reduce((sum, cell) => sum + cell.earlyCollapses, 0)}/${report.cells.reduce((sum, cell) => sum + cell.campaigns, 0)}`,
  );
  const smallest = [...new Set(report.cells.map((cell) => cell.anchor))]
    .map((anchor) => ({ anchor, population: report.populations[anchor] ?? 0 }))
    .sort((a, b) => a.population - b.population)
    .slice(0, 4);
  console.log("  Collapse turns, four smallest anchors:");
  for (const { anchor } of smallest) {
    for (const cell of report.cells.filter((c) => c.anchor === anchor)) {
      console.log(
        `    ${anchor.padEnd(14)} ${cell.bot.padEnd(14)} ${cell.collapses}/${cell.campaigns}; turns [${cell.collapseTurns.join(", ")}]; median ${cell.medianCollapseTurn ?? "-"}`,
      );
    }
  }
  const safe = report.safeAnchorsUnderNaiveBot;
  console.log(
    `  No safe anchor: ${report.passed ? "PASSED" : "FAILED"}${safe.length > 0 ? ` (never collapsed under ${report.naiveBot}: ${safe.join(", ")})` : ""}`,
  );
}

function printHardAnchor(report: HardAnchorReport): void {
  console.log(
    `\nHard anchor ${report.anchor}: ${report.seeds.length} seed(s) per bot, random genomes, up to ${report.turns} turns`,
  );
  for (const bot of report.bots) {
    console.log(
      `  ${bot.bot.padEnd(14)} won ${bot.wins}/${bot.campaigns} (median win turn ${fmt(bot.medianWinTurn)}); reached #1 in ${bot.reachedFirst}; final ranks ${JSON.stringify(bot.finalRanks)}; collapsed ${bot.collapses}/${bot.campaigns}; median turns played ${fmt(bot.medianTurnsSurvived)}; peak tiers ${JSON.stringify(bot.peakTiers)}`,
    );
  }
  console.log(
    `  Hard anchors are winnable: ${report.passed ? `PASSED (best bot ${report.bestBot})` : "FAILED (no bot won)"}`,
  );
  const harder = report.harder;
  console.log(
    `
Harder anchors (GDD v1.45): ${harder.bot}, ${harder.seeds.length} seed(s) each, random genomes, up to ${report.turns} turns, stopping at the win`,
  );
  for (const anchor of harder.anchors) {
    const mine = harder.campaigns.filter((c) => c.anchor === anchor);
    const runs = mine.map((c) =>
      c.wonTurn !== null
        ? `seed ${c.seed} won turn ${c.wonTurn} (year ${c.wonYears?.toFixed(1) ?? "-"})`
        : `seed ${c.seed} ${c.collapsed ? `collapsed turn ${c.turnsPlayed}` : `no win, rank ${c.rank}`}${c.reachedFirst ? " (reached #1)" : ""}, peak tier ${c.peakTier}`,
    );
    console.log(`  ${anchor.padEnd(14)} ${runs.join("; ")}`);
  }
  console.log(
    `  Harder anchors, at least one win: ${harder.passed ? `PASSED (${harder.wins}/${harder.campaigns.length})` : `FAILED (0/${harder.campaigns.length})`}`,
  );
}

function printForks(report: ForksReport): void {
  console.log(
    `
Forced-side forks, ${report.track}: builder, anchors ${report.anchors.length} × ${report.seeds.length} seed(s) a side, up to ${report.turns} turns, stopping at the win; ties within ${pct(report.tieShare)}, flagged when a side's share is below ${pct(report.minShare)} beyond noise`,
  );
  for (const fork of report.forks) {
    if (fork.pairs === 0) {
      console.log(
        `  ${fork.forkId}: never reached by both sides before the end (${fork.unreached} pairs)`,
      );
      continue;
    }
    const sides = fork.sides
      .map(
        (side) =>
          `${side.flagged ? "FLAG " : ""}${side.node} better in ${side.better}/${fork.pairs} (${pct(side.share ?? 0)}, at most ${pct(side.upperBound ?? 0)}), won ${side.wins}`,
      )
      .join("; ");
    console.log(
      `  ${fork.forkId}: ${sides}${fork.unreached ? `; ${fork.unreached} pair(s) unreached` : ""}`,
    );
  }
  console.log(`  Fork sides are real choices: ${report.passed ? "PASSED" : "FAILED"}`);
}

function printPacing(report: PacingReport): void {
  console.log(
    `\nPacing: anchors ${report.anchors.join(", ")}, bot ${report.bot}, ${report.seeds.length} seed(s) each, up to ${report.turns} turns, tolerance ±${pct(report.tolerance)}`,
  );
  for (const tier of report.tiers) {
    console.log(
      `  ${tier.judged ? passFail(tier.withinTolerance) : "WAIT"} ${tier.tier === "win" ? "first win" : `tier ${tier.tier}`}: target year ${tier.targetYear} (allowed ${tier.allowedRange[0]}–${tier.allowedRange[1]}); median year ${tier.medianYear === null ? "-" : tier.medianYear.toFixed(1)} (turn ${fmt(tier.medianTurn)}); reached ${tier.reached}/${tier.of}`,
    );
  }
  for (const level of report.levels)
    console.log(
      `  ${passFail(level.within)} levels open at ${level.tier === "win" ? "the win" : `tier ${level.tier}`}: target ${level.target[0]}–${level.target[1]} of the growth levels; median ${fmt(level.median)}; reached ${level.campaigns}/${report.campaigns}`,
    );
  if (report.tiers.some((tier) => !tier.judged))
    console.log(
      "  WAIT: tier arrivals are reported, not judged, until the remaining rivals are built (GDD v1.44 item 13)",
    );
  console.log(`  Pacing criterion: ${report.passed ? "PASSED" : "FAILED"}`);
}

/** Whether item i of n is one of `count` evenly spread picks. */
function isSampled(i: number, n: number, count: number): boolean {
  if (count >= n) return true;
  const picks = new Set(
    Array.from({ length: count }, (_, k) => Math.round((k * (n - 1)) / Math.max(1, count - 1))),
  );
  return picks.has(i);
}

function printDials(report: DialsReport): void {
  console.log(
    `\nDial check: anchors ${report.anchors.join(", ")}, builder, ${report.seeds.length} seed(s) each, splits ${report.splits.join(", ")}, up to ${report.turns} turns; ties within ${pct(report.tieShare)} of the fastest`,
  );
  for (const cell of report.cells) {
    const times = report.splits
      .map((split) => {
        const t = cell.turns[split];
        return `${split} ${t === null || t === undefined ? "-" : t.toFixed(1)}`;
      })
      .join(", ");
    console.log(
      `  ${cell.anchor.padEnd(14)} ${cell.phase.padEnd(5)} best ${cell.best ?? (cell.tied.length ? `tie (${cell.tied.join(", ")})` : "none finished")}: ${times}`,
    );
  }
  for (const phase of DIAL_PHASES)
    console.log(
      `  ${phase} phase, clear best: ${Object.entries(report.byPhase[phase])
        .map(([split, n]) => `${split} ${n}`)
        .join(", ")}`,
    );
  console.log(
    `  Clear best across ${report.cells.length} anchor-phase cells: ${report.clearBest
      .map((e) => `${e.split} ${e.cells} (${pct(e.share)})`)
      .join(", ")}; limit ${pct(report.dominanceShare)}`,
  );
  console.log(`  Dial criterion: ${report.passed ? "PASSED" : "FAILED"}`);
}

function printOptions(report: OptionsReport): void {
  console.log(
    `\nOptions: ${report.seeds.length} random genome(s) per anchor, bot ${report.bot}, up to ${report.turns} turns. Limit: an option fails when its top-quartile share is above ${pct(report.dominanceLimit)} beyond sampling noise (lower bound at z ${report.dominanceZ})`,
  );
  for (const entry of report.byAnchor) {
    const above = entry.aboveLimit.length === 0 ? "none" : entry.aboveLimit.join(", ");
    console.log(`  ${entry.anchor.padEnd(14)} above limit: ${above}`);
  }
  const combined =
    report.combined.aboveLimit.length === 0 ? "none" : report.combined.aboveLimit.join(", ");
  console.log(`  ${"all anchors".padEnd(14)} above limit: ${combined}`);
  console.log(
    "  Growth tree nodes owned in more than the limit of top-quartile runs, per strategy. A node fails only when every bot owns it past the limit: otherwise it is that bot's signature, not a dominant node.",
  );
  for (const entry of report.nodes.byBot) {
    const above =
      entry.combined.aboveLimit.length === 0 ? "none" : entry.combined.aboveLimit.join(", ");
    console.log(`    ${entry.bot.padEnd(14)} (${entry.genomesPerAnchor} genomes/anchor) ${above}`);
  }
  console.log(
    `    ${"every bot".padEnd(14)} ${report.nodes.aboveLimitForEveryBot.length === 0 ? "none" : report.nodes.aboveLimitForEveryBot.join(", ")}`,
  );
  const shares = report.nodes.combined.outcomes
    .map(
      (o) =>
        `${o.nodeId} ${o.topQuartileShare === null ? "-" : pct(o.topQuartileShare)} (all ${o.ownedShare === null ? "-" : pct(o.ownedShare)})`,
    )
    .join("; ");
  console.log(
    `    top-quartile ownership, ${report.bot} (all its campaigns in brackets): ${shares}`,
  );
}

function printGrowth(growth: ReturnType<typeof growthAggregate>, campaigns: number): void {
  const d = growth.nodesBoughtPerCampaign;
  console.log(
    `  Growth tracks: levels opened per campaign min ${fmt(d.min)}, median ${fmt(d.median)}, max ${fmt(d.max)}; units invested at the end median ${fmt(growth.finalInvested.median)} (a unit is a quarter of base Prestige income)`,
  );
  console.log(
    `  Levels open at each milestone (median, target): ${growth.nodesAtTier
      .map(
        (t) =>
          `${t.tier === "win" ? "the win" : `tier ${t.tier}`} ${t.median === null ? "-" : fmt(t.median)} [${t.target[0]}-${t.target[1]}]${t.median === null ? "" : t.within ? "" : " MISS"} (${t.campaigns})`,
      )
      .join("; ")}`,
  );
  console.log(
    `  Forks: ${growth.forks
      .map(
        (fork) =>
          `${fork.forkId} ${Object.entries(fork.choices)
            .map(([choice, n]) => `${choice} ${n}`)
            .join(" / ")}`,
      )
      .join("; ")}`,
  );
  console.log(
    `  Levels opened (campaigns of ${campaigns}, median turn): ${growth.nodes
      .map((node) => `${node.nodeId} ${node.boughtIn} (t${fmt(node.medianTurnBought)})`)
      .join("; ")}`,
  );
  console.log(
    `  Invested and levels open (medians): ${growth.timeline
      .filter((point) => point.campaigns > 0)
      .map(
        (point) =>
          `turn ${point.turn}: ${fmt(point.medianInvested)} units, ${fmt(point.medianLevels)} levels (${point.campaigns})`,
      )
      .join("; ")}`,
  );
}

function printEvents(events: ReturnType<typeof eventAggregate>, dollarsPerCash: number): void {
  const byCard: Record<string, string[]> = {};
  for (const [key, n] of Object.entries(events.answers)) {
    const [card, choice] = key.split("/");
    const list = byCard[card ?? ""] ?? [];
    list.push(`${choice} ${n}`);
    byCard[card ?? ""] = list;
  }
  console.log(
    `  Event decisions: PP spent on choices median ${fmt(events.ppSpentOnEvents.median)}, max ${fmt(events.ppSpentOnEvents.max)}; ${Object.entries(
      byCard,
    )
      .map(([card, choices]) => `${card} ${choices.join(" / ")}`)
      .join("; ")}`,
  );
  // Late card rewards by kind (GDD v1.39): what cards paid in place of PP from the late tiers.
  const late = events.lateRewards;
  const billions = (cash: number | null) =>
    `$${(((cash ?? 0) * dollarsPerCash) / 1e9).toFixed(2)}B`;
  console.log(
    `  Late card rewards (per campaign, median): ${fmt(late.cards.median)} cards paid one; ${billions(late.seatCash.median)} into the seat league, ${billions(late.leagueCash.median)} into other leagues; tradition strength ${(late.tradition.median ?? 0).toFixed(2)}; card PP gained at the late tiers ${fmt(late.latePP.median)}, PP added by the late income share ${fmt(late.incomePP.median)}`,
  );
}

const lowPoint = (low: RivalLowPoint | null, asShare: boolean) =>
  low === null
    ? "-"
    : `${asShare ? `${(low.value * 100).toFixed(3)}% of the population` : `${(low.value * 100).toFixed(1)}% of its starting hardcore`} (${low.sportId} in ${low.countryId}, turn ${low.turn}; anchor ${low.anchor}, ${low.bot}, seed ${low.seed})`;

function printRivalsPersist(report: RivalsPersistReport): void {
  console.log(
    `\nRivals persist: ${report.anchors.length} anchor(s) × bots ${report.bots.join(", ")} × ${report.seeds.length} seed(s), random genomes, up to ${report.turns} turns (${report.campaigns} campaigns)`,
  );
  console.log(
    `  Lowest rival hardcore share in any country: ${lowPoint(report.lowestShare, true)}`,
  );
  console.log(
    `  Lowest rival hardcore vs its start there: ${lowPoint(report.lowestRetained, false)}`,
  );
  const global = report.lowestGlobalShare;
  console.log(
    `  Lowest rival world hardcore share: ${global === null ? "-" : `${(global.value * 100).toFixed(2)}% (${global.sportId}; anchor ${global.anchor}, ${global.bot}, seed ${global.seed})`}`,
  );
  const worst = [...report.cells]
    .filter((cell) => cell.lowestRetained !== null)
    .sort((a, b) => (a.lowestRetained?.value ?? 1) - (b.lowestRetained?.value ?? 1))
    .slice(0, 5);
  console.log("  Cells where rivals kept the least of their starting base:");
  for (const cell of worst) {
    console.log(`    ${cell.anchor} / ${cell.bot}: ${lowPoint(cell.lowestRetained, false)}`);
  }
  console.log(
    `  Eliminations: ${report.eliminations.length}${
      report.eliminations.length > 0
        ? ` (${report.eliminations
            .slice(0, 10)
            .map((e) => `${e.sportId} in ${e.countryId}, ${e.anchor}/${e.bot}/seed ${e.seed}`)
            .join("; ")})`
        : ""
    }`,
  );
  console.log(`  Rivals persist criterion: ${report.passed ? "PASSED" : "FAILED"}`);
}

function printRivalActivity(agg: ReturnType<typeof aggregate>): void {
  const peak = agg.peakPlayerHardcoreShare;
  const share = (value: number | null) => (value === null ? "-" : pct(value));
  console.log(
    `  Peak player hardcore share of any country (per campaign): min ${share(peak.min)}, p10 ${share(peak.p10)}, median ${share(peak.median)}, p90 ${share(peak.p90)}, max ${share(peak.max)}; above 25% in ${peak.above25Percent}/${agg.campaigns}, above 50% in ${peak.above50Percent}/${agg.campaigns}`,
  );
  const wins = agg.wins;
  console.log(
    `  Wins: ${wins.won}/${agg.campaigns}; win turn median ${fmt(wins.turn.median)} (p10 ${fmt(wins.turn.p10)}, p90 ${fmt(wins.turn.p90)}), in-game years median ${fmt(wins.years.median)}; reached #1 in ${wins.reachedFirst}/${agg.campaigns}, first at turn median ${fmt(wins.firstTopTurn.median)}; longest win hold median ${fmt(wins.longestTopStreak.median)}, max ${fmt(wins.longestTopStreak.max)} turns; #1 lost ${wins.rankOneLosses} time(s), before the win in ${wins.lostBeforeWin}/${wins.reachedFirst} campaigns that reached #1; anchor collapses after a win ${wins.birthplaceOutlived}`,
  );
  const after = wins.afterWin;
  if (after.playedOn > 0) {
    console.log(
      `  After the win (reported only, GDD v1.47 topic 4): ${after.playedOn} campaign(s) played on; #1 lost in ${after.lost}/${after.playedOn}, first at median ${fmt(after.firstLoss.median)} turns after the win (min ${fmt(after.firstLoss.min)}); share of turns after the win at #1 median ${share(after.topShare.median)} (min ${share(after.topShare.min)})`,
    );
  }
  const overtake = agg.anchorOvertakeYears;
  console.log(
    `  Years until the player's hardcore fans outnumber every rival's in the anchor: overtook in ${overtake.overtook}/${overtake.of}; median ${overtake.median === null ? "-" : overtake.median.toFixed(1)}, p10 ${overtake.p10 === null ? "-" : overtake.p10.toFixed(1)}, p90 ${overtake.p90 === null ? "-" : overtake.p90.toFixed(1)}`,
  );
  // The combined-defense watch (GDD v1.45 topic 8): a per-country cap becomes a decision only
  // if countermoves pile up in single countries.
  const defense = agg.combinedDefense;
  const top = defense.highest;
  console.log(
    `  Combined defense, the most countermoves bought in one country in one quarter (per campaign): median ${fmt(defense.median)}, p90 ${fmt(defense.p90)}, max ${fmt(defense.max)}${top ? ` (${top.countryId}, turn ${top.turn}, ${top.rivals} rival(s); anchor ${top.anchor}, ${top.bot}, seed ${top.seed})` : ""}; from two or more rivals in ${defense.severalRivals}/${agg.campaigns}`,
  );
  for (const rival of agg.rivals) {
    const m = rival.medianPerCampaign as Record<string, number | null>;
    const n = (key: string) => fmt(m[key] ?? null);
    console.log(
      `  ${rival.sportId} (median per campaign): budget spent ${n("budgetSpent")}; escalations ${n("escalations")}, de-escalations ${n("deescalations")}; countermoves ${n("countermoves")} (reclaim ${n("reclaim")}, media blitz ${n("mediaBlitz")}, youth programs ${n("youthPrograms")}, broadcast deal ${n("broadcastDeal")}, sponsor lockout ${n("sponsorLockout")}, rule copying ${n("ruleCopying")}); against rivals: escalations ${n("contestEscalations")}, countermoves ${n("contestCountermoves")}, targeted ${n("contestTargeted")}; anchor hardcore share ${share(m.anchorHardcoreShareStart ?? null)} → ${share(m.anchorHardcoreShareEnd ?? null)}; peak anchor level ${JSON.stringify(rival.peakAnchorLevels)}; campaigns with an elimination ${rival.campaignsWithEliminations}`,
    );
  }
}

function printDrift(world: World, report: DriftReport): void {
  const name = (id: string) => world.names.sports[id] ?? id;
  const verdict = (passed: boolean) => (passed ? "met" : "MISSED");
  console.log(
    `
Drift (no player, ${report.campaigns} campaign(s); world fans ÷ the start at years ${report.years.join(", ")}; the end judged within ±${pct(report.tolerance)} of the projection):`,
  );
  for (const sport of report.sports)
    console.log(
      `  ${name(sport.sportId).padEnd(18)} ${sport.medianRatio.map((r) => r.toFixed(3)).join(" ")} (projected ${sport.projectedRatio.map((r) => r.toFixed(2)).join(" ")}); worst end ${sport.worstEndRatio.toFixed(3)} of the projected ${(sport.projected / 1e6).toFixed(0)}M ${verdict(sport.passed)}`,
    );
  const leaders = report.leaderChangeShare;
  console.log(
    `  Leader changes: worst ${pct(leaders.worst)} of countries (limit ${pct(leaders.limit)}) ${verdict(leaders.passed)}${leaders.countries.length > 0 ? `: ${leaders.countries.slice(0, 12).join(", ")}${leaders.countries.length > 12 ? ", ..." : ""}` : ""}`,
  );
  const top = report.ceiling.worst;
  console.log(
    `  Ceiling: highest total hardcore ${top.share.toFixed(3)} (${top.countryId}, ${top.year}) against ${report.ceiling.limit} ${verdict(report.ceiling.passed)}`,
  );
  console.log(
    `  Eliminations: ${report.eliminated.length === 0 ? "none" : report.eliminated.join(", ")} ${verdict(report.eliminated.length === 0)}`,
  );
  const moves = Object.entries(report.contest.countermoves);
  console.log(
    `  Rival against rival (median per campaign): ${report.contest.escalations} escalations; countermoves ${moves.length === 0 ? "none" : moves.map(([kind, n]) => `${kind} ${n}`).join(", ")}`,
  );
  console.log(`  ${rivalLeaguesLine(report.rivalLeagues)}`);
  const { swings } = report;
  const { min, max } = swings.band;
  console.log(
    `  With booms and slumps: some rival moved 10% in ${pct(swings.moved)} of five-year spans (target ${pct(min)} to ${pct(max)}), 20% in ${pct(swings.movedFar)}; leader changes worst ${pct(swings.leaderChanges)} (limit ${pct(leaders.limit)}); eliminations ${swings.eliminated.length === 0 ? "none" : swings.eliminated.join(", ")} ${verdict(swings.passed)}`,
  );
  console.log(`  ${swingsLine(swings.tallies)}`);
  console.log(`  Drift check: ${report.passed ? "PASSED" : "FAILED"}`);
}

function printBenchmark(report: BenchmarkReport): void {
  console.log(
    `\nBenchmark: ${report.targetYears}-year campaign from ${report.anchor}, bot ${report.bot}`,
  );
  for (const attempt of report.attempts) {
    console.log(
      `  seed ${attempt.seed}: ${attempt.collapsed ? "collapsed" : "completed"} after ${attempt.yearsPlayed} year(s)`,
    );
  }
  if (!report.completed) {
    console.log("  No attempt lasted the full span; nothing was measured.");
    return;
  }
  console.log(
    `  ${report.turnsPlayed} turns in ${report.simulateMs.toFixed(0)} ms; ${report.wonTurn === null ? "no win" : `won on turn ${report.wonTurn}`}; save ${(report.saveBytes / 1024).toFixed(0)} KB uncompressed JSON; serialize ${report.serializeMs.toFixed(0)} ms; load ${report.loadMs.toFixed(0)} ms; ${report.landmarks} landmarks; ${report.yearlySnapshots} yearly snapshots`,
  );
  console.log(
    `  Speed: ${report.secondsPer100Turns?.toFixed(2) ?? "-"} s per 100 turns against a ceiling of ${report.ceiling} s: ${report.withinCeiling ? "PASS" : "MISSED"}`,
  );
}

/** "country:sport[:turn[:cause]]" (--reversal). */
function parseReversal(spec: string, world: World) {
  const [country = "", sport = "", turn = "100", cause] = spec.split(":");
  checkAnchors(world, [country]);
  if (sport !== "none" && !world.rivals.some((rival) => rival.id === sport))
    throw new Error(`--reversal: unknown rival sport "${sport}"`);
  const { causes } = world.config.reversals;
  const found = causes.find((c) => (cause ? c.id === cause : c.rival === (sport !== "none")));
  if (!found) throw new Error(`--reversal: no cause "${cause ?? ""}" fits`);
  return {
    countryId: country,
    sportId: sport === "none" ? null : sport,
    turn: wholeNumber(turn, "reversal turn", 1, 100_000),
    causeId: found.id,
  };
}

function printReversal(report: ReversalReport): void {
  const { settings } = report;
  const m = (value: number) => (value / 1e6).toFixed(2);
  const change = (value: number) => `${value > 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;
  console.log(
    `\nReversal: ${settings.causeId}, ${settings.sportId ?? "no rival"}, from ${settings.countryId} on turn ${settings.turn}; anchor ${settings.anchor}, bot ${settings.bot}. Fans in millions, without → with`,
  );
  for (const pair of report.pairs) {
    console.log(
      `  Seed ${pair.seed}: reached ${pair.reached.map((r) => `${r.countryId} (year ${r.year})`).join(", ") || "no neighbor"}`,
    );
    for (const country of pair.countries) {
      console.log(`    ${country.countryId}`);
      country.with.forEach((now, y) => {
        const was = country.without[y];
        if (!was) return;
        const before = was.playerCasual + was.playerHardcore;
        const after = now.playerCasual + now.playerHardcore;
        console.log(
          `      year ${String(now.year).padStart(2)}: mine ${m(before)} → ${m(after)} (${change(before > 0 ? after / before - 1 : 0)}), hardcore ${m(was.playerHardcore)} → ${m(now.playerHardcore)}; rival ${m(was.rivalFans)} → ${m(now.rivalFans)}; league ${was.tier ?? "none"} → ${now.tier ?? "none"}; rank ${was.localRank} → ${now.localRank}`,
        );
      });
    }
    console.log("    the region");
    for (const row of pair.region)
      console.log(
        `      year ${String(row.year).padStart(2)}: mine ${m(row.without)} → ${m(row.with)} (${change(row.change)}); rival ${m(row.rivalWithout)} → ${m(row.rivalWith)}`,
      );
    if (pair.lowest)
      console.log(`    Lowest: ${change(pair.lowest.change)} in year ${pair.lowest.year}`);
  }
}

// ---- Main ----------------------------------------------------------------------------------

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      // No default here: the dial check uses its own seed count unless --campaigns is given.
      campaigns: { type: "string" },
      "max-minutes": { type: "string", default: "5" },
      turns: { type: "string", default: "100" },
      seed: { type: "string", default: "1" },
      anchor: { type: "string" },
      genome: { type: "string" },
      bot: { type: "string", default: "builder" },
      experiment: { type: "string" },
      anchors: { type: "string" },
      bots: { type: "string" },
      "hard-anchor": { type: "string" },
      track: { type: "string" },
      reversal: { type: "string" },
      presets: { type: "string" },
      rivals: { type: "string" },
      "no-reversals": { type: "boolean", default: false },
      "no-swings": { type: "boolean", default: false },
      workers: { type: "string" },
      content: { type: "string", default: DEFAULT_CONTENT_DIR },
      out: { type: "string", default: "runs/latest" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) {
    console.log(HELP);
    return 0;
  }

  const campaigns = wholeNumber(values.campaigns ?? "5", "campaigns", 1, 100_000);
  const turns = wholeNumber(values.turns, "turns", 1, 100_000);
  const maxMinutes = wholeNumber(values["max-minutes"], "max-minutes", 1, 10_000);
  const firstSeed = wholeNumber(values.seed, "seed", 0, MAX_SEED - campaigns + 1);
  const contentDir = resolve(values.content);
  const rivals = listOf(values.rivals);
  const calm = values["no-reversals"];
  const loaded = loadWorldFromDisk(contentDir, rivals);
  const quiet = calm ? withoutReversals(loaded) : loaded;
  const still = values["no-swings"];
  const world = still ? withoutSwings(quiet) : quiet;
  const workers =
    values.workers === undefined
      ? defaultWorkers()
      : wholeNumber(values.workers, "workers", 1, 256);
  const anchor = checkAnchors(world, [values.anchor ?? world.countries[0]?.id ?? ""])[0] ?? "";
  const bot = checkBots([values.bot])[0] ?? "greedy-spread";
  const seeds = Array.from({ length: campaigns }, (_, i) => firstSeed + i);

  const requested = listOf(values.experiment) ?? [];
  const experiments: ExperimentId[] = requested.includes("all")
    ? [...EXPERIMENTS]
    : requested.map((id) => {
        if (!(EXPERIMENTS as readonly string[]).includes(id)) {
          throw new Error(`Unknown experiment "${id}" (available: ${EXPERIMENTS.join(", ")}, all)`);
        }
        return id as ExperimentId;
      });

  const naiveBotId = world.config.balanceTargets.naiveBot;
  if (!isBotId(naiveBotId)) {
    throw new Error(
      `content/config.yaml balanceTargets.naiveBot "${naiveBotId}" is not a bot (${BOT_IDS.join(", ")})`,
    );
  }
  const bots = checkBots(listOf(values.bots) ?? ["anchor-turtle", "random"]);
  const configuredHardAnchor = world.config.balanceTargets.hardAnchor;
  const hardAnchor =
    checkAnchors(world, [values["hard-anchor"] ?? configuredHardAnchor])[0] ?? configuredHardAnchor;
  const listedAnchors = listOf(values.anchors);
  // The listed anchors, else the experiment's small default sample. There is deliberately no way to
  // play every market: that is hours of simulation for a result nobody waits for.
  const anchorsOr = (fallback: string[]): string[] => listedAnchors ?? fallback;

  const outDir = resolve(values.out);
  mkdirSync(outDir, { recursive: true });
  const started = performance.now();
  const collected: Collected = { results: [], turnRows: [], countryRows: [] };
  const collect =
    (withTurns: boolean) =>
    (played: PlayedSummary): void => {
      collected.results.push(played.result);
      collected.countryRows.push(...played.countryRows);
      if (withTurns) collected.turnRows.push(...played.turnRows);
    };
  const written: string[] = [];
  const writeReport = (name: string, report: unknown) => {
    written.push(`${name}.json`);
    writeFileSync(join(outDir, `${name}.json`), `${JSON.stringify(report, null, 2)}\n`);
  };
  let optionsCsv = "";
  let nodesCsv = "";
  const joinCsv = (parts: string[]) =>
    parts.map((csv, i) => (i === 0 ? csv : csv.slice(csv.indexOf("\n") + 1))).join("");

  // Every job states its campaign count up front, so the run can announce its plan and stop early
  // when it would run over its time budget (budget.ts).
  // Every job lists its campaigns up front: the run plays them all first (in parallel, pool.ts),
  // then each job reads its campaigns back through `play` in its own order.
  const jobs: { id: string; plans: CampaignPlan[]; run: (play: Play) => void }[] = [];
  if (experiments.length === 0) {
    const choice = parseGenomeArg(values.genome, world);
    const plans = seeds.map((seed): CampaignPlan => {
      const genome = choice.kind === "random" ? randomGenome(seed) : choice.genome;
      return {
        seed,
        anchorCountryId: anchor,
        genome,
        genomeLabel:
          choice.kind === "random"
            ? `random:${formatGenome(genome)}`
            : (values.genome ?? world.genome.presets[0]?.id ?? "default"),
        bot,
        turns,
      };
    });
    jobs.push({
      id: "plain",
      plans,
      run: (play) => {
        for (const plan of plans) collect(true)(play(plan));
      },
    });
  }

  for (const experiment of experiments) {
    switch (experiment) {
      case "differentiation": {
        const presets = listOf(values.presets) ?? world.genome.presets.map((p) => p.id);
        const settings = { anchorCountryId: anchor, seeds, turns, bot, presets };
        jobs.push({
          id: experiment,
          // Played twice: as invented (the criterion), then with rule amendments (reported).
          plans: differentiationPlans(world, settings),
          run: (play) => {
            const report = runDifferentiation(world, settings, play, collect(true));
            writeReport("differentiation", report);
            printDifferentiation(report);
          },
        });
        break;
      }
      case "collapse": {
        const anchors = checkAnchors(world, anchorsOr(sampledAnchors(world)));
        const naiveCount = Math.max(campaigns, world.config.balanceTargets.naiveBotCollapseSeeds);
        const naiveSeeds = Array.from({ length: naiveCount }, (_, i) => firstSeed + i);
        const settings = { anchors, bots, naiveBot: naiveBotId, seeds, naiveSeeds, turns };
        jobs.push({
          id: experiment,
          plans: collapsePlans(settings),
          run: (play) => {
            const report = runCollapse(world, settings, play, collect(false));
            writeReport("collapse", report);
            printCollapse(report);
          },
        });
        break;
      }
      case "hard-anchor": {
        // "The best bot wins from the hard anchor", so the competent builder bot plays too.
        const hardAnchorBots = checkBots(listOf(values.bots) ?? EXPERIMENT_BOTS);
        const targets = world.config.balanceTargets;
        const harderBot = checkBots([targets.harderAnchorBot])[0] ?? "builder";
        const settings = {
          anchor: hardAnchor,
          bots: hardAnchorBots,
          seeds,
          turns,
          harderAnchors: checkAnchors(world, targets.harderAnchors),
          harderBot,
          harderSeeds: Array.from({ length: targets.harderAnchorSeeds }, (_, i) => firstSeed + i),
        };
        jobs.push({
          id: experiment,
          plans: hardAnchorPlans(settings),
          run: (play) => {
            const report = runHardAnchor(world, settings, play, collect(false));
            writeReport("hard-anchor", report);
            printHardAnchor(report);
          },
        });
        break;
      }
      case "pacing": {
        const anchors = checkAnchors(world, anchorsOr(typicalAnchors(world)));
        const settings = { anchors, bot, seeds, turns };
        jobs.push({
          id: experiment,
          plans: pacingPlans(settings),
          run: (play) => {
            const report = runPacing(world, settings, play, collect(false));
            writeReport("pacing", report);
            printPacing(report);
          },
        });
        break;
      }
      case "forks": {
        // The forced-side fork measurement (tech plan 2.34 step 1): typical anchors, one track.
        const track = values.track ?? "grassroots";
        if (!(GROWTH_TRACKS as readonly string[]).includes(track)) {
          throw new Error(`Unknown track "${track}" (available: ${GROWTH_TRACKS.join(", ")})`);
        }
        const forkSeeds =
          values.campaigns === undefined
            ? Array.from(
                { length: world.config.balanceTargets.forkSides.seeds },
                (_, i) => firstSeed + i,
              )
            : seeds;
        const settings = {
          track: track as GrowthCategory,
          anchors: checkAnchors(world, anchorsOr(typicalAnchors(world))),
          seeds: forkSeeds,
          turns,
        };
        jobs.push({
          id: experiment,
          plans: forksPlans(world, settings),
          run: (play) => {
            const report = runForks(world, settings, play, collect(false));
            writeReport(`forks-${track}`, report);
            printForks(report);
          },
        });
        break;
      }
      case "dials": {
        // The dial check (GDD v1.44 item 11): typical anchors, two seeds unless --campaigns says.
        const target = world.config.balanceTargets.dials;
        const anchors = checkAnchors(
          world,
          anchorsOr(
            typicalAnchors(world).filter((_, i, all) => isSampled(i, all.length, target.anchors)),
          ),
        );
        const dialSeeds =
          values.campaigns === undefined
            ? Array.from({ length: target.seeds }, (_, i) => firstSeed + i)
            : seeds;
        const settings = { anchors, seeds: dialSeeds, turns };
        jobs.push({
          id: experiment,
          plans: dialsPlans(world, settings),
          run: (play) => {
            const report = runDials(world, settings, play, collect(false));
            writeReport("dials", report);
            printDials(report);
          },
        });
        break;
      }
      case "options": {
        const anchors = checkAnchors(world, anchorsOr(contrastingAnchors(world)));
        const genomesPerAnchor = Math.max(
          campaigns,
          world.config.balanceTargets.optionsGenomesPerAnchor,
        );
        const optionSeeds = Array.from({ length: genomesPerAnchor }, (_, i) => firstSeed + i);
        const { nodeDominanceBots, nodeDominanceGenomesPerBot } = world.config.balanceTargets;
        const nodeBots = checkBots(nodeDominanceBots);
        const nodeSeeds = Array.from(
          { length: Math.min(nodeDominanceGenomesPerBot, optionSeeds.length) },
          (_, i) => firstSeed + i,
        );
        const settings = { anchors, bot, seeds: optionSeeds, turns, nodeBots, nodeSeeds };
        jobs.push({
          id: experiment,
          plans: optionsPlans(settings),
          run: (play) => {
            const report = runOptions(world, settings, play, collect(false));
            writeReport("options", report);
            optionsCsv = report.byAnchor
              .map((entry, i) => {
                const csv = optionOutcomesCsv(entry.anchor, entry.outcomes);
                return i === 0 ? csv : csv.slice(csv.indexOf("\n") + 1);
              })
              .join("");
            nodesCsv = joinCsv(
              report.nodes.byAnchor.map((entry) => nodeOutcomesCsv(entry.anchor, entry.outcomes)),
            );
            printOptions(report);
          },
        });
        break;
      }
      case "rivals": {
        const anchors = checkAnchors(world, anchorsOr(sampledAnchors(world)));
        const rivalBots = checkBots(listOf(values.bots) ?? EXPERIMENT_BOTS);
        const settings = { anchors, bots: rivalBots, seeds, turns };
        jobs.push({
          id: experiment,
          plans: rivalsPersistPlans(settings),
          run: (play) => {
            const report = runRivalsPersist(world, settings, play, collect(false));
            writeReport("rivals", report);
            printRivalsPersist(report);
          },
        });
        break;
      }
      case "drift": {
        // No player, so the anchor makes no difference: one campaign per seed.
        const settings = { anchor, seeds, turns };
        jobs.push({
          id: experiment,
          plans: driftPlans(world, settings),
          run: (play) => {
            const report = runDrift(world, settings, play, collect(false));
            writeReport("drift", report);
            printDrift(world, report);
          },
        });
        break;
      }
      case "reversal": {
        const settings = {
          anchor,
          seeds,
          turns,
          bot,
          ...parseReversal(values.reversal ?? "", world),
        };
        if (settings.turn >= turns)
          throw new Error(`--turns ${turns} ends before the reversal starts (${settings.turn})`);
        jobs.push({
          id: experiment,
          plans: reversalPlans(world, settings),
          run: (play) => {
            const report = runReversal(world, settings, play, collect(false));
            writeReport("reversal", report);
            printReversal(report);
          },
        });
        break;
      }
      case "benchmark": {
        // One 120-year campaign played directly in this thread, after the others, so its time
        // is the ceiling's measure (not counted against the plan; seconds long).
        jobs.push({
          id: experiment,
          plans: [],
          run: () => {
            const report = runBenchmark(world, {
              anchor,
              bot,
              firstSeed,
              years: 120,
              maxAttempts: 10,
            });
            writeReport("benchmark", report);
            printBenchmark(report);
          },
        });
        break;
      }
    }
  }

  const plans = distinctPlans(jobs.flatMap((job) => job.plans));
  const threads = Math.max(1, Math.min(workers, plans.length));
  const budget = new RunBudget(plans.length, turns, maxMinutes, console.log, threads);
  budget.start(
    `${jobs.map((job) => `${job.id} ${job.plans.length}`).join(", ")}; ${threads} worker thread(s)${
      rivals ? `; rivals ${rivals.join(", ")}` : ""
    }`,
  );
  let campaignMs = 0;
  let campaignTurns = 0;
  const play = await playAll(
    world,
    plans,
    { contentDir, rivals, calm, still, workers },
    (played, ms) => {
      campaignMs += ms;
      campaignTurns += played.result.turnsPlayed;
      budget.campaignPlayed(played, ms);
    },
  );
  for (const job of jobs) job.run(play);

  const elapsedMs = performance.now() - started;

  const { results, turnRows, countryRows } = collected;
  const tierCount = world.config.ppTiers.length;
  const agg = aggregate(results, tierCount);
  const growth = growthAggregate(results, world.growthTree, world.config.balanceTargets.levelsAt);
  const events = eventAggregate(results);
  const flagship = flagshipAggregate(results);
  const summary = {
    settings: {
      campaigns,
      turns,
      firstSeed,
      anchor,
      genome: values.genome ?? world.genome.presets[0]?.id,
      bot,
      experiments,
      contentDir,
      rivals: rivals ?? null,
      workers: threads,
      elapsedMs: Math.round(elapsedMs),
    },
    anchorGenomeHints: anchorGenomeHints(world, anchor),
    aggregate: agg,
    growth,
    events,
    flagship,
    experimentReports: written,
    campaigns: experiments.length === 0 ? results : undefined,
  };
  writeFileSync(join(outDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(join(outDir, "campaigns.csv"), campaignsCsv(results, tierCount));
  writeFileSync(join(outDir, "countries.csv"), countriesCsv(countryRows));
  if (turnRows.length > 0) writeFileSync(join(outDir, "turns.csv"), turnsCsv(turnRows));
  if (optionsCsv !== "") writeFileSync(join(outDir, "options.csv"), optionsCsv);
  if (nodesCsv !== "") writeFileSync(join(outDir, "nodes.csv"), nodesCsv);

  console.log(
    `\nPlayed ${results.length} campaign(s) in ${(elapsedMs / 1000).toFixed(1)} s. Output: ${outDir}`,
  );
  if (campaignTurns > 0) {
    const per100 = campaignMs / 10 / campaignTurns;
    console.log(
      `  Speed: ${per100.toFixed(2)} s per 100 turns over ${plans.length} campaign(s) on ${threads} worker thread(s) (ceiling ${world.config.balanceTargets.secondsPer100Turns} s, judged by the benchmark experiment in one thread)`,
    );
  }
  if (experiments.length === 0) {
    console.log(`  anchor ${anchor}, bot ${bot}, seeds ${firstSeed}–${firstSeed + campaigns - 1}`);
    console.log(
      `  collapsed ${agg.collapsed}/${agg.campaigns}; player Fandom Score min ${fmt(agg.playerFandomScore.min)}, median ${fmt(agg.playerFandomScore.median)}, max ${fmt(agg.playerFandomScore.max)}`,
    );
    console.log(
      `  final PP tier ${JSON.stringify(agg.finalTier)}; peak ${JSON.stringify(agg.peakTier)}`,
    );
    for (const [tier, info] of Object.entries(agg.turnsToTier)) {
      console.log(
        `  tier ${tier}: reached in ${info.reached}/${info.of}, median turn ${info.medianTurns ?? "-"}`,
      );
    }
    console.log(`  leagues at end (median): ${agg.leaguesAtEnd.median ?? "-"}`);
  }
  if (results.length > 0) {
    console.log(`  Rival activity and player hardcore across all ${results.length} campaign(s):`);
    printRivalActivity(agg);
    printGrowth(growth, results.length);
    // The growth tracks' pace (GDD v1.35): a level every 2–3 turns.
    const pace = results
      .map((r) => r.levelsOpened.length / Math.max(1, r.turnsPlayed))
      .sort((x, y) => x - y);
    const turnsPerLevel = 1 / Math.max(1e-9, pace[Math.floor(pace.length / 2)] ?? 0);
    console.log(
      `  Growth pace: a level every ${turnsPerLevel.toFixed(1)} turns (median; target 2–3)`,
    );
    printEvents(events, world.config.money.dollarsPerCash);
    console.log(
      `  Flagship: seasons median ${fmt(flagship.seasons.median)}; different champions median ${fmt(flagship.distinctChampions.median)}; the most successful club's share of titles median ${pct(flagship.mostTitlesShare.median ?? 0)}, max ${pct(flagship.mostTitlesShare.max ?? 0)}; close finishes median ${pct(flagship.closeShare.median ?? 0)} of seasons; under a salary cap ${flagship.cappedSeasons} seasons, ${flagship.cappedClose} close; talents pulled per campaign median ${fmt(flagship.talentsPulled.median)}, signed by card ${fmt(flagship.talentsSigned.median)}`,
    );
    console.log(
      `  Stars: made per campaign median ${fmt(flagship.starsMade.median)}; backed median ${fmt(flagship.starsBacked.median)} (in ${flagship.backedIn}/${results.length} campaigns), first backed at turn median ${fmt(flagship.firstBackTurn.median)}; first star in season median ${fmt(flagship.firstStarSeason.median)} (max ${fmt(flagship.firstStarSeason.max)}); stars playing over backing slots, second half, median ${fmt(flagship.starsOverSlots.median)} (target 1–2)`,
    );
    const [low, high] = world.config.balanceTargets.flagshipBroadcastShare;
    const broadcast = flagship.broadcastShare;
    const inTarget =
      broadcast.median !== null && broadcast.median >= low && broadcast.median <= high;
    console.log(
      flagship.broadcastReaches === 0
        ? `  Broadcast: no campaign's seat was in a large media market; target ${pct(low)}–${pct(high)} not measured`
        : `  Broadcast (${flagship.broadcastReaches}/${results.length} campaigns with a seat in a large media market): share of world media reach exposure median ${pct(broadcast.median ?? 0)} (min ${pct(broadcast.min ?? 0)}, max ${pct(broadcast.max ?? 0)}); target ${pct(low)}–${pct(high)}: ${inTarget ? "met" : "MISSED"}`,
    );
    const deals = dealsAggregate(results, world.config.balanceTargets.dealSlateShare);
    const counts = (record: Record<string, number>) =>
      Object.entries(record)
        .map(([key, n]) => `${key} ${n}`)
        .join(", ") || "none";
    console.log(
      `  Deals: signed per campaign median ${fmt(deals.signedPerCampaign.median)} (${counts(deals.signed)}); demands signed ${counts(deals.demandsSigned)}; breaches ${counts(deals.breaches)}; deal income's share of the flagship's income median ${pct(deals.incomeShare.median ?? 0)}; turns at Near-Collapse median ${pct(deals.nearCollapseShare.median ?? 0)}, max ${pct(deals.nearCollapseShare.max ?? 0)}`,
    );
    const mix = deals.professionalMix;
    const [gLow, gHigh] = world.config.balanceTargets.money.professionalGate;
    const [mLow, mHigh] = world.config.balanceTargets.money.professionalMedia;
    const [cLow, cHigh] = world.config.balanceTargets.money.professionalCommercial;
    const judge = (value: number | null, low: number, high: number) =>
      value === null ? "-" : `${pct(value)} ${value >= low && value <= high ? "met" : "MISSED"}`;
    console.log(
      mix.campaigns === 0
        ? "  Professional seat income at the top tier: no campaign got there"
        : `  Professional seat income at the top tier (${mix.campaigns} campaigns, medians): gate ${judge(mix.gate, gLow, gHigh)} [${pct(gLow)}-${pct(gHigh)}], media ${judge(mix.media, mLow, mHigh)} [${pct(mLow)}-${pct(mHigh)}], sponsors and naming ${judge(mix.commercial, cLow, cHigh)} [${pct(cLow)}-${pct(cHigh)}]; ${fmt((mix.annual ?? 0) * world.config.money.dollarsPerCash)} dollars a year`,
    );
    const clauseLine = Object.entries(deals.clauses)
      .map(
        ([kind, n]) =>
          `${kind} met ${n.met} of ${n.met + n.missed} seasons judged (${pct(n.met / Math.max(1, n.met + n.missed))}), ${n.walked} walked`,
      )
      .join("; ");
    console.log(`  Deal clauses: ${clauseLine || "none signed"}`);
    const money = moneyAggregate(results);
    const dollars = (cash: number) =>
      `$${((cash * world.config.money.dollarsPerCash) / 1e9).toFixed(1)}B`;
    console.log(
      `  League cash at the end, by tier (leagues per campaign, median years of costs held, total dollars per campaign): ${money.tiers
        .filter((t) => t.leagues > 0)
        .map(
          (t) => `${t.tier} ${fmt(t.leagues)} (${(t.years ?? 0).toFixed(1)} y, ${dollars(t.cash)})`,
        )
        .join(
          "; ",
        )}; seat league median ${dollars(money.seatCash ?? 0)}; leagues folded per campaign median ${fmt(money.folds.median)} (max ${fmt(money.folds.max)}); league-turns at Near-Collapse median ${pct(money.nearCollapseShare.median ?? 0)}`,
    );
    const deal = money.agreements;
    console.log(
      deal.total === 0
        ? "  Players' agreements: none signed (no Minor Pro seat)"
        : `  Players' agreements: per campaign median ${fmt(deal.perCampaign.median)}; ${deal.proposed} of ${deal.total} proposed (the rest the union's ask at End Turn); stoppages ${deal.stoppages}; share median ${fmt(deal.share)}%, term median ${fmt(deal.term)} seasons; salary cap in ${deal.capped}; minimum wage low ${deal.minWages.low} / standard ${deal.minWages.standard} / high ${deal.minWages.high}`,
    );
    const lost = money.lost;
    const healthLine = (counts: Record<string, number>) =>
      Object.entries(counts)
        .map(([health, n]) => `${health} ${n}`)
        .join(" / ");
    if (lost.total > 0)
      console.log(
        `  Seasons lost to a stoppage: ${lost.total} (per campaign median ${fmt(lost.perCampaign.median)}, max ${fmt(lost.perCampaign.max)}); seat cash as one began median ${(lost.yearsBefore ?? 0).toFixed(1)} y of costs, after ${(lost.yearsAfter ?? 0).toFixed(1)} y; seat health before ${healthLine(lost.healthBefore)}; after ${healthLine(lost.healthAfter)}`,
      );
    const venues = venuesAggregate(results);
    console.log(
      `  Venues: gate lost to the cap median ${pct(venues.gateLost.median ?? 0)} (max ${pct(venues.gateLost.max ?? 0)}); level at the offseason by league tier ${venues.levels
        .filter((l) => l.samples > 0)
        .map((l) => `${l.tier} ${fmt(l.level)} (n ${l.samples})`)
        .join(
          ", ",
        )}; levels opened ${venues.opened}, modernized ${venues.modernized}; record crowds ${venues.records}; players' pay ${pct(venues.payrollShare.median ?? 0)} and star wages ${pct(venues.wagesShare.median ?? 0)} of the seat's costs (median)`,
    );
    const directors = directorsAggregate(results);
    const millions = (cash: number) =>
      `$${((cash * world.config.money.dollarsPerCash) / 1e6).toFixed(1)}M`;
    const traitLine = Object.entries(directors.traits)
      .map(([trait, count]) => `${trait} ${count}`)
      .join(", ");
    console.log(
      `  Directors: ${directors.served} terms (median ${fmt(directors.perCampaign)} a campaign; ${traitLine || "none"}), ${directors.replaced} replaced, ${directors.scandals} scandals; asks ${
        Object.entries(directors.asks)
          .map(([ask, n]) => `${ask} ${n}`)
          .join(", ") || "none"
      }, ${directors.granted} granted, ${directors.resigned} resignations; partner rule proposals ${directors.proposals}, ${directors.proposalsAccepted} accepted; salary paid ${millions(directors.salaryPaid)} against ${dollars(directors.leagueCash)} league cash at the end (seat excluded)`,
    );
    const tickets = ticketsAggregate(results);
    console.log(
      `  Tickets: seat quarters ${Object.entries(tickets.shares)
        .map(([stance, share]) => `${stance} ${(share * 100).toFixed(0)}%`)
        .join(
          ", ",
        )}; ${tickets.raises} raises turned ${tickets.demoted.toLocaleString("en-US")} hardcore fans casual`,
    );
    const youth = youthAggregate(results);
    console.log(
      `  Youth programs: ${youth.opened} levels opened, ${youth.lostUpkeep} lost to unpaid upkeep and ${youth.lostTier} to a tier drop; ${youth.programs} programs at the end (${youth.levels} levels); upkeep paid ${millions(youth.upkeep)} (${(youth.upkeepShare * 100).toFixed(1)}% of those leagues' costs), ${dollars(youth.cash)} league cash at the end; hardcore conversion +${(youth.lift * 100).toFixed(1)}% on average where open`,
    );
    const home = youth.homegrown;
    const one = (value: number | null) => (value === null ? "-" : value.toFixed(1));
    console.log(
      `  Homegrown: national team rank at the end, mean ${one(home.rankWith)} with a program (${home.teamsWith} teams) vs ${one(home.rankWithout)} without (${home.teamsWithout}); named players' peak skill ${one(home.skillWith)} vs ${one(home.skillWithout)}; world titles ${home.titlesWith} of ${home.titles} to a country with a program open, which were ${(home.fieldShare * 100).toFixed(0)}% of the fields`,
    );
    const resent = resentmentAggregate(results);
    console.log(
      `  Anchor resentment: median peak ${pct(resent.peak ?? 0)} (highest ${pct(resent.maxPeak)}), median at the end ${pct(resent.end ?? 0)}; a focus slot home ${pct(resent.focusShare)} of turns; a health drag ${pct(resent.dragShare)} of turns, in ${resent.dragged} of ${resent.campaigns} campaigns; anchor collapses ${resent.collapses}`,
    );
    const reversals = reversalsAggregate(results);
    const listed = (counts: Record<string, number>, most = 99) =>
      Object.entries(counts)
        .slice(0, most)
        .map(([key, n]) => `${key} ${n}`)
        .join(", ") || "none";
    console.log(
      `  Reversals: ${reversals.total} (median ${fmt(reversals.perCampaign)} a campaign), first in year median ${fmt(reversals.firstYear)}; ${listed(reversals.groups)}; causes ${listed(reversals.causes)}; rivals ${listed(reversals.sports)}; most often from ${listed(reversals.countries, 8)}; neighbors reached median ${fmt(reversals.reached)}; ${reversals.atHome} started at the anchor; most at once ${reversals.mostAtOnce}`,
    );
    console.log(
      `  Reversal answers: ${listed(reversals.answers)}; pulled out ${reversals.pulledOut}; left ${listed(reversals.outcomes)}`,
    );
    console.log(
      `  Losing ground: ${pct(reversals.losingShare)} of five-year stretches from ${world.config.reversals.start.fromYear} have a real market 10% down; median ${fmt(reversals.losingCountries)} such markets a stretch`,
    );
    const stories = storiesAggregate(results);
    console.log(
      `  Personal stories: ${stories.total} (median ${fmt(stories.perCampaign)} a campaign), a card every ${fmt(stories.yearsPerCard)} years; ${listed(stories.choices)}; came back as ${listed(stories.effects)}`,
    );
    console.log(`  ${swingsLine(results.map((r) => r.swings))}`);
    console.log(`  ${starsLine(results.map((r) => r.starStories))}`);
    console.log(`  ${traditionsLine(results.map((r) => r.traditionStories))}`);
    console.log(`  ${rivalLeaguesLine(results.map((r) => r.rivalLeagues))}`);
    console.log(`  ${rivalStarsLine(results.map((r) => r.rivalStars))}`);
    console.log(`  ${rivalTraditionsLine(results.map((r) => r.rivalTraditions))}`);
    for (const line of windowsLines(
      results.map((r) => r.windows),
      world,
    ))
      console.log(`  ${line}`);
    console.log(
      `  ${earlyLine(
        results.map((r) => r.windows),
        world,
      )}`,
    );
    const relocation = relocationAggregate(results);
    console.log(
      `  Club relocation: ${relocation.asks} asks (median ${fmt(relocation.perCampaign)} a campaign), ${relocation.moves} moves, owners' losses paid for staying ${millions(relocation.ownersLoss)}`,
    );
    const eliteOf = (pick: (r: CampaignResult) => number) => fmt(median(results.map(pick)));
    const eliteHeld = results.reduce((sum, r) => sum + r.elite.held, 0);
    const eliteAble = results.reduce((sum, r) => sum + r.elite.able, 0);
    console.log(
      `  Elite places (per campaign, median): won ${eliteOf((r) => r.elite.won)}, noticed ${eliteOf((r) => r.elite.noticed)}, lost ${eliteOf((r) => r.elite.lost)} (${eliteOf((r) => r.elite.playersLeft)} with their best player); a Professional flagship was Elite on ${eliteAble > 0 ? pct(eliteHeld / eliteAble) : "0%"} of turns; its rank at the end ${results.map((r) => r.elite.rank ?? "-").join(", ")}`,
    );
    const fund = federationAggregate(results);
    const usd = (cash: number) => {
      const value = cash * world.config.money.dollarsPerCash;
      for (const [size, unit] of [
        [1e12, "T"],
        [1e9, "B"],
        [1e6, "M"],
        [1e3, "K"],
      ] as const)
        if (Math.abs(value) >= size) return `$${(value / size).toFixed(1)}${unit}`;
      return `$${value.toFixed(0)}`;
    };
    const income = fund.dues + fund.championship;
    const share = (part: number) => (income > 0 ? pct(part / income) : "0%");
    console.log(
      `  Federation (a campaign's total): income ${usd(income / results.length)} (dues ${share(fund.dues)}, championship ${share(fund.championship)}); median balance ${fund.balances.map((b) => `turn ${b.turn} ${usd(b.median ?? 0)}`).join(", ")}, at the end ${usd(fund.end ?? 0)}; a second focus country at turn median ${fmt(fund.secondFocus)} (${fund.secondFocusCount}/${results.length}), a third at ${fmt(fund.thirdFocus)} (${fund.thirdFocusCount}/${results.length}); cards with a choice the payer could not afford: fund ${fund.unaffordableFund}, seat league ${fund.unaffordableSeat}`,
    );
    const sized = (size: number) => fund.sizes.filter((entry) => entry === size).length;
    console.log(
      `  Fund budget: leagues waiting / carried (median) ${fund.leagues.map((l) => `turn ${l.turn} ${fmt(l.waiting)}/${fmt(l.carried)}`).join(", ")}; peak waiting ${fmt(fund.peakWaiting)}; young leagues cut off ${fmt(fund.supportCuts)} a campaign (${fund.unpaidTurns} league-turns unpaid in all); program below its level ${fund.droppedTurns} turns; sent back to leagues ${share(fund.returned)} of income; World Championships ${
        [...new Set(fund.sizes)]
          .sort((a, b) => b - a)
          .map((size) => `${sized(size)} of ${size} teams`)
          .join(", ") || "none"
      }, ${fund.calledOff} called off`,
    );
    // "How much?" cards (GDD v1.44): the level each answered card was bought at and its cost.
    const spendCards = spendAggregate(results);
    console.log(
      `  How much? (spend levels, all campaigns): ${
        spendCards
          .map(
            (card) =>
              `${card.cardId} ${card.levels
                .map((l) =>
                  l.level === "declined"
                    ? `declined ${l.count}`
                    : `${l.level} ${l.count} (${usd(l.cost)})`,
                )
                .join(", ")}`,
          )
          .join("; ") || "no spend cards answered"
      }`,
    );
    const cup = championshipAggregate(results);
    console.log(
      `  World Championship: founded in ${cup.founded}/${results.length} campaigns, at turn median ${fmt(cup.foundedTurn)}; tournaments per campaign median ${fmt(cup.tournaments)}, different champions median ${fmt(cup.champions)}; of ${cup.played} tournaments, a top-four seed won ${cup.topSeedTitles} and the seat's country ${cup.seatTitles}`,
    );
    const remembers = remembersAggregate(results);
    console.log(
      `  Remembers: Hall of Fame players per campaign median ${fmt(remembers.players.median)} (max ${fmt(remembers.players.max)}; in ${remembers.withPlayers}/${results.length} campaigns, the first at turn median ${fmt(remembers.firstPlayerTurn)}), a season from Minor Pro on median ${(remembers.perProSeason ?? 0).toFixed(2)} (target about 1); anchor shrine weight median ${fmt(remembers.anchorShrine.median)}; chants per campaign median ${fmt(remembers.chants.median)}, ${remembers.chantsSpread} spread abroad; Culture levels opened in ${remembers.boughtCulture}/${results.length} campaigns (median ${fmt(remembers.cultureNodes.median)})`,
    );
    console.log(
      `  Builders: per campaign median ${fmt(remembers.builders.median)} (max ${fmt(remembers.builders.max)}; in ${remembers.withBuilders}/${results.length} campaigns); ${remembers.longTerms} terms long enough, ${remembers.builderTerms} that can earn, points min ${fmt(remembers.builderPoints.min)} / median ${fmt(remembers.builderPoints.median)} / p90 ${fmt(remembers.builderPoints.p90)} / max ${fmt(remembers.builderPoints.max)} against a bar of ${world.config.hallOfFame.builders.bar}`,
    );
    console.log(
      `  Traditions born per campaign (median): ${remembers.traditions
        .map((t) => `${t.type} ${fmt(t.born)}`)
        .join(
          ", ",
        )}; beyond national names per flagship season ${(remembers.perSeason ?? 0).toFixed(2)} (target about 0.5)`,
    );
    // Folds by market size (GDD v1.35): the ceilings exist so micro-markets stop folding.
    const bands = [
      ...world.config.leagues.ceilings.map((band) => band.below),
      Number.POSITIVE_INFINITY,
    ];
    console.log(
      `  Folds by population: ${bands
        .map((below, i) => {
          const above = bands[i - 1] ?? 0;
          const folds = countryRows
            .filter((row) => row.population >= above && row.population < below)
            .reduce((sum, row) => sum + row.leaguesFolded, 0);
          const label = Number.isFinite(below)
            ? `under ${below.toLocaleString("en-US")}`
            : `${above.toLocaleString("en-US")}+`;
          return `${label} ${fmt(folds / results.length)}`;
        })
        .join(", ")} (per campaign)`,
    );
    const [slateLow, slateHigh] = world.config.balanceTargets.dealSlateShare;
    console.log(
      `  Deal slate before the PP-tier cap (target ${pct(slateLow)}–${pct(slateHigh)}), median by league tier: ${deals.slates
        .filter((s) => s.samples > 0)
        .map(
          (s) =>
            `${s.tier} ${pct(s.before ?? 0)} ${s.met ? "met" : "MISSED"} (after the cap ${pct(s.after ?? 0)}, n ${s.samples})`,
        )
        .join("; ")}`,
    );
    const rules = rulesAggregate(results);
    console.log(
      `  Rules: amendments per campaign median ${fmt(rules.perCampaign.median)}, max ${fmt(rules.perCampaign.max)} (in ${rules.amendedIn}/${results.length} campaigns), first at turn median ${fmt(rules.firstTurn.median)}; hardcore turned casual per amendment median ${fmt(rules.demoted.median)}, max ${fmt(rules.demoted.max)}; most common ${
        rules.changes
          .slice(0, 5)
          .map(([change, n]) => `${change} ${n}`)
          .join(", ") || "none"
      }`,
    );
  }
  console.log(`  invalid campaigns: ${agg.campaignsWithInvariantViolations}`);

  if (agg.campaignsWithInvariantViolations > 0) {
    for (const result of results.filter((r) => r.invariantViolations.length > 0).slice(0, 10)) {
      console.error(
        `  seed ${result.seed} ${result.anchorCountryId} ${result.bot}: ${result.invariantViolations.slice(0, 5).join("; ")}`,
      );
    }
    return 1;
  }
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    if (error instanceof ContentValidationError) console.error(error.message);
    else console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
