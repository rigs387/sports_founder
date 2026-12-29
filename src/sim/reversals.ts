import { createRngState, nextFloat, restoreRng, saveRng } from "./rng";
import {
  type Config,
  type CountryState,
  type GameState,
  PLAYER_INDEX,
  type Reversal,
  type ReversalsState,
  type World,
} from "./types";

// Reversals (GDD v1.49, tech plan 2.40 step 1). A reversal takes ground from the player in one
// region for years: another sport's triumph, the player's own success backfiring, or the wider
// world. Config `reversals` holds every number.
//   strength  0–1 in the starting country: builds over curve.buildQuarters, holds for
//             peakQuarters, fades over fadeQuarters, then the reversal is over
//   spreads   from spread.fromQuarter to untilQuarter, each neighbor rolls each quarter at
//             chancePerQuarter × its strongest link (a land border, a short sea crossing, the
//             same first language). A neighbor needs player fans to lose and, for a rival's
//             reversal, a real following for that sport. Its strength builds from its own arrival,
//             to spread.strength of the starting country's, and fades with it
//   does      in stepQuarter: lifts the rival's conversion (rivalSurge) and loosens the player's
//             hold (playerHold): lower conversion, higher casual churn, more hardcore turnover.
//             Casual fans are not exclusive, so the lift alone would take almost nothing
// Where two reversals meet, the stronger one counts; they never add up. Rolls come from the
// reversals' own random stream, drawn only while one is spreading, so the world's random sequence
// never depends on them. Nothing starts one yet except `startReversal` (tests and the runner).

const REVERSALS_STREAM = 0x1f83_d9ab;

export function newReversals(seed: number): ReversalsState {
  return { rng: createRngState((seed ^ REVERSALS_STREAM) >>> 0), nextId: 1, running: [] };
}

/** Quarters from a reversal's start to its end. */
export function reversalLength(config: Config): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = config.reversals.curve;
  return buildQuarters + peakQuarters + fadeQuarters;
}

/** Strength in the starting country in the quarter `elapsed` quarters after the start (0 first). */
export function reversalCurve(elapsed: number, config: Config): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = config.reversals.curve;
  if (elapsed < 0) return 0;
  const built = Math.min(1, (elapsed + 1) / buildQuarters);
  const fading = elapsed + 1 - buildQuarters - peakQuarters;
  return fading <= 0 ? built : Math.max(0, 1 - fading / fadeQuarters);
}

/** A reversal's strength (0–1) in a country in the quarter played from `quarter`. */
export function reversalStrength(
  reversal: Reversal,
  countryId: string,
  quarter: number,
  config: Config,
): number {
  const whole = reversalCurve(quarter - reversal.startQuarter, config);
  if (countryId === reversal.countryId) return whole;
  const reached = reversal.reached.find((r) => r.countryId === countryId);
  if (!reached || quarter < reached.quarter) return 0;
  const arrived = (quarter - reached.quarter + 1) / config.reversals.curve.buildQuarters;
  return config.reversals.spread.strength * Math.min(whole, arrived);
}

type Reversing = Pick<GameState, "reversals" | "quarter">;

/** The strongest reversal in a country, among those `matches` accepts. */
function strongest(
  state: Reversing,
  world: World,
  countryId: string,
  matches: (reversal: Reversal) => boolean,
): number {
  let best = 0;
  for (const reversal of state.reversals.running)
    if (matches(reversal))
      best = Math.max(best, reversalStrength(reversal, countryId, state.quarter, world.config));
  return best;
}

/** Multipliers on a rival's conversion in a country from its own reversals there. */
export function rivalSurge(
  state: Reversing,
  world: World,
  countryId: string,
  sportId: string,
): { casual: number; hardcore: number } {
  const strength = strongest(state, world, countryId, (r) => r.sportId === sportId);
  const { casualConversionBoost, hardcoreConversionBoost } = world.config.reversals.rival;
  return {
    casual: 1 + casualConversionBoost * strength,
    hardcore: 1 + hardcoreConversionBoost * strength,
  };
}

/** Multipliers on the player's own rates in a country while reversals run there (1 = none). */
export interface PlayerHold {
  casualConversion: number;
  casualChurn: number;
  hardcoreConversion: number;
  turnover: number;
}

export function playerHold(state: Reversing, world: World, countryId: string): PlayerHold {
  const strength = strongest(state, world, countryId, () => true);
  const hold = world.config.reversals.player;
  return {
    casualConversion: 1 - hold.casualConversionCut * strength,
    casualChurn: 1 + hold.casualChurnBoost * strength,
    hardcoreConversion: 1 - hold.hardcoreConversionCut * strength,
    turnover: 1 + hold.turnoverBoost * strength,
  };
}

/** A country a reversal could spread to, by content index, and its strongest link (0–1). */
export interface ReversalNeighbor {
  index: number;
  countryId: string;
  link: number;
}

/**
 * A country's neighbors for a reversal, in content order: land borders, short sea crossings (the
 * spread model's sea links; an island country has no other neighbor) and the same first language.
 * Second languages do not count: English is one nearly everywhere.
 */
export function reversalNeighbors(world: World, countryId: string): ReversalNeighbor[] {
  const { links } = world.config.reversals.spread;
  const from = world.countries.find((country) => country.id === countryId);
  if (!from) throw new Error(`No country "${countryId}"`);
  return world.countries.flatMap((country, index) => {
    if (country.id === countryId) return [];
    const land = from.neighbors.includes(country.id) || country.neighbors.includes(countryId);
    const sea = from.seaLinks.includes(country.id) || country.seaLinks.includes(countryId);
    const language = from.languages.primary === country.languages.primary;
    const link = Math.max(
      land ? links.land : 0,
      sea ? links.sea : 0,
      language ? links.language : 0,
    );
    return link > 0 ? [{ index, countryId: country.id, link }] : [];
  });
}

