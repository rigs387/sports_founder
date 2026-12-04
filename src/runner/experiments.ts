import { performance } from "node:perf_hooks";
import { CLIMATES } from "../content";
import {
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  QUARTERS_PER_YEAR,
  serializeSave,
  type World,
} from "../sim";
import { type PlayedCampaign, playCampaign } from "./campaign";
import { formatGenome, randomGenome } from "./genome-arg";
import { type BotId, runBot } from "./policy";
import {
  type CampaignResult,
  countBy,
  growthAggregate,
  median,
  type NodeOutcome,
  nodeOutcomes,
  type OptionOutcome,
  optionOutcomes,
} from "./report";

// Balance experiments for the tech plan's Phase 0 exit criteria. Every campaign counts, and every
// result is reported with its numbers; a failure is never folded into a pass. Campaigns use a
// seeded random genome per seed, so results cover the genome space rather than one preset.

type OnCampaign = (played: PlayedCampaign) => void;

function randomGenomeCampaign(
  world: World,
  seed: number,
  anchorCountryId: string,
  bot: BotId,
  turns: number,
): PlayedCampaign {
  const genome = randomGenome(seed);
  return playCampaign(world, {
    seed,
    anchorCountryId,
    genome,
    genomeLabel: `random:${formatGenome(genome)}`,
    bot,
    turns,
  });
}

// ---- No safe anchor ------------------------------------------------------------------------

export interface CollapseCell {
  anchor: string;
  bot: BotId;
  campaigns: number;
  collapses: number;
  rate: number;
  medianCollapseTurn: number | null;
  /** Every collapse turn, in seed order. */
  collapseTurns: number[];
  /** Collapses on or before balanceTargets.earlyCollapseTurn. */
  earlyCollapses: number;
  peakTiers: Record<string, number>;
}

export interface CollapseReport {
  seeds: number[];
  /** Seeds the naive bot played per anchor (more than the other bots: the criterion rides on it). */
  naiveSeeds: number[];
  turns: number;
  naiveBot: BotId;
  earlyCollapseTurn: number;
  /** Population of every anchor in the report. */
  populations: Record<string, number>;
  cells: CollapseCell[];
  /** Anchors the naive bot never collapsed. The criterion fails if any exist. */
  safeAnchorsUnderNaiveBot: string[];
  passed: boolean;
}

export function runCollapse(
  world: World,
  settings: {
    anchors: string[];
    bots: BotId[];
    naiveBot: BotId;
    seeds: number[];
    naiveSeeds: number[];
    turns: number;
  },
  onCampaign?: OnCampaign,
): CollapseReport {
  const bots = settings.bots.includes(settings.naiveBot)
    ? settings.bots
    : [settings.naiveBot, ...settings.bots];
  const cells: CollapseCell[] = [];
  for (const anchor of settings.anchors) {
    for (const bot of bots) {
      const seeds = bot === settings.naiveBot ? settings.naiveSeeds : settings.seeds;
      const results = seeds.map((seed) => {
        const played = randomGenomeCampaign(world, seed, anchor, bot, settings.turns);
        onCampaign?.(played);
        return played.result;
      });
      const collapsed = results.filter((r) => r.collapsed);
      const collapseTurns = collapsed
        .map((r) => r.collapseTurn)
        .filter((t): t is number => t !== null);
      cells.push({
        anchor,
        bot,
        campaigns: results.length,
        collapses: collapsed.length,
        rate: results.length > 0 ? collapsed.length / results.length : 0,
        medianCollapseTurn: median(collapseTurns),
        collapseTurns,
        earlyCollapses: collapseTurns.filter(
          (t) => t <= world.config.balanceTargets.earlyCollapseTurn,
        ).length,
        peakTiers: countBy(results.map((r) => r.peakTier)),
      });
    }
  }
  const safe = cells
    .filter((cell) => cell.bot === settings.naiveBot && cell.collapses === 0)
    .map((cell) => cell.anchor);
  return {
    seeds: settings.seeds,
    naiveSeeds: settings.naiveSeeds,
    turns: settings.turns,
    naiveBot: settings.naiveBot,
    earlyCollapseTurn: world.config.balanceTargets.earlyCollapseTurn,
    populations: Object.fromEntries(
      settings.anchors.map((anchor) => [
        anchor,
        world.countries.find((country) => country.id === anchor)?.population ?? 0,
      ]),
    ),
    cells,
    safeAnchorsUnderNaiveBot: safe,
    passed: safe.length === 0,
  };
}

