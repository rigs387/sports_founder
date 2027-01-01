import type { EventRecord, TurnSnapshot } from "../../../sim";

// The lead story's picture (GDD v1.55), chosen from the story's own facts: two sides and a score, one
// club's crest, one big number, a title history, a stamp, or the map close up when nothing else fits.

/** A side of a score: a flagship club, or a country's team. */
export type Side = { clubId: number } | { countryId: string };

export type Art =
  | { kind: "score"; sides: [Side, Side]; score: [number, number] | null }
  | { kind: "crest"; clubId: number }
  | {
      kind: "number";
      value: number;
      rank: boolean;
      of: { playerId: number } | { fans: true } | { crowd: true } | { rank: true };
    }
  | { kind: "history"; clubId: number; seasons: { season: number; won: boolean }[] }
  | { kind: "stamp"; words: "lost" | "brink" | "goal" | "calledOff" }
  | { kind: "map"; countryId: string; fromId: string | null; toId: string | null };

const STAMPS: Readonly<Record<string, Extract<Art, { kind: "stamp" }>["words"]>> = {
  "season-lost": "lost",
  "flagship-brink": "brink",
  "legacy-goal": "goal",
  "championship-called-off": "calledOff",
};

/** A title history is worth a picture from this many titles in a row. */
const HISTORY_STREAK = 3;
/** The most seasons a history shows: more would be too thin to read. */
const HISTORY_SEASONS = 40;

function seasonArt(
  season: NonNullable<EventRecord["facts"]["season"]>,
  snapshot: TurnSnapshot,
): Art {
  const { championId, runnerUpId, streak } = season;
  const { frontPage, recentSeasons, titleHistory } = snapshot.flagship;
  if (streak >= HISTORY_STREAK)
    return {
      kind: "history",
      clubId: championId,
      seasons: titleHistory
        .filter((entry) => entry.season <= season.season)
        .slice(-HISTORY_SEASONS)
        .map((entry) => ({ season: entry.season, won: entry.championId === championId })),
    };
  const sides: [Side, Side] = [{ clubId: championId }, { clubId: runnerUpId }];
  if (season.format === "european")
    return {
      kind: "score",
      sides,
      score: frontPage?.season === season.season ? frontPage.points : null,
    };
  const final = recentSeasons.find((entry) => entry.season === season.season)?.playoffs.at(-1);
  const score: [number, number] | null = final
    ? final.homeId === championId
      ? [final.homeScore, final.awayScore]
      : [final.awayScore, final.homeScore]
    : null;
  return { kind: "score", sides, score };
}

export function artOf(event: EventRecord, snapshot: TurnSnapshot): Art {
  const { facts, countryId, templateId } = event;
  const stamp = STAMPS[templateId];
  if (stamp) return { kind: "stamp", words: stamp };
  if (facts.season) return seasonArt(facts.season, snapshot);
  const cup = facts.championship;
  if (cup?.champion && cup.opponentId) {
    const final = snapshot.worldChampionship.tournaments
      .find((tournament) => tournament.season === cup.season)
      ?.rounds.at(-1)?.[0];
    return {
      kind: "score",
      sides: [{ countryId }, { countryId: cup.opponentId }],
      score: final
        ? final.a === countryId
          ? final.score
          : [final.score[1], final.score[0]]
        : null,
    };
  }
  const final = facts.rivalChampion?.final;
  if (facts.rivalChampion && final)
    return {
      kind: "score",
      sides: [{ countryId: facts.rivalChampion.countryId }, { countryId: final.runnerUpId }],
      score: final.score,
    };
  if (facts.star && facts.star.scores > 0)
    return {
      kind: "number",
      value: facts.star.scores,
      rank: false,
      of: { playerId: facts.star.playerId },
    };
  const inductee = snapshot.hallOfFame.inductees.find((i) =>
    facts.hall?.inducteeIds.includes(i.id),
  );
  if (inductee?.playerId)
    return {
      kind: "number",
      value: inductee.facts.scores,
      rank: false,
      of: { playerId: inductee.playerId },
    };
  if (facts.venue?.crowd)
    return {
      kind: "number",
      value: facts.venue.matchCrowd ?? facts.venue.crowd,
      rank: false,
      of: { crowd: true },
    };
  if (
    templateId === "sport-first" ||
    templateId === "sport-won" ||
    templateId === "sport-dethroned" ||
    templateId === "sport-dethroned-again"
  )
    return {
      kind: "number",
      value: templateId.startsWith("sport-dethroned") ? 2 : 1,
      rank: true,
      of: { rank: true },
    };
  const [clubId, otherId] =
    snapshot.culture.traditions.find(({ id }) => id === facts.tradition?.traditionId)?.clubIds ??
    [];
  if (clubId !== undefined && otherId !== undefined)
    return { kind: "score", sides: [{ clubId }, { clubId: otherId }], score: null };
  if (clubId !== undefined) return { kind: "crest", clubId };
  const news = facts.rivalNews;
  return {
    kind: "map",
    countryId,
    fromId: news?.otherId ?? null,
    toId: news?.sportId ?? facts.rivalId,
  };
}

interface Shape {
  market: string | null;
  bounds: readonly [number, number, number, number];
}
/** The smallest close-up, in map units: an island still shows the sea and neighbors around it. */
const SMALLEST = 34;
const ROOM = 1.7;

/** The view box of a country's close-up: its largest piece with room around it. */
export function closeUp(
  shapes: readonly Shape[],
  countryId: string,
  center: readonly [number, number] | undefined,
): readonly [number, number, number, number] | null {
  const area = ({ bounds: [x0, y0, x1, y1] }: Shape) => (x1 - x0) * (y1 - y0);
  const main = shapes
    .filter(({ market }) => market === countryId)
    .sort((a, b) => area(b) - area(a))[0];
  // A market too small to be drawn is a dot in the middle of its surroundings.
  if (!main)
    return center ? [center[0] - SMALLEST / 2, center[1] - SMALLEST / 2, SMALLEST, SMALLEST] : null;
  const [x0, y0, x1, y1] = main.bounds;
  const width = Math.max(SMALLEST, (x1 - x0) * ROOM, (y1 - y0) * ROOM);
  return [(x0 + x1 - width) / 2, (y0 + y1 - width) / 2, width, width];
}
