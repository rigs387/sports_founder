import { RULE_AXES } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import { hasCountermove } from "./countermoves";
import { campaignSports, startingFans } from "./fan-model";
import { sportTotals } from "./fandom";
import { optionNetDelta } from "./hints";
import { landmarks } from "./records";
import { isCornered, isRebuilding } from "./rival-leagues";
import { driftSteps } from "./rules";
import { outboundStrengths, unblockedMediaReach } from "./spread";
import { grudge } from "./swings";
import {
  type ActiveCountermove,
  type AxisId,
  type Config,
  type ContestFront,
  type CountermoveKind,
  type CountryState,
  ESCALATION_LEVELS,
  type EscalationLevel,
  type GameState,
  type Genome,
  type Landmark,
  PLAYER_INDEX,
  type RivalFront,
  type RivalState,
  type TimedCountermoveKind,
  type World,
} from "./types";

// Rival defense (GDD Rival AI; Late-Game Pressure: "Rivals defend hardest near the top"). Rivals
// defend; they don't hunt. Runs once per quarter, after fans and league business, with no
// randomness:
//   1. Budget. Each rival earns income from its own world Fandom Score, times the defense
//      intensity, and cannot bank more than a capped number of quarters of income.
//   2. Escalation. Per rival, per country, pressure tracks the player's hardcore gains there. The
//      ladder (none → Watching → Defending → Entrenched) climbs one level at a time while the
//      rival holds a meaningful hardcore share and pressure passes the next threshold, and falls
//      one level after a run of calm quarters. Intensity lowers the thresholds near global #1.
//      Near #1 rivals also defend their global position, not just where the player is gaining:
//      pressure is at least positionPressure × near-top progress × the player's hardcore share
//      there, so a rival stays escalated wherever the player holds ground in its territory.
//   3. Countermoves. Effects that have run their course end. Each rival then buys countermoves
//      round-robin across its escalated countries (highest level first, then its biggest hardcore
//      base), in preference order, while budget lasts: it cannot defend everywhere at once. When
//      the countermove it wants most in a country is beyond its budget, it saves up and buys
//      nothing more that quarter. Near #1 intensity also multiplies how many it may buy per quarter.
// Rivals weigh markets by population × wealth (GDD v1.21): they escalate sooner where a market
// matters more, and spend there first among fronts at the same level.
// Near #1 a rival may also reclaim (GDD v1.17): where it was the incumbent and is Entrenched, it
// wins back a share of the player's hardcore fans each quarter while the reclaim runs.
// A rival's own leagues (GDD v1.50, src/sim/rival-leagues.ts): a country where its league is
// Struggling or Near-Collapse comes before every other front, whatever its level; after a collapse
// it buys no broadcast deal or sponsor lockout there until the league is back at its old tier. Its
// worldwide budget never depends on its leagues.
// Rival against rival (GDD v1.47 topic 2): a rival also escalates against any other rival gaining
// hardcore fans on its ground, by the same ladder and from its one budget (`contests`, kept only
// while escalated or pressed): ground taken, the target's hardcore above its 2026 level there,
// pressing only while the rival itself is below its own 2026 level (losing fans). The near-#1 intensity and position pressure apply only to its
// fronts against the player, and at the same level it spends on those first, so near the win
// rivals turn on the player first. Against a rival it may reclaim (Entrenched where it was the
// incumbent, no near-#1 gate), blitz the media or run youth programs; sponsor lockouts and
// broadcast deals aim only at the player. Each rival tries countermoves in its own order
// (`rivalAI.preference`). Rule copying keeps a rival recognizably itself (topic 3.0: locked
// traits, one step from its real rule, two traits changed at most).
// Every escalation change and countermove is recorded as a landmark (contest kinds for fights
// between rivals). Every number is config.

export function newFront(sportId: string): RivalFront {
  return { sportId, level: "none", pressure: 0, quartersAtLevel: 0, calmQuarters: 0 };
}

export function newRivalState(sportId: string, genome: Genome): RivalState {
  return { sportId, genome: { ...genome }, budget: 0, budgetSpent: 0, ruleCopyReadyQuarter: 0 };
}