// ---- Hard anchors are winnable -------------------------------------------------------------

export interface HardAnchorBotResult {
  bot: BotId;
  campaigns: number;
  /** Campaigns that won (GDD Win condition), and the turn each win landed, in seed order. */
  wins: number;
  winTurns: number[];
  medianWinTurn: number | null;
  /** Campaigns that ended at least one turn at #1, whether or not they held it. */
  reachedFirst: number;
  /** The player's final rank by global Fandom Score, counted per campaign. */
  finalRanks: Record<string, number>;
  collapses: number;
  peakTiers: Record<string, number>;
  bestPeakTier: number;
  medianTurnsSurvived: number | null;
  survivedAllTurns: number;
}

export interface HardAnchorReport {
  anchor: string;
  seeds: number[];
  turns: number;
  bots: HardAnchorBotResult[];
  /** "Hard anchors are winnable": the best bot wins some of the time. */
  bestBot: BotId | null;
  passed: boolean;
}

export function runHardAnchor(
  world: World,
  settings: { anchor: string; bots: BotId[]; seeds: number[]; turns: number },
  onCampaign?: OnCampaign,
): HardAnchorReport {
  const bots = settings.bots.map((bot): HardAnchorBotResult => {
    const results = settings.seeds.map((seed) => {
      const played = randomGenomeCampaign(world, seed, settings.anchor, bot, settings.turns);
      onCampaign?.(played);
      return played.result;
    });
    const winTurns = results.map((r) => r.wonTurn).filter((t): t is number => t !== null);
    return {
      bot,
      campaigns: results.length,
      wins: winTurns.length,
      winTurns,
      medianWinTurn: median(winTurns),
      reachedFirst: results.filter((r) => r.firstTopTurn !== null).length,
      finalRanks: countBy(results.map((r) => r.player.rank)),
      collapses: results.filter((r) => r.collapsed).length,
      peakTiers: countBy(results.map((r) => r.peakTier)),
      bestPeakTier: Math.max(0, ...results.map((r) => r.peakTier)),
      medianTurnsSurvived: median(results.map((r) => r.turnsPlayed)),
      survivedAllTurns: results.filter((r) => !r.collapsed).length,
    };
  });
  const best = [...bots].sort(
    (a, b) => b.wins / Math.max(1, b.campaigns) - a.wins / Math.max(1, a.campaigns),
  )[0];
  return {
    anchor: settings.anchor,
    seeds: settings.seeds,
    turns: settings.turns,
    bots,
    bestBot: best && best.wins > 0 ? best.bot : null,
    passed: bots.some((bot) => bot.wins > 0),
  };
}

// ---- Pacing --------------------------------------------------------------------------------

export interface PacingTier {
  /** A PP tier, or "win" for the first win (GDD campaign length: ~180 turns to the first win). */
  tier: number | "win";
  /** GDD campaign budget: cumulative turns to reach this tier, or to win. */
  targetTurn: number;
  allowedRange: [number, number];
  reached: number;
  of: number;
  /** Median arrival turn, or null when fewer than half the campaigns reached the tier. */
  medianTurn: number | null;
  withinTolerance: boolean;
  /** Whether it counts toward the criterion (GDD v1.44 item 13: tiers wait on the rivals). */
  judged: boolean;
}

export interface PacingReport {
  anchors: string[];
  bot: BotId;
  seeds: number[];
  turns: number;
  tolerance: number;
  tiers: PacingTier[];
  /** Growth levels open at each milestone against `balanceTargets.levelsAt` (GDD v1.44). */
  levels: ReturnType<typeof growthAggregate>["nodesAtTier"];
  campaigns: number;
  passed: boolean;
}

