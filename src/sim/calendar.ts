import type { Config, GameState, PpTier } from "./types";

// Calendar and tier-table lookups shared by the turn loop, actions and snapshots.

export const QUARTERS_PER_YEAR = 4;

export function tierEntry(tier: number, config: Config): PpTier {
  const entry = config.ppTiers.find((candidate) => candidate.tier === tier);
  if (!entry) throw new Error(`No PP tier ${tier} in config`);
  return entry;
}

export function turnLengthQuarters(tier: number, config: Config): number {
  return tierEntry(tier, config).turnLengthQuarters;
}

/**
 * Turns a span of quarters takes at a tier's turn length, rounded up (GDD v1.45 topic 4b):
 * settings that mean time are in quarters, so they hold whatever a turn's length.
 */
export function turnsFor(quarters: number, tier: number, config: Config): number {
  return Math.ceil(quarters / turnLengthQuarters(tier, config));
}

/** The in-game year a quarter falls in. */
export function yearOfQuarter(quarter: number, config: Config): number {
  return config.calendar.startYear + Math.floor(quarter / QUARTERS_PER_YEAR);
}

/**
 * The quarters a full flagship season is played in (GDD v1.54): the year less the offseason's own.
 */
export const SEASON_QUARTERS = QUARTERS_PER_YEAR - 1;

/**
 * Whether the season has ended and its offseason has not opened yet (GDD v1.54): the quarter of the
 * champion's news. No matches are played while the offseason comes.
 */
export function seasonOver(state: Pick<GameState, "flagship">): boolean {
  const { offseason, quartersPlayed, seasonQuarters } = state.flagship;
  return !offseason && quartersPlayed >= seasonQuarters;
}

/** Between two seasons: the last one has ended and `flagship.season` is the next to be played. */
export function betweenSeasons(state: Pick<GameState, "flagship">): boolean {
  return state.flagship.offseason || seasonOver(state);
}

/**
 * Whether the offseason is open (GDD v1.24): the quarter after the season's end (GDD v1.54), until
 * the turn ends. League business happens only in it, once a year.
 */
export function offseasonOpen(state: Pick<GameState, "flagship">): boolean {
  return state.flagship.offseason;
}

/**
 * Whether the flagship season under way is lost to a stoppage (GDD v1.39): the refused talks
 * were for it. It lasts until the next offseason opens.
 */
export function seasonStopped(state: Pick<GameState, "agreement" | "flagship">): boolean {
  const season = state.flagship.season - (seasonOver(state) ? 1 : 0);
  return !state.flagship.offseason && state.agreement.stoppageSeason === season;
}