/** A market's wealth level weight on rival defense (GDD v1.21). */
export function defenseWeight(world: World, countryIndex: number): number {
  const level = world.derived[countryIndex]?.wealthLevel ?? 0;
  return world.config.wealthLevels.levels[level]?.defenseWeight ?? 1;
}

/**
 * How much a market matters to rivals (GDD v1.21): (population × wealth weight ÷ reference) ^
 * exponent, clamped. It divides the escalation thresholds there, so rivals react sooner in big
 * rich markets and later in small poor ones.
 */
export function marketValue(world: World, countryIndex: number): number {
  const { referencePopulation, exponent, min, max } = world.config.rivalAI.marketValue;
  const population = world.countries[countryIndex]?.population ?? 0;
  const value = (population * defenseWeight(world, countryIndex)) / referencePopulation;
  return Math.min(max, Math.max(min, value ** exponent));
}

export function escalationIndex(level: EscalationLevel): number {
  return ESCALATION_LEVELS.indexOf(level);
}

/**
 * How hard every rival defends right now: 1 while the player is far from global #1, rising to
 * maxIntensity as the player's Fandom Score passes the best rival's, reaching it at peakRatio (a
 * little before #1, so the hardest defense meets the player on the way up) and staying there beyond.
 */
export function defenseIntensity(
  state: Pick<GameState, "sports" | "countries">,
  world: World,
): number {
  const { startRatio, peakRatio, maxIntensity } = world.config.rivalAI.nearTop;
  const totals = sportTotals(state, world);
  const player = totals.find((sport) => sport.kind === "player")?.fandomScore ?? 0;
  const best = Math.max(
    0,
    ...totals.filter((sport) => sport.kind === "rival").map((sport) => sport.fandomScore),
  );
  if (best <= 0) return maxIntensity;
  const progress = Math.min(
    1,
    Math.max(0, (player / best - startRatio) / (peakRatio - startRatio)),
  );
  return 1 + (maxIntensity - 1) * progress;
}

/** How far the player is along the near-top ramp: 0 at intensity 1, 1 at maxIntensity. */
export function nearTopProgress(intensity: number, config: Config): number {
  const { maxIntensity } = config.rivalAI.nearTop;
  return maxIntensity > 1 ? (intensity - 1) / (maxIntensity - 1) : 1;
}

/** Budget a rival spends on a countermove in a country. */
export function countermoveCost(world: World, countryIndex: number, kind: CountermoveKind): number {
  const moves = world.config.rivalAI.countermoves;
  if (kind === "ruleCopying") return moves.ruleCopying.cost;
  const population = world.countries[countryIndex]?.population ?? 0;
  return (
    moves[kind].baseCost * (population / 1_000_000) ** world.config.rivalAI.costPopulationExponent
  );
}

export interface RuleCopy {
  axis: AxisId;
  from: string;
  to: string;
}

/** What a rival's rulebook may become (GDD v1.47 topic 3.0): its real genome and locked traits. */
export interface RuleGuard {
  real: Genome;
  locked: readonly string[];
}

/** The guardrails for one rival: its content genome and its locked traits in config. */
export function ruleGuard(world: World, sportId: string): RuleGuard {
  const real = world.rivals.find((rival) => rival.id === sportId)?.genome;
  if (!real) throw new Error(`No rival "${sportId}" in content`);
  return { real, locked: world.config.rivalAI.countermoves.ruleCopying.locked[sportId] ?? [] };
}

/**
 * The player's rule trait that is most popular in a country and that the rival does not share:
 * the rule axis where the player's option has a positive net lever delta there (affinity +
 * accessibility + depth) and beats the rival's own option by the most, within the guardrails:
 * never a locked trait, at most `maxSteps` from the real rule, and no more than
 * `maxTraitsChanged` traits away from the real genome (copying back toward the real rule is always
 * allowed). Null if there is none.
 */
