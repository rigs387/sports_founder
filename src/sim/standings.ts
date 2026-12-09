import { fandomScore } from "./fandom";
import type { GameState, World } from "./types";

// Standings (GDD v1.35): the player's sport against the rival sports, in the world and in each
// country. Read from today's fans and the yearly records; presentation only. Direction (GDD v1.47
// topic 5.3) is measured from the yearly records, never read from the trends table: the change
// over the last `standings.directionYears` recorded years, steady within `steadyShare`.

/** Which way a sport is going over the direction window. */
export type Direction = "rising" | "falling" | "steady";

/** One sport's standing in the world. */
export interface SportStanding {
  sportId: string;
  fandomScore: number;
  casual: number;
  hardcore: number;
  /** Countries where this sport leads by Fandom Score with fans of its own. */
  numberOne: number;
  /**
   * World Fandom Score's change over the direction window (0.1 = +10%), last record against the
   * one `directionYears` before it; null until there are enough records or from nothing.
   */
  change: number | null;
  direction: Direction | null;
}

/** A sport passing another in world Fandom Score, read at a year's end (GDD v1.47 topic 5.4). */
export interface SportPass {
  year: number;
  sportId: string;
  passedId: string;
}

/** One sport's fans in one country. */
export interface CountrySportStanding {
  sportId: string;
  casual: number;
  hardcore: number;
  fandomScore: number;
}

export interface StandingsSnapshot {
  /** The player and the rival sports (the "other sports" bucket is not a sport), best first. */
  sports: SportStanding[];
  /** Each recorded year's world Fandom Score by sport, oldest first. */
  series: { year: number; scores: Record<string, number> }[];
  /** Every pass so far, oldest first: the chart's dated marks. */
  passes: SportPass[];
}

/** The direction a change reads as, or null with no change to read. */
export function directionOf(change: number | null, world: World): Direction | null {
  if (change === null) return null;
  const { steadyShare } = world.config.standings;
  if (change > steadyShare) return "rising";
  if (change < -steadyShare) return "falling";
  return "steady";
}

/** The relative change from `then` to `now`, or null from nothing. */
function changeFrom(then: number | undefined, now: number | undefined): number | null {
  if (then === undefined || now === undefined || then <= 0) return null;
  return now / then - 1;
}

/**
 * Each modeled sport's direction in one country over the direction window (GDD v1.47 topic 5.3),
 * by sport id: its Fandom Score there in the last record against the one `directionYears` before.
 * Empty until there are enough records.
 */
export function countryDirections(
  state: Pick<GameState, "sports" | "yearly">,
  world: World,
  index: number,
): Record<string, { change: number | null; direction: Direction | null }> {
  const { directionYears } = world.config.standings;
  const last = state.yearly.at(-1);
  const then = state.yearly.at(-1 - directionYears);
  if (!last || !then) return {};
  const { casualWeight } = world.config.fandomScore;
  const stride = state.sports.length * 2;
  const score = (fans: readonly number[], i: number) =>
    fandomScore(
      fans[index * stride + i * 2] ?? 0,
      fans[index * stride + i * 2 + 1] ?? 0,
      casualWeight,
    );
  const result: Record<string, { change: number | null; direction: Direction | null }> = {};
  for (const i of modeled(state)) {
    const change = changeFrom(score(then.fans, i), score(last.fans, i));
    result[state.sports[i]?.id ?? ""] = { change, direction: directionOf(change, world) };
  }
  return result;
}

/** The modeled sports' indexes in state order: the player and the rivals. */
function modeled(state: Pick<GameState, "sports">): number[] {
  return state.sports.flatMap((sport, i) => (sport.kind === "other" ? [] : [i]));
}

/** Every modeled sport's fans in one country, best first. */
export function countryStandings(
  state: Pick<GameState, "sports" | "countries">,
  world: World,
  index: number,
): CountrySportStanding[] {
  const { casualWeight } = world.config.fandomScore;
  const country = state.countries[index];
  return modeled(state)
    .map((i) => {
      const fans = country?.fans[i];
      const casual = fans?.casual ?? 0;
      const hardcore = fans?.hardcore ?? 0;
      return {
        sportId: state.sports[i]?.id ?? "",
        casual,
        hardcore,
        fandomScore: fandomScore(casual, hardcore, casualWeight),
      };
    })
    .sort((a, b) => b.fandomScore - a.fandomScore);
}

/** The sport leading a country, if any sport has fans there. */
export function leadingSport(
  state: Pick<GameState, "sports" | "countries">,
  world: World,
  index: number,
): string | null {
  const best = countryStandings(state, world, index)[0];
  return best && best.fandomScore > 0 ? best.sportId : null;
}

export function standingsSnapshot(
  state: Pick<GameState, "sports" | "countries" | "yearly" | "landmarks">,
  world: World,
): StandingsSnapshot {
  const { casualWeight } = world.config.fandomScore;
  const indexes = modeled(state);
  const leaders = new Map<string, number>();
  state.countries.forEach((_, i) => {
    const lead = leadingSport(state, world, i);
    if (lead) leaders.set(lead, (leaders.get(lead) ?? 0) + 1);
  });
  const sports = indexes
    .map((i): SportStanding => {
      let casual = 0;
      let hardcore = 0;
      for (const country of state.countries) {
        casual += country.fans[i]?.casual ?? 0;
        hardcore += country.fans[i]?.hardcore ?? 0;
      }
      const sportId = state.sports[i]?.id ?? "";
      return {
        sportId,
        casual,
        hardcore,
        fandomScore: fandomScore(casual, hardcore, casualWeight),
        numberOne: leaders.get(sportId) ?? 0,
        change: null,
        direction: null,
      };
    })
    .sort((a, b) => b.fandomScore - a.fandomScore);
  const stride = state.sports.length * 2;
  const series = state.yearly.map((record) => {
    const scores: Record<string, number> = {};
    for (const i of indexes) {
      let casual = 0;
      let hardcore = 0;
      for (let c = 0; c < state.countries.length; c += 1) {
        casual += record.fans[c * stride + i * 2] ?? 0;
        hardcore += record.fans[c * stride + i * 2 + 1] ?? 0;
      }
      scores[state.sports[i]?.id ?? ""] = fandomScore(casual, hardcore, casualWeight);
    }
    return { year: record.year, scores };
  });
  const { directionYears } = world.config.standings;
  const last = series.at(-1);
  const then = series.at(-1 - directionYears);
  const measured = sports.map((sport) => {
    const change = changeFrom(then?.scores[sport.sportId], last?.scores[sport.sportId]);
    return { ...sport, change, direction: directionOf(change, world) };
  });
  const passes = state.landmarks.flatMap((l) =>
    l.kind === "sportPassed" ? [{ year: l.year, sportId: l.sportId, passedId: l.passedId }] : [],
  );
  return { sports: measured, series, passes };
}
