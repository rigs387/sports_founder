import type { FanTopic } from "../content";
import { activeClubs } from "./flagship";
import type { FanNews, FanRegular, GameState, Landmark } from "./types";
import { PLAYER_INDEX } from "./types";

// What a regular talks about (GDD v1.61, build plan 2.53): the turn's recorded facts as someone in
// one town hears them. Their own city comes first, then their country, then what the whole sport
// hears about. What happened in their city or country they remember. No rule reads any of it.

/** How near news is: 3 their city, 2 their country, 1 heard everywhere. */
export type Nearness = 1 | 2 | 3;

const NEARNESS: Record<FanTopic, Nearness> = {
  "club-champion": 3,
  "star-came": 3,
  "star-went": 3,
  "star-retired": 3,
  "club-came": 3,
  "club-went": 3,
  "league-new": 2,
  "league-up": 2,
  "league-gone": 2,
  "rival-first": 2,
  "rival-league-down": 2,
  "elite-won": 2,
  "elite-lost": 2,
  "player-joined": 2,
  hosts: 2,
  "world-champions": 2,
  "prices-up": 2,
  "season-lost": 2,
  champion: 1,
  "rule-changed": 1,
  "world-title": 1,
  "number-one": 1,
  "number-one-lost": 1,
  "seat-moved": 1,
};

export const nearness = (news: Pick<FanNews, "topic">): Nearness => NEARNESS[news.topic];

/** A fact as news: where it is heard in a city, in a country, or everywhere. */
interface Heard {
  news: FanNews;
  /** The country, and the city in it, it is near news for; null for everyone. */
  countryId: string | null;
  place: string | null;
}

/** The turn's facts as news, oldest first. */
export function fanNews(state: GameState, recent: readonly Landmark[]): Heard[] {
  const seat = state.flagship.countryId;
  const playerId = state.sports[PLAYER_INDEX]?.id;
  const placeOf = (clubId: number) =>
    activeClubs(state.flagship).find((club) => club.id === clubId)?.place ?? null;
  const nameOf = (id: number) => state.flagship.players.find((p) => p.id === id)?.name ?? null;
  return recent
    .flatMap((l): Heard[] => {
      const tell = (
        topic: FanTopic,
        countryId: string | null,
        about: Partial<FanNews> = {},
        place: string | null = null,
      ): Heard => ({
        // Key order follows the save schema, so a loaded state re-serializes identically.
        news: {
          topic,
          quarter: l.quarter,
          clubId: about.clubId ?? null,
          name: about.name ?? null,
          sportId: about.sportId ?? null,
          countryId: about.countryId ?? null,
        },
        countryId,
        place,
      });
      switch (l.kind) {
        case "seasonChampion":
          return [
            tell("champion", null, { clubId: l.clubId }),
            tell("club-champion", l.countryId, { clubId: l.clubId }, placeOf(l.clubId)),
          ];
        case "starRetired": {
          const about = { clubId: l.clubId, name: nameOf(l.playerId) };
          return [tell("star-retired", l.countryId, about, placeOf(l.clubId))];
        }
        case "starMoved": {
          const name = nameOf(l.playerId);
          return [
            tell("star-went", l.countryId, { clubId: l.from, name }, placeOf(l.from)),
            tell("star-came", l.countryId, { clubId: l.to, name }, placeOf(l.to)),
          ];
        }
        case "clubMoved":
          return [
            tell("club-went", l.countryId, { clubId: l.clubId }, l.from),
            tell("club-came", l.countryId, { clubId: l.clubId }, l.to),
          ];
        case "leagueFormed":
          return [tell("league-new", l.countryId)];
        case "leaguePromoted":
          return [tell("league-up", l.countryId)];
        case "leagueFolded":
          return [tell("league-gone", l.countryId)];
        case "rivalLeads":
          return l.sportId === playerId
            ? []
            : [tell("rival-first", l.countryId, { sportId: l.sportId })];
        case "rivalLeagueCollapsed":
          return [tell("rival-league-down", l.countryId, { sportId: l.sportId })];
        case "eliteWon":
          return [tell("elite-won", l.countryId)];
        case "eliteLost":
          return [tell("elite-lost", l.countryId)];
        case "talentJoined":
          return [
            tell("player-joined", l.countryId, { clubId: l.clubId, name: nameOf(l.playerId) }),
          ];
        case "championshipHost":
          return [tell("hosts", l.countryId)];
        case "championshipPlayed":
          return [
            tell("world-title", null, { countryId: l.countryId }),
            tell("world-champions", l.countryId),
          ];
        case "ticketsSet":
          return l.demoted > 0 ? [tell("prices-up", l.countryId)] : [];
        case "seasonLost":
          return [tell("season-lost", l.countryId)];
        case "ruleAmended":
          return [tell("rule-changed", null)];
        case "rankOneTaken":
          return [tell("number-one", null)];
        case "rankOneLost":
          return [tell("number-one-lost", null, { sportId: l.sportId })];
        case "seatMoved":
          return l.countryId === l.from
            ? []
            : [tell("seat-moved", null, { countryId: l.countryId })];
        default:
          return [];
      }
      // A flagship fact is near only at the seat.
    })
    .filter((heard) => NEARNESS[heard.news.topic] < 3 || heard.countryId === seat);
}

/**
 * The news that reaches a regular this turn, the nearest first and the latest of those; null for
 * none. What the whole sport hears about, only some of them mention (`hears`).
 */
export function reaches(
  heard: readonly Heard[],
  regular: Pick<FanRegular, "countryId" | "place">,
  hears: boolean,
): FanNews | null {
  let best: FanNews | null = null;
  for (const { news, countryId, place } of heard) {
    if (countryId === null ? !hears : countryId !== regular.countryId) continue;
    if (NEARNESS[news.topic] === 3 && place !== regular.place) continue;
    if (best === null || nearness(news) >= nearness(best)) best = news;
  }
  return best;
}

/**
 * Memories with one more: at most `most`. The first is kept (how it began), then the nearest and
 * the latest.
 */
export function remember(
  memories: readonly FanNews[],
  news: FanNews,
  most: number,
): readonly FanNews[] {
  const next = [...memories, news];
  if (next.length <= most) return next;
  const later = next.slice(1, -1);
  const least = Math.min(...later.map(nearness));
  const drop = later.findIndex((memory) => nearness(memory) === least) + 1;
  return next.filter((_, i) => i !== drop);
}