export function ruleToCopy(
  world: World,
  playerGenome: Genome,
  rivalGenome: Genome,
  countryIndex: number,
  guard: RuleGuard,
): RuleCopy | null {
  const { maxSteps, maxTraitsChanged } = world.config.rivalAI.countermoves.ruleCopying;
  const changed = RULE_AXES.filter((axis) => rivalGenome[axis] !== guard.real[axis]).length;
  let best: RuleCopy | null = null;
  let bestMargin = 0;
  for (const axis of RULE_AXES) {
    const theirs = rivalGenome[axis];
    const ours = playerGenome[axis];
    if (theirs === ours || guard.locked.includes(axis)) continue;
    const real = guard.real[axis];
    if (ours !== real) {
      if (driftSteps(axis, real, ours, world) > maxSteps) continue;
      if (theirs === real && changed >= maxTraitsChanged) continue;
    }
    const appeal = optionNetDelta(world, axis, ours, countryIndex);
    const margin = appeal - optionNetDelta(world, axis, theirs, countryIndex);
    if (appeal > 0 && margin > bestMargin) {
      best = { axis, from: theirs, to: ours };
      bestMargin = margin;
    }
  }
  return best;
}

/**
 * One quarter of one rival's escalation in one country. `annualGainShare` is the player's
 * hardcore gain there this quarter as a share of the population per year; `rivalShare` is the
 * rival's hardcore share there.
 */
export function updateFront<F extends RivalFront>(
  front: F,
  annualGainShare: number,
  rivalShare: number,
  intensity: number,
  config: Config,
): F {
  const { escalation, pressureSmoothing } = config.rivalAI;
  const pressure = front.pressure + pressureSmoothing * (annualGainShare - front.pressure);
  return climb(front, pressure, rivalShare, intensity, escalation.thresholds, config);
}

/**
 * One quarter of a rival's front against another rival (GDD v1.47 topic 2.2, ground taken):
 * `ground` is the target's hardcore fans above its 2026 level there, as a share of that level.
 */
export function updateContestFront(
  front: ContestFront,
  ground: number,
  rivalShare: number,
  value: number,
  config: Config,
): ContestFront {
  return climb(
    front,
    Math.max(0, ground),
    rivalShare,
    value,
    config.rivalAI.contest.thresholds,
    config,
  );
}

/** The escalation ladder: climb a level on pressure, step down after a calm run. */
function climb<F extends RivalFront>(
  front: F,
  pressure: number,
  rivalShare: number,
  intensity: number,
  thresholds: Record<Exclude<EscalationLevel, "none">, number>,
  config: Config,
): F {
  const { escalation, meaningfulHardcoreShare } = config.rivalAI;
  const meaningful = rivalShare >= meaningfulHardcoreShare;
  const quartersAtLevel = front.quartersAtLevel + 1;
  const current = escalationIndex(front.level);

  const up = ESCALATION_LEVELS[current + 1];
  if (
    up !== undefined &&
    up !== "none" &&
    meaningful &&
    quartersAtLevel >= escalation.minQuartersAtLevel &&
    pressure >= thresholds[up] / intensity
  ) {
    return { ...front, level: up, pressure, quartersAtLevel: 0, calmQuarters: 0 };
  }
  if (front.level === "none") {
    return { ...front, level: "none", pressure, quartersAtLevel, calmQuarters: 0 };
  }
  const calmLine = (thresholds[front.level] / intensity) * escalation.deescalationRatio;
  const calmQuarters = !meaningful || pressure < calmLine ? front.calmQuarters + 1 : 0;
  const down = ESCALATION_LEVELS[current - 1];
  if (down !== undefined && calmQuarters >= escalation.deescalationQuarters) {
    return { ...front, level: down, pressure, quartersAtLevel: 0, calmQuarters: 0 };
  }
  return { ...front, pressure, quartersAtLevel, calmQuarters };
}

/**
 * Whether a rival may reclaim another sport's hardcore fans in a country. Against the player
 * (GDD v1.17): near #1 only, where it was the incumbent at the start, with none running and the
 * player holding hardcore fans. Against a rival (GDD v1.47 topic 2.3, `targetId`): the same
 * without the near-#1 gate, the target holding hardcore fans above the floor.
 */