/** Whether a country has the rival's following (a real casual share) a reversal of it needs. */
function followsSport(
  country: CountryState | undefined,
  population: number,
  sportId: string,
  config: Config,
): boolean {
  const fans = country?.fans.find((f) => f.sportId === sportId);
  return (
    !!fans && fans.casual + fans.hardcore >= config.reversals.spread.minRivalShare * population
  );
}

export interface ReversalStart {
  /** A cause in config `reversals.causes`. */
  causeId: string;
  /** The rival it is about; null for a cause without one. */
  sportId: string | null;
  countryId: string;
}

/** Starts a reversal now, whatever the world looks like: tests and the runner force one here. */
export function startReversal(state: GameState, world: World, start: ReversalStart): GameState {
  const { reversals } = state;
  const reversal: Reversal = {
    id: reversals.nextId,
    causeId: start.causeId,
    sportId: start.sportId,
    countryId: start.countryId,
    startQuarter: state.quarter,
    reached: [],
  };
  const problems = reversalProblems(reversal, state, world);
  if (problems.length > 0) throw new Error(`Cannot start a reversal: ${problems.join("; ")}`);
  return {
    ...state,
    reversals: {
      ...reversals,
      nextId: reversals.nextId + 1,
      running: [...reversals.running, reversal],
    },
  };
}

/**
 * The reversals after the quarter numbered `quarter`, given the countries it left: they spread to
 * neighbors and end. With none running the state comes back untouched and nothing is rolled.
 */
export function stepReversals(
  state: Pick<GameState, "reversals">,
  world: World,
  countries: readonly CountryState[],
  quarter: number,
): ReversalsState {
  const { reversals } = state;
  if (reversals.running.length === 0) return reversals;
  const { config } = world;
  const { spread } = config.reversals;
  const rng = restoreRng(reversals.rng);
  const length = reversalLength(config);
  const running = reversals.running
    .filter((reversal) => quarter - reversal.startQuarter < length)
    .map((reversal): Reversal => {
      const elapsed = quarter - reversal.startQuarter;
      if (elapsed < spread.fromQuarter || elapsed >= spread.untilQuarter) return reversal;
      const room = spread.maxNeighbors - reversal.reached.length;
      if (room <= 0) return reversal;
      const hits: { countryId: string; margin: number }[] = [];
      for (const { index, countryId, link } of reversalNeighbors(world, reversal.countryId)) {
        if (reversal.reached.some((r) => r.countryId === countryId)) continue;
        const country = countries[index];
        const player = country?.fans[PLAYER_INDEX];
        if (!player || player.casual + player.hardcore === 0) continue;
        const population = world.countries[index]?.population ?? 1;
        if (
          reversal.sportId !== null &&
          !followsSport(country, population, reversal.sportId, config)
        )
          continue;
        const margin = nextFloat(rng) - spread.chancePerQuarter * link;
        if (margin < 0) hits.push({ countryId, margin });
      }
      if (hits.length === 0) return reversal;
      // With more neighbors caught than places left, the clearest rolls take them.
      const caught = hits.sort((a, b) => a.margin - b.margin).slice(0, room);
      return {
        ...reversal,
        reached: [...reversal.reached, ...caught.map(({ countryId }) => ({ countryId, quarter }))],
      };
    });
  return { ...reversals, rng: saveRng(rng), running };
}

function reversalProblems(
  reversal: Reversal,
  state: Pick<GameState, "sports" | "quarter">,
  world: World,
): string[] {
  const problems: string[] = [];
  const known = (id: string) => world.countries.some((country) => country.id === id);
  const cause = world.config.reversals.causes.find((c) => c.id === reversal.causeId);
  if (!cause) problems.push(`unknown cause "${reversal.causeId}"`);
  else if (cause.rival !== (reversal.sportId !== null))
    problems.push(`cause "${cause.id}" ${cause.rival ? "needs a rival sport" : "has no rival"}`);
  if (
    reversal.sportId !== null &&
    !state.sports.some((sport) => sport.kind === "rival" && sport.id === reversal.sportId)
  )
    problems.push(`"${reversal.sportId}" is not a rival sport`);
  if (!known(reversal.countryId)) problems.push(`unknown country "${reversal.countryId}"`);
  if (reversal.startQuarter > state.quarter)
    problems.push(`starts at quarter ${reversal.startQuarter}, in the future`);
  const seen = new Set([reversal.countryId]);
  for (const reached of reversal.reached) {
    if (!known(reached.countryId)) problems.push(`reached unknown country "${reached.countryId}"`);
    if (seen.has(reached.countryId)) problems.push(`reached "${reached.countryId}" twice`);
    seen.add(reached.countryId);
    if (reached.quarter <= reversal.startQuarter || reached.quarter > state.quarter)
      problems.push(`reached "${reached.countryId}" at an impossible quarter ${reached.quarter}`);
  }
  return problems;
}

/** Every way the reversals state is invalid (invariants.ts). */
export function reversalsProblems(state: GameState, world: World): string[] {
  const { running, nextId } = state.reversals;
  const problems: string[] = [];
  const ids = new Set<number>();
  for (const reversal of running) {
    const where = `reversal ${reversal.id}`;
    if (ids.has(reversal.id)) problems.push(`${where} is listed twice`);
    ids.add(reversal.id);
    if (reversal.id >= nextId) problems.push(`${where} is not below the next id ${nextId}`);
    problems.push(...reversalProblems(reversal, state, world).map((p) => `${where}: ${p}`));
  }
  return problems;
}
