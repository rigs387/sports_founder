import {
  type GameState,
  type LeagueTierId,
  localRank,
  PLAYER_INDEX,
  QUARTERS_PER_YEAR,
  type ReversalStart,
  reversalNeighbors,
  type World,
} from "../sim";

// What a forced reversal did to its region (GDD v1.49, tech plan 2.40 step 1), a year at a time:
// recorded on CampaignResult.reversal, read by reversal.ts. The comparison campaign records the
// same countries with nothing started.

/** A reversal forced on a campaign (CampaignPlan.reversal). */
export interface ForcedReversal extends ReversalStart {
  /** The turn it starts on. */
  turn: number;
  /** False records the same countries without starting it: the comparison campaign. */
  start: boolean;
}

export interface RegionYear {
  /** Full years since the reversal's turn; 0 is the moment before it starts. */
  year: number;
  countryId: string;
  playerCasual: number;
  playerHardcore: number;
  /** The rival's fans; 0 for a cause without one. */
  rivalFans: number;
  tier: LeagueTierId | null;
  localRank: number;
}

export interface ReversalFacts {
  forced: ForcedReversal;
  years: RegionYear[];
  /** Neighbors it reached, and how many years in. */
  reached: { countryId: string; year: number }[];
}

export function newReversalFacts(forced: ForcedReversal): ReversalFacts {
  return { forced, years: [], reached: [] };
}

/** Records the region if `state` stands a whole number of years after the reversal's turn. */
export function recordReversal(
  facts: ReversalFacts,
  state: GameState,
  world: World,
  startQuarter: number,
): void {
  const { forced } = facts;
  for (const reversal of state.reversals.running)
    for (const { countryId, quarter } of reversal.reached)
      if (!facts.reached.some((r) => r.countryId === countryId))
        facts.reached.push({ countryId, year: (quarter - startQuarter) / QUARTERS_PER_YEAR });
  const elapsed = state.quarter - startQuarter;
  if (elapsed % QUARTERS_PER_YEAR !== 0) return;
  const watched = new Set([
    forced.countryId,
    ...reversalNeighbors(world, forced.countryId).map((n) => n.countryId),
  ]);
  state.countries.forEach((country, index) => {
    if (!watched.has(country.countryId)) return;
    const player = country.fans[PLAYER_INDEX];
    const rival = country.fans.find((fans) => fans.sportId === forced.sportId);
    facts.years.push({
      year: elapsed / QUARTERS_PER_YEAR,
      countryId: country.countryId,
      playerCasual: player?.casual ?? 0,
      playerHardcore: player?.hardcore ?? 0,
      rivalFans: (rival?.casual ?? 0) + (rival?.hardcore ?? 0),
      tier: country.league?.tier ?? null,
      localRank: localRank(state, world, index),
    });
  });
}

/** The reversals one campaign saw, read from its landmarks and yearly records. */
export interface ReversalTally {
  starts: {
    causeId: string;
    group: string;
    sportId: string | null;
    countryId: string;
    year: number;
    reached: number;
    atAnchor: boolean;
  }[];
  mostAtOnce: number;
  /**
   * Five-year stretches from reversals.start.fromYear, and how many had a real market (1 million
   * player fans or more) end at least 10% below where it began; `countries` is their average number.
   */
  fiveYears: { spans: number; losing: number; countries: number };
}

const REAL_MARKET_FANS = 1_000_000;
const LOST_SHARE = 0.1;
const SPAN_YEARS = 5;

export function reversalTally(state: GameState, world: World): ReversalTally {
  const { causes, start } = world.config.reversals;
  const { startYear } = world.config.calendar;
  const starts: ReversalTally["starts"] = [];
  const byId = new Map<number, ReversalTally["starts"][number]>();
  let running = 0;
  let mostAtOnce = 0;
  for (const landmark of state.landmarks) {
    if (landmark.kind === "reversalStarted") {
      const entry = {
        causeId: landmark.causeId,
        group: causes.find((cause) => cause.id === landmark.causeId)?.group ?? "",
        sportId: landmark.sportId,
        countryId: landmark.countryId,
        year: startYear + Math.floor(landmark.quarter / QUARTERS_PER_YEAR),
        reached: 0,
        atAnchor: landmark.countryId === state.anchorCountryId,
      };
      starts.push(entry);
      byId.set(landmark.reversalId, entry);
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
    } else if (landmark.kind === "reversalSpread") {
      const entry = byId.get(landmark.reversalId);
      if (entry) entry.reached += 1;
    } else if (landmark.kind === "reversalEnded") running -= 1;
  }

  const stride = state.sports.length * 2;
  const from = state.yearly.findIndex((record) => record.year >= start.fromYear);
  const fiveYears = { spans: 0, losing: 0, countries: 0 };
  let countries = 0;
  for (let y = from; from >= 0 && y + SPAN_YEARS < state.yearly.length; y += SPAN_YEARS) {
    const before = state.yearly[y]?.fans ?? [];
    const after = state.yearly[y + SPAN_YEARS]?.fans ?? [];
    const lost = world.countries.filter((_country, c) => {
      const was = (before[c * stride] ?? 0) + (before[c * stride + 1] ?? 0);
      const is = (after[c * stride] ?? 0) + (after[c * stride + 1] ?? 0);
      return was >= REAL_MARKET_FANS && is < was * (1 - LOST_SHARE);
    }).length;
    fiveYears.spans += 1;
    if (lost > 0) fiveYears.losing += 1;
    countries += lost;
  }
  fiveYears.countries = countries / Math.max(1, fiveYears.spans);
  return { starts, mostAtOnce, fiveYears };
}
