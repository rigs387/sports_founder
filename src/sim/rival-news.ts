import { startingRivalFanCounts } from "../content/derive";
import { fandomScore } from "./fandom";
import { landmarks } from "./records";
import type { CountryState, GameState, Landmark, World, YearlySnapshot } from "./types";

// Rival news (GDD v1.47 topic 5, build plan 2.38 step 5): facts read once a year, when the
// yearly record is written, by comparing the year's fans with the last record. Three facts, each
// a landmark for every country (the player-facing toasts filter them to the player's markets):
//   - a rival becomes a country's #1 by Fandom Score (`rivalLeads`), from whoever led before;
//   - a rival breaks into a country (`rivalBreaksIn`): its hardcore share reaches
//     `rivalAI.meaningfulHardcoreShare` for the first time in a market where it began below it;
//   - a sport passes another in world Fandom Score (`sportPassed`), the player included.
// Read yearly, never quarterly, so a close race does not flicker into news every quarter.

/** Reads one sport's casual and hardcore fans in one country. */
type FanReader = (country: number, sport: number) => { casual: number; hardcore: number };

function recordReader(record: YearlySnapshot, sports: number): FanReader {
  const stride = sports * 2;
  return (country, sport) => ({
    casual: record.fans[country * stride + sport * 2] ?? 0,
    hardcore: record.fans[country * stride + sport * 2 + 1] ?? 0,
  });
}

function countriesReader(countries: readonly CountryState[]): FanReader {
  return (country, sport) => countries[country]?.fans[sport] ?? { casual: 0, hardcore: 0 };
}

/** The modeled sports' indexes: the player and the rivals ("other sports" is not a sport). */
function modeledIndexes(state: Pick<GameState, "sports">): number[] {
  return state.sports.flatMap((sport, i) => (sport.kind === "other" ? [] : [i]));
}

/** The modeled sport leading a country by Fandom Score, or -1 where none has fans. */
function leaderIndex(read: FanReader, country: number, modeled: number[], weight: number): number {
  let best = -1;
  let bestScore = 0;
  for (const i of modeled) {
    const fans = read(country, i);
    const score = fandomScore(fans.casual, fans.hardcore, weight);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

/** Each modeled sport's world Fandom Score, by sport index. */
function worldScores(
  read: FanReader,
  countries: number,
  modeled: number[],
  weight: number,
): Map<number, number> {
  const scores = new Map<number, number>();
  for (const i of modeled) {
    let casual = 0;
    let hardcore = 0;
    for (let c = 0; c < countries; c += 1) {
      const fans = read(c, i);
      casual += fans.casual;
      hardcore += fans.hardcore;
    }
    scores.set(i, fandomScore(casual, hardcore, weight));
  }
  return scores;
}

/**
 * The year's rival news, comparing `countries` (the fans as the year ends) with the last yearly
 * record. None in the first year, which has no record to compare with.
 */
export function rivalNewsLandmarks(
  state: Pick<GameState, "sports" | "yearly" | "landmarks" | "turn">,
  countries: readonly CountryState[],
  world: World,
  quarter: number,
  year: number,
): Landmark[] {
  const last = state.yearly.at(-1);
  if (!last) return [];
  const { casualWeight } = world.config.fandomScore;
  const { meaningfulHardcoreShare } = world.config.rivalAI;
  const modeled = modeledIndexes(state);
  const before = recordReader(last, state.sports.length);
  const now = countriesReader(countries);
  const found: Landmark[] = [];
  const sportId = (i: number) => state.sports[i]?.id ?? "";

  // A sport passing another worldwide, the passer's order kept by its new rank.
  const was = worldScores(before, countries.length, modeled, casualWeight);
  const is = worldScores(now, countries.length, modeled, casualWeight);
  const ranked = [...modeled].sort((a, b) => (is.get(b) ?? 0) - (is.get(a) ?? 0));
  for (const a of ranked) {
    for (const b of ranked) {
      if (a === b) continue;
      const passed = (was.get(a) ?? 0) < (was.get(b) ?? 0) && (is.get(a) ?? 0) > (is.get(b) ?? 0);
      if (passed)
        found.push(landmarks.sportPassed(state.turn, quarter, sportId(a), sportId(b), year));
    }
  }

  // Pairs that broke in before: a rival breaks into a country once.
  let told: Set<string> | null = null;
  const toldBefore = (key: string) => {
    told ??= new Set(
      state.landmarks.flatMap((l) =>
        l.kind === "rivalBreaksIn" ? [`${l.countryId}|${l.sportId}`] : [],
      ),
    );
    return told.has(key);
  };

  countries.forEach((country, c) => {
    const leader = leaderIndex(now, c, modeled, casualWeight);
    const previous = leaderIndex(before, c, modeled, casualWeight);
    if (leader >= 0 && leader !== previous && state.sports[leader]?.kind === "rival")
      found.push(
        landmarks.rivalLeads(
          state.turn,
          quarter,
          country.countryId,
          sportId(leader),
          previous >= 0 ? sportId(previous) : null,
        ),
      );
    const population = world.countries[c]?.population ?? 0;
    if (population <= 0) return;
    const line = meaningfulHardcoreShare * population;
    for (const i of modeled) {
      const sport = state.sports[i];
      if (sport?.kind !== "rival") continue;
      if (now(c, i).hardcore < line || before(c, i).hardcore >= line) continue;
      const start = startingRivalFanCounts(
        population,
        world.countries[c]?.startingRivalFans[sport.id],
      );
      if (start.hardcore >= line) continue;
      const key = `${country.countryId}|${sport.id}`;
      if (toldBefore(key)) continue;
      found.push(landmarks.rivalBreaksIn(state.turn, quarter, country.countryId, sport.id));
    }
  });
  return found;
}