export function runPacing(
  world: World,
  settings: { anchors: string[]; bot: BotId; seeds: number[]; turns: number },
  onCampaign?: OnCampaign,
): PacingReport {
  const { turnsInTier, pacingTolerance, tierTurnsJudged, levelsAt } = world.config.balanceTargets;
  const results = settings.anchors.flatMap((anchor) =>
    settings.seeds.map((seed) => {
      const played = randomGenomeCampaign(world, seed, anchor, settings.bot, settings.turns);
      onCampaign?.(played);
      return played.result;
    }),
  );
  const tiers: PacingTier[] = [];
  let cumulative = 0;
  const topTier = world.config.ppTiers.length;
  // turnsInTier holds the turns spent in tiers 1 to top − 1, then the turns in the top tier until
  // the first win.
  for (let step = 2; step <= topTier + 1; step += 1) {
    const inTier = turnsInTier[step - 2];
    if (inTier === undefined) break;
    cumulative += inTier;
    const tier = step <= topTier ? step : "win";
    const arrivals = results
      .map((r) => (tier === "win" ? r.wonTurn : r.tierReached[tier]?.turnsCompleted))
      .filter((t): t is number => t !== undefined && t !== null);
    const low = Math.round(cumulative * (1 - pacingTolerance));
    const high = Math.round(cumulative * (1 + pacingTolerance));
    const medianTurn = arrivals.length * 2 > results.length ? median(arrivals) : null;
    tiers.push({
      tier,
      targetTurn: cumulative,
      allowedRange: [low, high],
      reached: arrivals.length,
      of: results.length,
      medianTurn,
      withinTolerance: medianTurn !== null && medianTurn >= low && medianTurn <= high,
      judged: tier === "win" || tierTurnsJudged,
    });
  }
  const levels = growthAggregate(results, world.growthTree, levelsAt).nodesAtTier;
  return {
    anchors: settings.anchors,
    bot: settings.bot,
    seeds: settings.seeds,
    turns: settings.turns,
    tolerance: pacingTolerance,
    tiers,
    levels,
    campaigns: results.length,
    passed:
      tiers.every((tier) => !tier.judged || tier.withinTolerance) &&
      levels.every((level) => level.within),
  };
}

// ---- The dial check (GDD v1.44 item 11) ----------------------------------------------------

export const DIAL_PHASES = ["early", "mid", "late"] as const;
export type DialPhase = (typeof DIAL_PHASES)[number];

/** The turns a campaign took through each phase, start → tier 3 → tier 5 → the win; null if not. */
export function phaseTurns(result: CampaignResult): Record<DialPhase, number | null> {
  const tier3 = result.tierReached[3]?.turnsCompleted ?? null;
  const tier5 = result.tierReached[5]?.turnsCompleted ?? null;
  const won = result.wonTurn;
  return {
    early: tier3,
    mid: tier3 !== null && tier5 !== null ? tier5 - tier3 : null,
    late: tier5 !== null && won !== null ? won - tier5 : null,
  };
}

export interface DialCell {
  anchor: string;
  phase: DialPhase;
  /** Mean turns through the phase per split over the seeds; null when a seed never got through. */
  turns: Record<string, number | null>;
  /** Splits within the tie share of the fastest. */
  tied: string[];
  /** The one split ahead of every other beyond the tie share, or null. */
  best: string | null;
}

export interface DialsReport {
  anchors: string[];
  seeds: number[];
  turns: number;
  splits: string[];
  tieShare: number;
  dominanceShare: number;
  cells: DialCell[];
  /** Per split: cells where it is the clear best, and that as a share of all cells. */
  clearBest: { split: string; cells: number; share: number }[];
  /** Per phase, per split: cells where it is the clear best. */
  byPhase: Record<DialPhase, Record<string, number>>;
  passed: boolean;
}

/** Judges one anchor-phase cell: the fastest splits, ties within `tieShare` of the best. */
export function judgeDialCell(
  turns: Record<string, number | null>,
  tieShare: number,
): { tied: string[]; best: string | null } {
  const finished = Object.entries(turns).filter((e): e is [string, number] => e[1] !== null);
  if (finished.length === 0) return { tied: [], best: null };
  const fastest = Math.min(...finished.map(([, t]) => t));
  const tied = finished.filter(([, t]) => t <= fastest * (1 + tieShare)).map(([id]) => id);
  return { tied, best: tied.length === 1 ? (tied[0] ?? null) : null };
}

