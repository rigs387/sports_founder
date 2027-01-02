import { yearOfQuarter } from "./calendar";
import type { GameState, World } from "./types";

// The retrospective (GDD v1.38): what a retired campaign looks back on. Everything else on the
// page is already in the snapshot: the book of the sport (GDD v1.63), the standings series, the
// amendments, the Hall of Fame, the World Championship's tournaments and the legacy goals.

export interface RetrospectiveSnapshot {
  /** The year the sport was founded and the year its founder retired. */
  foundedYear: number;
  retiredYear: number;
}

/** The retrospective of a retired campaign, or null while it is still played (or was lost). */
export function retrospectiveSnapshot(
  state: GameState,
  world: World,
): RetrospectiveSnapshot | null {
  if (state.outcome?.kind !== "retired") return null;
  return {
    foundedYear: yearOfQuarter(0, world.config),
    retiredYear: yearOfQuarter(state.outcome.quarter, world.config),
  };
}