export function reclaimAllowed(
  country: CountryState,
  sportId: string,
  world: World,
  countryIndex: number,
  progress: number,
  target: { id: string; index: number } | null = null,
): boolean {
  const { meaningfulHardcoreShare, countermoves } = world.config.rivalAI;
  const home = world.countries[countryIndex]?.startingRivalFans[sportId]?.hardcore ?? 0;
  if (home < meaningfulHardcoreShare || hasCountermove(country, "reclaim", sportId)) return false;
  if (target) {
    const population = world.countries[countryIndex]?.population ?? 0;
    const floor = Math.ceil(world.config.turnover.floorShare * population);
    return (country.fans[target.index]?.hardcore ?? 0) > floor;
  }
  return (
    progress >= countermoves.reclaim.minNearTopProgress &&
    progress > 0 &&
    (country.fans[PLAYER_INDEX]?.hardcore ?? 0) > 0
  );
}

/** Whether a timed countermove would do anything in a country right now. */
function countermoveUseful(
  kind: TimedCountermoveKind,
  country: CountryState,
  sportId: string,
  world: World,
  strengths: readonly number[],
  countryIndex: number,
  progress: number,
  target: { id: string; index: number } | null,
): boolean {
  switch (kind) {
    case "reclaim":
      return reclaimAllowed(country, sportId, world, countryIndex, progress, target);
    case "mediaBlitz":
    case "youthPrograms":
      return !hasCountermove(country, kind, sportId);
    // Aimed only at the player.
    case "broadcastDeal":
      return (
        target === null &&
        !hasCountermove(country, kind) &&
        unblockedMediaReach(world, strengths, countryIndex) > 0
      );
    case "sponsorLockout":
      return target === null && !hasCountermove(country, kind) && country.league !== null;
  }
}

export interface RivalStep {
  rivals: RivalState[];
  countries: CountryState[];
  landmarks: Landmark[];
}

/** The player's hardcore gain in a country this quarter, as a share of the population per year. */
function annualGain(
  before: CountryState | undefined,
  after: CountryState,
  index: number,
  population: number,
): number {
  const gained = (after.fans[index]?.hardcore ?? 0) - (before?.fans[index]?.hardcore ?? 0);
  return (Math.max(0, gained) / population) * QUARTERS_PER_YEAR;
}

const startingHardcore = new WeakMap<World, number[][]>();
/** Each rival's 2026 hardcore fans per country, in campaign sport order (the ground-taken base). */
function rivalStartingHardcore(world: World): number[][] {
  const cached = startingHardcore.get(world);
  if (cached) return cached;
  const sports = campaignSports(world);
  const found = world.countries.map((_country, c) =>
    startingFans(world, c, sports).map((fans) => fans.hardcore),
  );
  startingHardcore.set(world, found);
  return found;
}

/**
 * The rival AI for one quarter. `before` is the state at the start of the quarter; `after` is every
 * country once this quarter's fans and league business have moved; `quarter` is the quarter just
 * simulated.
 */