export function runDials(
  world: World,
  settings: { anchors: string[]; seeds: number[]; turns: number },
  onCampaign?: OnCampaign,
): DialsReport {
  const { splits, tieShare, dominanceShare } = world.config.balanceTargets.dials;
  const cells: DialCell[] = [];
  for (const anchor of settings.anchors) {
    const times = splits.map((split) =>
      settings.seeds.map((seed) => {
        const genome = randomGenome(seed);
        const played = playCampaign(world, {
          seed,
          anchorCountryId: anchor,
          genome,
          genomeLabel: `random:${formatGenome(genome)}`,
          bot: "builder",
          turns: settings.turns,
          dials: split.dials,
          stopAtWin: true,
        });
        onCampaign?.(played);
        return phaseTurns(played.result);
      }),
    );
    for (const phase of DIAL_PHASES) {
      const turns = Object.fromEntries(
        splits.map((split, i) => {
          const seen = (times[i] ?? []).map((t) => t[phase]);
          return [
            split.id,
            seen.some((t) => t === null)
              ? null
              : seen.reduce<number>((sum, t) => sum + (t ?? 0), 0) / seen.length,
          ];
        }),
      );
      cells.push({ anchor, phase, turns, ...judgeDialCell(turns, tieShare) });
    }
  }
  const clearBest = splits.map((split) => {
    const count = cells.filter((cell) => cell.best === split.id).length;
    return { split: split.id, cells: count, share: count / Math.max(1, cells.length) };
  });
  const byPhase = Object.fromEntries(
    DIAL_PHASES.map((phase) => [
      phase,
      Object.fromEntries(
        splits.map((split) => [
          split.id,
          cells.filter((cell) => cell.phase === phase && cell.best === split.id).length,
        ]),
      ),
    ]),
  ) as Record<DialPhase, Record<string, number>>;
  return {
    anchors: settings.anchors,
    seeds: settings.seeds,
    turns: settings.turns,
    splits: splits.map((split) => split.id),
    tieShare,
    dominanceShare,
    cells,
    clearBest,
    byPhase,
    passed: clearBest.every((entry) => entry.share < dominanceShare),
  };
}

// ---- No dominant genome --------------------------------------------------------------------

export interface OptionsReport {
  anchors: string[];
  bot: BotId;
  seeds: number[];
  turns: number;
  dominanceLimit: number;
  /** z of the one-sided lower bound a share must clear the limit by (see shareLowerBound). */
  dominanceZ: number;
  byAnchor: { anchor: string; outcomes: OptionOutcome[]; aboveLimit: string[] }[];
  combined: { outcomes: OptionOutcome[]; aboveLimit: string[] };
  /**
   * The same question for growth tree nodes: owned in more than the limit of top-quartile runs.
   * `byAnchor` and `combined` are the primary bot's; the verdict is `aboveLimitForEveryBot`.
   */
  nodes: {
    byAnchor: { anchor: string; outcomes: NodeOutcome[]; aboveLimit: string[] }[];
    combined: { outcomes: NodeOutcome[]; aboveLimit: string[] };
    /** Every bot the node question was asked of, the primary one first. */
    bots: BotId[];
    byBot: NodeDominanceByBot[];
    /**
     * Nodes above the limit for every bot: a node no strategy can pass up, rather than one
     * strategy's signature (decided 2026-09-21).
     */
    aboveLimitForEveryBot: string[];
  };
}

/** How one bot answers the growth tree, across the same anchors. */
export interface NodeDominanceByBot {
  bot: BotId;
  genomesPerAnchor: number;
  byAnchor: { anchor: string; outcomes: NodeOutcome[]; aboveLimit: string[] }[];
  combined: { outcomes: NodeOutcome[]; aboveLimit: string[] };
}

