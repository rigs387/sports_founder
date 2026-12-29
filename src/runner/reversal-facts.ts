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
