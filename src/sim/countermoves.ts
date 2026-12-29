import type { Tournament } from "./tournaments";
import type { Config, CountryState, TimedCountermoveKind } from "./types";

// Effects of rival countermoves in effect in a country (GDD Rival AI). A countermove stored in a
// country's state is in effect for every quarter until its end quarter; the rival AI removes it
// after that (src/sim/rivals.ts). Every size is config. `effect` is the growth tree's countermove
// factor in that country (1 = full size; countermove resistance lowers it; src/sim/growth.ts).

type WithCountermoves = Pick<CountryState, "countermoves">;

/** Whether a countermove of this kind is in effect in the country, by any rival or by `sportId`. */
export function hasCountermove(
  country: WithCountermoves,
  kind: TimedCountermoveKind,
  sportId?: string,
): boolean {
  return country.countermoves.some(
    (move) => move.kind === kind && (sportId === undefined || move.sportId === sportId),
  );
}

/** An exclusive broadcast deal blocks the player's media reach spread channel into the country. */
export function mediaReachBlocked(country: WithCountermoves): boolean {
  return hasCountermove(country, "broadcastDeal");
}

/** A sponsor lockout lowers the player's league media and sponsor revenue in the country. */
export function mediaRevenueFactor(
  country: WithCountermoves,
  config: Config,
  effect: number,
): number {
  return hasCountermove(country, "sponsorLockout")
    ? 1 - config.rivalAI.countermoves.sponsorLockout.mediaRevenueCut * effect
    : 1;
}

/**
 * The size of one rival's countermove of a kind running in a country: 0 when none runs; the
 * growth tree's factor (`effect`) where it was bought against the player; `rivalAI.contest.effect`
 * where it was bought against another rival (GDD v1.47, build plan 2.38 step 4: tuned for the
 * drift check without touching the contest with the player).
 */
function moveSize(
  country: WithCountermoves,
  kind: TimedCountermoveKind,
  sportId: string,
  config: Config,
  effect: number,
): number {
  const move = country.countermoves.find((m) => m.kind === kind && m.sportId === sportId);
  if (!move) return 0;
  return move.targetId === undefined ? effect : config.rivalAI.contest.effect;
}

/**
 * Multipliers on one rival's own conversion rates from its media blitz, youth programs and world
 * championship (GDD v1.47: on the shared fan model the ground they win ages back to rest after
 * they end). The growth tree's factor shrinks countermoves against the player, not championships
 * or a reversal's surge (GDD v1.49, src/sim/reversals.ts).
 */
export function rivalConversionBoosts(
  country: WithCountermoves,
  sportId: string,
  config: Config,
  effect: number,
  tournament: Tournament | null = null,
  surge: { casual: number; hardcore: number } = { casual: 1, hardcore: 1 },
): { casual: number; hardcore: number } {
  const { mediaBlitz, youthPrograms } = config.rivalAI.countermoves;
  return {
    casual:
      (1 +
        mediaBlitz.casualConversionBoost *
          moveSize(country, "mediaBlitz", sportId, config, effect)) *
      (1 + (tournament?.casualConversionBoost ?? 0)) *
      surge.casual,
    hardcore:
      (1 +
        youthPrograms.hardcoreConversionBoost *
          moveSize(country, "youthPrograms", sportId, config, effect)) *
      (1 + (tournament?.hardcoreConversionBoost ?? 0)) *
      surge.hardcore,
  };
}

/** One reclaim running in a country: who wins fans back from whom, and what share a quarter. */
export interface RunningReclaim {
  sportId: string;
  /** The rival it was bought against; null for the player. */
  targetId: string | null;
  share: number;
}

/**
 * The reclaims running in a country (GDD v1.17; against rivals too since GDD v1.47 topic 2.3):
 * each wins `share` of its target's hardcore fans above the turnover floor per quarter. The
 * growth tree's factor shrinks them where the player is the target, `rivalAI.contest.effect`
 * where a rival is.
 */
export function runningReclaims(
  country: WithCountermoves,
  config: Config,
  effect: number,
): RunningReclaim[] {
  const base = config.rivalAI.countermoves.reclaim.sharePerQuarter;
  return country.countermoves
    .filter((move) => move.kind === "reclaim")
    .map((move) => ({
      sportId: move.sportId,
      targetId: move.targetId ?? null,
      share: base * (move.targetId === undefined ? effect : config.rivalAI.contest.effect),
    }));
}