export function runOptions(
  world: World,
  settings: {
    anchors: string[];
    bot: BotId;
    seeds: number[];
    turns: number;
    /** Bots the growth node question is asked of as well, each on `nodeSeeds` genomes. */
    nodeBots?: BotId[];
    nodeSeeds?: number[];
  },
  onCampaign?: OnCampaign,
): OptionsReport {
  const limit = world.config.balanceTargets.dominanceLimit;
  const z = world.config.balanceTargets.dominanceZ;
  const above = (outcomes: OptionOutcome[]) =>
    outcomes.filter((o) => o.exceedsDominanceLimit).map((o) => `${o.axis}=${o.option}`);
  const all: PlayedCampaign["result"][] = [];
  const byAnchor: OptionsReport["byAnchor"] = [];
  const nodeIds = world.growthTree.nodes.map((node) => node.id);
  const nodesAbove = (outcomes: NodeOutcome[]) =>
    outcomes.filter((o) => o.exceedsDominanceLimit).map((o) => o.nodeId);
  const nodesByAnchor: OptionsReport["nodes"]["byAnchor"] = [];
  for (const anchor of settings.anchors) {
    const results = settings.seeds.map((seed) => {
      const played = randomGenomeCampaign(world, seed, anchor, settings.bot, settings.turns);
      onCampaign?.(played);
      return played.result;
    });
    all.push(...results);
    const outcomes = optionOutcomes(results, limit, z);
    byAnchor.push({ anchor, outcomes, aboveLimit: above(outcomes) });
    const nodes = nodeOutcomes(results, nodeIds, limit, z);
    nodesByAnchor.push({ anchor, outcomes: nodes, aboveLimit: nodesAbove(nodes) });
  }
  const combined = optionOutcomes(all, limit, z);
  const combinedNodes = nodeOutcomes(all, nodeIds, limit, z);

  // The growth tree asked of every strategy, not only the primary bot: one bot answers the tree the
  // same way every time, so the nodes it always buys read as dominant when they are only its
  // signature. The extra campaigns stay out of `onCampaign` so the run's summary remains the
  // primary bot's.
  const primary: NodeDominanceByBot = {
    bot: settings.bot,
    genomesPerAnchor: settings.seeds.length,
    byAnchor: nodesByAnchor,
    combined: { outcomes: combinedNodes, aboveLimit: nodesAbove(combinedNodes) },
  };
  const nodeSeeds = settings.nodeSeeds ?? settings.seeds;
  const byBot: NodeDominanceByBot[] = [primary];
  for (const bot of settings.nodeBots ?? []) {
    if (bot === settings.bot) continue;
    const perAnchor: NodeDominanceByBot["byAnchor"] = [];
    const botResults: PlayedCampaign["result"][] = [];
    for (const anchor of settings.anchors) {
      const results = nodeSeeds.map(
        (seed) => randomGenomeCampaign(world, seed, anchor, bot, settings.turns).result,
      );
      botResults.push(...results);
      const outcomes = nodeOutcomes(results, nodeIds, limit, z);
      perAnchor.push({ anchor, outcomes, aboveLimit: nodesAbove(outcomes) });
    }
    const outcomes = nodeOutcomes(botResults, nodeIds, limit, z);
    byBot.push({
      bot,
      genomesPerAnchor: nodeSeeds.length,
      byAnchor: perAnchor,
      combined: { outcomes, aboveLimit: nodesAbove(outcomes) },
    });
  }
  const aboveLimitForEveryBot = nodeIds.filter((nodeId) =>
    byBot.every((entry) => entry.combined.aboveLimit.includes(nodeId)),
  );

  return {
    anchors: settings.anchors,
    bot: settings.bot,
    seeds: settings.seeds,
    turns: settings.turns,
    dominanceLimit: limit,
    dominanceZ: z,
    byAnchor,
    combined: { outcomes: combined, aboveLimit: above(combined) },
    nodes: {
      byAnchor: nodesByAnchor,
      combined: { outcomes: combinedNodes, aboveLimit: nodesAbove(combinedNodes) },
      bots: byBot.map((entry) => entry.bot),
      byBot,
      aboveLimitForEveryBot,
    },
  };
}

// ---- Rivals persist ------------------------------------------------------------------------

/** One observation of a rival at its lowest, with the campaign it came from. */
export interface RivalLowPoint {
  value: number;
  sportId: string;
  countryId: string;
  turn: number;
  anchor: string;
  bot: BotId;
  seed: number;
}

export interface RivalsPersistCell {
  anchor: string;
  bot: BotId;
  campaigns: number;
  collapses: number;
  /** Lowest rival hardcore share of a country's population seen in this cell. */
  lowestShare: RivalLowPoint | null;
  /** Lowest rival hardcore count relative to its starting count in that country. */
  lowestRetained: RivalLowPoint | null;
  eliminations: number;
}