export function stepRivals(
  before: GameState,
  after: readonly CountryState[],
  quarter: number,
  world: World,
): RivalStep {
  const { rivalAI } = world.config;
  const found: Landmark[] = [];
  const turn = before.turn;
  const current = { sports: before.sports, countries: after as CountryState[] };
  const intensity = defenseIntensity(current, world);
  const movesAllowed = Math.floor(rivalAI.movesPerQuarter * intensity);
  const progress = nearTopProgress(intensity, world.config);
  const positionWeight = rivalAI.nearTop.positionPressure * progress;
  const totals = sportTotals(current, world);
  // A contest front at rest below this is dropped (it is far from climbing).
  const dropBelow = rivalAI.contest.thresholds.watching * rivalAI.escalation.deescalationRatio;

  const rivals = before.rivals.map((rival): RivalState => {
    const score = totals.find((sport) => sport.sportId === rival.sportId)?.fandomScore ?? 0;
    const income = rivalAI.budget.incomePerFandomScore * score * intensity;
    const budget = Math.min(rival.budget + income, rivalAI.budget.capQuarters * income);
    return { ...rival, budget };
  });
  const sportIndexOf = new Map(before.sports.map((sport, index) => [sport.id, index]));
  const rivalIndices = before.sports.flatMap((sport, index) =>
    sport.kind === "rival" ? [index] : [],
  );

  const countries = after.map((country, index): CountryState => {
    const population = world.countries[index]?.population ?? 1;
    const was = before.countries[index];
    const value = marketValue(world, index);
    const hardcoreNow = country.fans[PLAYER_INDEX]?.hardcore ?? 0;
    const annualGainShare = Math.max(
      annualGain(was, country, PLAYER_INDEX, population),
      positionWeight * (hardcoreNow / population),
    );
    const defense = country.defense.map((front) => {
      const rivalHardcore = country.fans[sportIndexOf.get(front.sportId) ?? -1]?.hardcore ?? 0;
      // Rivals react sooner where the market matters more (GDD v1.21).
      const next = updateFront(
        front,
        annualGainShare,
        rivalHardcore / population,
        // And sooner where the player went after them in a slump (GDD v1.57).
        intensity * value * grudge(before, world, country.countryId, front.sportId).intensity,
        world.config,
      );
      if (next.level !== front.level) {
        const escalated = escalationIndex(next.level) > escalationIndex(front.level);
        found.push(
          (escalated ? landmarks.rivalEscalated : landmarks.rivalDeescalated)(
            turn,
            quarter,
            country.countryId,
            front.sportId,
            front.level,
            next.level,
          ),
        );
      }
      return next;
    });

    // Rival against rival (ground taken): every rival's front against every other rival above
    // its 2026 level here.
    const startHardcore = rivalStartingHardcore(world)[index] ?? [];
    const contests: ContestFront[] = [];
    for (const t of rivalIndices) {
      // Measured against at least the meaningful share of the population, so a few fans of a
      // tiny sport never read as ground taken.
      const base = startHardcore[t] ?? 0;
      const floor = rivalAI.meaningfulHardcoreShare * population;
      const ground = ((country.fans[t]?.hardcore ?? 0) - base) / Math.max(base, floor);
      const targetId = before.sports[t]?.id ?? "";
      for (const s of rivalIndices) {
        if (t === s) continue;
        const sportId = before.sports[s]?.id ?? "";
        const front = country.contests.find(
          (f) => f.sportId === sportId && f.targetId === targetId,
        );
        if (!front && ground < dropBelow) continue;
        const start: ContestFront = front ?? { ...newFront(sportId), targetId };
        // It presses only while it is itself below its 2026 level here, actually losing fans
        // (decided 2026-12-06, build plan 2.38 step 4): when both sides are rising, neither
        // escalates, so countermoves cannot feed an arms race.
        const held = country.fans[s]?.hardcore ?? 0;
        const losing = held < (startHardcore[s] ?? 0);
        const next = updateContestFront(
          start,
          losing ? ground : 0,
          held / population,
          value,
          world.config,
        );
        if (next.level !== start.level) {
          const escalated = escalationIndex(next.level) > escalationIndex(start.level);
          found.push(
            (escalated ? landmarks.contestEscalated : landmarks.contestDeescalated)(
              turn,
              quarter,
              country.countryId,
              sportId,
              targetId,
              start.level,
              next.level,
            ),
          );
        }
        if (next.level !== "none" || next.pressure >= dropBelow) contests.push(next);
      }
    }
    const countermoves = country.countermoves.filter((move) => move.endQuarter > quarter);
    return { ...country, defense, contests, countermoves };
  });

  const strengths = outboundStrengths({ countries }, world);
  const moves = rivalAI.countermoves;
  rivals.forEach((start, r) => {
    let rival = start;
    const sportIndex = sportIndexOf.get(rival.sportId) ?? -1;
    // A bucket of several sports has no one rulebook to change (GDD v1.45 topic 5): combat
    // sports never copies rules, and its genome stays as written.
    const copiesRules =
      world.rivals.find((sport) => sport.id === rival.sportId)?.copiesRules ?? true;
    const guard = ruleGuard(world, rival.sportId);
    const order = rivalAI.preference[rival.sportId]?.order ?? [];
    type Front = {
      index: number;
      level: number;
      cornered: boolean;
      target: { id: string; index: number } | null;
      base: number;
    };
    const leagues = new Map(
      before.rivalLeagues.flatMap((l) =>
        l.sportId === rival.sportId ? [[l.countryId, l] as const] : [],
      ),
    );
    const fronts: Front[] = [];
    countries.forEach((country, index) => {
      // Its hardcore base there, weighted by the market's wealth (GDD v1.21).
      const base = (country.fans[sportIndex]?.hardcore ?? 0) * defenseWeight(world, index);
      const level = escalationIndex(country.defense[r]?.level ?? "none");
      const cornered = isCornered(leagues.get(country.countryId));
      if (level > 0) fronts.push({ index, level, cornered, target: null, base });
      for (const contest of country.contests) {
        if (contest.sportId !== rival.sportId || contest.level === "none") continue;
        const targetIndex = sportIndexOf.get(contest.targetId) ?? -1;
        fronts.push({
          index,
          level: escalationIndex(contest.level),
          cornered,
          target: { id: contest.targetId, index: targetIndex },
          base,
        });
      }
    });
    // A cornered league's country first, then highest level first; at a level, fronts against the player first (GDD v1.47 topic 2.2).
    fronts.sort(
      (a, b) =>
        Number(b.cornered) - Number(a.cornered) ||
        b.level - a.level ||
        Number(a.target !== null) - Number(b.target !== null) ||
        b.base - a.base ||
        a.index - b.index ||
        (a.target?.index ?? 0) - (b.target?.index ?? 0),
    );

    let bought = 0;
    let boughtThisPass = true;
    let saving = false;
    while (boughtThisPass && !saving && bought < movesAllowed) {
      boughtThisPass = false;
      for (const front of fronts) {
        if (bought >= movesAllowed || saving) break;
        const country = countries[front.index];
        if (!country) continue;
        for (const kind of order) {
          if (front.level < escalationIndex(moves[kind].minLevel)) continue;
          if (kind === "ruleCopying" && !copiesRules) continue;
          if (
            (kind === "broadcastDeal" || kind === "sponsorLockout") &&
            isRebuilding(leagues.get(country.countryId))
          )
            continue;
          const copy =
            kind === "ruleCopying" && quarter >= rival.ruleCopyReadyQuarter
              ? ruleToCopy(world, before.genome, rival.genome, front.index, guard)
              : null;
          if (
            kind === "ruleCopying"
              ? copy === null
              : !countermoveUseful(
                  kind,
                  country,
                  rival.sportId,
                  world,
                  strengths,
                  front.index,
                  progress,
                  front.target,
                )
          ) {
            continue;
          }
          // The move the rival wants most here is beyond its budget: it saves up for it rather than
          // settling for a lesser one, and buys nothing more this quarter.
          const cost = countermoveCost(world, front.index, kind);
          if (cost > rival.budget) {
            saving = true;
            break;
          }
          if (kind === "ruleCopying" && copy !== null) {
            rival = {
              ...rival,
              genome: { ...rival.genome, [copy.axis]: copy.to } as Genome,
              budget: rival.budget - cost,
              budgetSpent: rival.budgetSpent + cost,
              ruleCopyReadyQuarter: quarter + moves.ruleCopying.cooldownQuarters,
            };
            found.push(
              landmarks.rivalRuleCopied(
                turn,
                quarter,
                country.countryId,
                rival.sportId,
                copy.axis,
                copy.from,
                copy.to,
              ),
            );
          } else if (kind !== "ruleCopying") {
            const endQuarter = quarter + moves[kind].durationQuarters;
            const move: ActiveCountermove = front.target
              ? { kind, sportId: rival.sportId, targetId: front.target.id, endQuarter }
              : { kind, sportId: rival.sportId, endQuarter };
            countries[front.index] = { ...country, countermoves: [...country.countermoves, move] };
            rival = {
              ...rival,
              budget: rival.budget - cost,
              budgetSpent: rival.budgetSpent + cost,
            };
            found.push(
              front.target
                ? landmarks.contestCountermove(
                    turn,
                    quarter,
                    country.countryId,
                    rival.sportId,
                    front.target.id,
                    kind,
                    endQuarter,
                  )
                : landmarks.rivalCountermove(
                    turn,
                    quarter,
                    country.countryId,
                    rival.sportId,
                    kind,
                    endQuarter,
                  ),
            );
          }
          bought += 1;
          boughtThisPass = true;
          break;
        }
      }
    }
    rivals[r] = rival;
  });

  return { rivals, countries, landmarks: found };
}