export interface RivalsPersistReport {
  anchors: string[];
  bots: BotId[];
  seeds: number[];
  turns: number;
  campaigns: number;
  cells: RivalsPersistCell[];
  lowestShare: RivalLowPoint | null;
  lowestRetained: RivalLowPoint | null;
  /** Lowest world hardcore share any rival fell to. */
  lowestGlobalShare: Omit<RivalLowPoint, "countryId" | "turn"> | null;
  /** Every country where a rival's hardcore fans reached zero. The criterion fails if any. */
  eliminations: Omit<RivalLowPoint, "value" | "turn">[];
  passed: boolean;
}

const lower = <T extends { value: number }>(best: T | null, candidate: T): T =>
  best === null || candidate.value < best.value ? candidate : best;

/**
 * Tech plan 2.1 "Rivals persist": no rival is ever fully eliminated from any country or globally,
 * across anchors, bots and seeds. Rival fans are observed after every turn.
 */
export function runRivalsPersist(
  world: World,
  settings: { anchors: string[]; bots: BotId[]; seeds: number[]; turns: number },
  onCampaign?: OnCampaign,
): RivalsPersistReport {
  const cells: RivalsPersistCell[] = [];
  const eliminations: RivalsPersistReport["eliminations"] = [];
  let lowestShare: RivalLowPoint | null = null;
  let lowestRetained: RivalLowPoint | null = null;
  let lowestGlobalShare: RivalsPersistReport["lowestGlobalShare"] = null;
  for (const anchor of settings.anchors) {
    for (const bot of settings.bots) {
      const cell: RivalsPersistCell = {
        anchor,
        bot,
        campaigns: 0,
        collapses: 0,
        lowestShare: null,
        lowestRetained: null,
        eliminations: 0,
      };
      for (const seed of settings.seeds) {
        const played = randomGenomeCampaign(world, seed, anchor, bot, settings.turns);
        onCampaign?.(played);
        cell.campaigns += 1;
        if (played.result.collapsed) cell.collapses += 1;
        for (const rival of played.result.rivalReports) {
          const at = { sportId: rival.sportId, anchor, bot, seed };
          const share = { ...at, ...rival.lowestHardcoreShare };
          const retained = { ...at, ...rival.lowestRetained };
          cell.lowestShare = lower(cell.lowestShare, share);
          cell.lowestRetained = lower(cell.lowestRetained, retained);
          lowestShare = lower(lowestShare, share);
          lowestRetained = lower(lowestRetained, retained);
          lowestGlobalShare = lower(lowestGlobalShare, {
            ...at,
            value: rival.lowestGlobalHardcoreShare,
          });
          for (const countryId of rival.eliminatedFrom) {
            eliminations.push({ ...at, countryId });
            cell.eliminations += 1;
          }
        }
      }
      cells.push(cell);
    }
  }
  return {
    anchors: settings.anchors,
    bots: settings.bots,
    seeds: settings.seeds,
    turns: settings.turns,
    campaigns: cells.reduce((sum, cell) => sum + cell.campaigns, 0),
    cells,
    lowestShare,
    lowestRetained,
    lowestGlobalShare,
    eliminations,
    passed: eliminations.length === 0 && lowestGlobalShare !== null && lowestGlobalShare.value > 0,
  };
}

/**
 * Thins a list of anchors down to `count` by taking evenly spaced entries, keeping the first and
 * the last (decided 2026-09-15). The list comes in sorted by population, so a sample spans the
 * whole range. Deterministic: the same world always gives the same sample.
 */
function evenlySpaced(ids: readonly string[], count: number): string[] {
  if (ids.length <= count) return [...ids];
  if (count === 1) return [ids[0] as string];
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = ids[Math.round((i * (ids.length - 1)) / (count - 1))];
    if (id !== undefined && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Every country, smallest population first. */
function byPopulation(world: World): string[] {
  return [...world.countries].sort((a, b) => a.population - b.population).map((c) => c.id);
}

/**
 * The default anchors for experiments that sweep the whole world (decided 2026-09-15): a sample of
 * balanceTargets.experimentAnchors markets spread evenly across the population range, from the
 * smallest market to the largest. Playing all 213 is hours of simulation; `--anchors all` still
 * does it.
 */
export function sampledAnchors(world: World): string[] {
  return evenlySpaced(byPopulation(world), world.config.balanceTargets.experimentAnchors);
}

/**
 * Typical-size anchors for pacing (decided 2026-09-13): every country whose population lies between
 * the configured quantiles of all countries' populations (nearest rank), sampled down to
 * balanceTargets.experimentAnchors.
 */
export function typicalAnchors(world: World): string[] {
  const [low, high] = world.config.balanceTargets.pacingAnchorPopulationQuantiles;
  const sorted = world.countries.map((c) => c.population).sort((a, b) => a - b);
  const at = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))] ?? 0;
  const min = at(low);
  const max = at(high);
  const typical = byPopulation(world).filter((id) => {
    const population = world.countries.find((c) => c.id === id)?.population ?? 0;
    return population >= min && population <= max;
  });
  return evenlySpaced(typical, world.config.balanceTargets.experimentAnchors);
}

/**
 * One anchor per climate zone, each the median-population country of its zone: a spread of
 * contrasting but unremarkable default anchors.
 */
export function contrastingAnchors(world: World): string[] {
  return CLIMATES.map((climate) => {
    const inZone = [...world.countries]
      .filter((c) => c.climate === climate)
      .sort((a, b) => a.population - b.population);
    return inZone[Math.floor(inZone.length / 2)]?.id;
  }).filter((id): id is string => id !== undefined);
}

// ---- 120-year benchmark --------------------------------------------------------------------

export interface BenchmarkReport {
  anchor: string;
  bot: BotId;
  targetYears: number;
  /** The turn the benchmark campaign won, or null if it had not won by the end. */
  wonTurn: number | null;
  /** Seeds tried until one campaign lasted the full span, with how each attempt ended. */
  attempts: { seed: number; yearsPlayed: number; collapsed: boolean }[];
  completed: boolean;
  turnsPlayed: number;
  yearsPlayed: number;
  simulateMs: number;
  saveBytes: number;
  serializeMs: number;
  loadMs: number;
  landmarks: number;
  yearlySnapshots: number;
}

/** Plays with a bot until the quarter target or the end, with no per-turn reporting. */
function playUntil(
  world: World,
  seed: number,
  anchor: string,
  bot: BotId,
  quarters: number,
): GameState {
  let state = createCampaign(world, {
    seed,
    anchorCountryId: anchor,
    genome: randomGenome(seed),
  });
  while (state.outcome === null && state.quarter < quarters) {
    state = endTurn(runBot(bot, state, world).state, world);
  }
  return state;
}

export function runBenchmark(
  world: World,
  settings: { anchor: string; bot: BotId; firstSeed: number; years: number; maxAttempts: number },
): BenchmarkReport {
  const targetQuarters = settings.years * QUARTERS_PER_YEAR;
  const attempts: BenchmarkReport["attempts"] = [];
  const empty = {
    anchor: settings.anchor,
    bot: settings.bot,
    targetYears: settings.years,
    wonTurn: null,
    attempts,
    completed: false,
    turnsPlayed: 0,
    yearsPlayed: 0,
    simulateMs: 0,
    saveBytes: 0,
    serializeMs: 0,
    loadMs: 0,
    landmarks: 0,
    yearlySnapshots: 0,
  };
  for (let attempt = 0; attempt < settings.maxAttempts; attempt += 1) {
    const seed = settings.firstSeed + attempt;
    const started = performance.now();
    const state = playUntil(world, seed, settings.anchor, settings.bot, targetQuarters);
    const simulateMs = performance.now() - started;
    const years = state.quarter / QUARTERS_PER_YEAR;
    attempts.push({ seed, yearsPlayed: years, collapsed: state.outcome !== null });
    if (state.outcome !== null) continue;

    const serializeStart = performance.now();
    const text = serializeSave(state);
    const serializeMs = performance.now() - serializeStart;
    const loadStart = performance.now();
    deserializeSave(text, world);
    const loadMs = performance.now() - loadStart;
    return {
      ...empty,
      completed: true,
      wonTurn: state.win.won?.turn ?? null,
      turnsPlayed: state.turn - 1,
      yearsPlayed: years,
      simulateMs,
      saveBytes: Buffer.byteLength(text, "utf8"),
      serializeMs,
      loadMs,
      landmarks: state.landmarks.length,
      yearlySnapshots: state.yearly.length,
    };
  }
  return empty;
}
