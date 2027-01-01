import type { ChampionshipCard } from "../content";
import {
  outInGroups,
  type PlayTo,
  playChampionship,
  roundsWon,
  underdogs,
} from "./championship-play";
import type { ChampionshipFacts, EventState } from "./events-state";
import { seatStars } from "./flagship";
import {
  type ChampionshipTournament,
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type Player,
  type World,
} from "./types";

// The World Championship as news (GDD v1.37), told from the tournament on record. The champion
// is a headline from the champion's country; the seat country's run and an underdog's deep run
// are stories of their own when they are not the champion's. None takes a moment slot.

/** Who knocked a team out, or for the champion, whom it beat in the final. */
function opponentOf(tournament: ChampionshipTournament, countryId: string): string | null {
  if (outInGroups(tournament, countryId)) return null;
  const played = tournament.rounds.flatMap((round) =>
    round.filter((match) => match.a === countryId || match.b === countryId),
  );
  const last = played.at(-1);
  if (!last) return null;
  return last.a === countryId ? last.b : last.a;
}

function factsFor(
  tournament: ChampionshipTournament,
  countryId: string,
  number: number,
): ChampionshipFacts {
  return {
    season: tournament.season,
    year: tournament.year,
    number,
    hostId: tournament.hostId,
    roundsWon: roundsWon(tournament, countryId),
    rounds: tournament.rounds.length,
    opponentId: opponentOf(tournament, countryId),
    champion: tournament.championId === countryId,
    inGroups: outInGroups(tournament, countryId),
  };
}

/** Plays the tournament on, and once its final is played tells its stories at once (GDD v1.58). */
export function playAndTell(
  state: GameState,
  world: World,
  to: PlayTo,
  pick: number | null = null,
): GameState {
  const next = playChampionship(state, world, to, pick);
  const recent = next.landmarks.slice(state.landmarks.length);
  return recent.length > 0
    ? { ...next, events: offerChampionshipCards(next, world, recent, next.events) }
    : next;
}

/** Offers the cards each tournament the recent landmarks record calls for. */
function offerChampionshipCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  const tournaments = state.worldChampionship.tournaments;
  for (const landmark of recent) {
    if (landmark.kind !== "championshipPlayed") continue;
    const index = tournaments.findIndex((entry) => entry.season === landmark.season);
    const tournament = tournaments[index];
    if (!tournament) continue;
    const inField = (id: string) => tournament.teams.some((team) => team.countryId === id);
    const seat = state.flagship.countryId;
    // The deepest underdog run that is neither the champion's nor the seat's own story.
    const surprise = underdogs(tournament, world)
      .filter((id) => id !== tournament.championId && id !== seat)
      .sort((a, b) => roundsWon(tournament, b) - roundsWon(tournament, a))[0];
    // A flagship star in the champions' squad is news at home (GDD v1.59): the best scorer of them.
    const squad = new Set(
      tournament.teams
        .find((team) => team.countryId === tournament.championId)
        ?.players.map((member) => member.playerId),
    );
    const scored = (player: Player) => player.career.reduce((sum, line) => sum + line.scores, 0);
    const hero = seatStars(state.flagship)
      .filter((star) => squad.has(star.id))
      .sort((a, b) => scored(b) - scored(a) || a.id - b.id)[0];
    const told: [ChampionshipCard, string | undefined][] = [
      ["champion", tournament.championId],
      ["star", hero ? tournament.championId : undefined],
      ["seatRun", inField(seat) && seat !== tournament.championId ? seat : undefined],
      ["underdog", surprise],
    ];
    for (const [kind, countryId] of told) {
      const card = world.events.cards.find((c) => c.championship === kind);
      const country = state.countries.find((c) => c.countryId === countryId);
      const fans = country?.fans[PLAYER_INDEX];
      if (!card || !country || !fans || state.ppTier < card.minTier) continue;
      pending.push({
        id: nextId++,
        templateId: card.id,
        countryId: country.countryId,
        turn: state.turn,
        quarter: landmark.quarter,
        facts: {
          casual: fans.casual,
          hardcore: fans.hardcore,
          leagueTier: country.league?.tier ?? null,
          health: country.league?.health ?? null,
          rivalId: null,
          season: null,
          star: null,
          tradition: null,
          deal: null,
          venue: null,
          hall: null,
          countermove: null,
          championship: {
            ...factsFor(tournament, country.countryId, index + 1),
            ...(kind === "star" && hero && { starId: hero.id }),
          },
          legacy: null,
          stoppage: null,
        },
        resolution: null,
      });
    }
  }
  return { ...events, pending, nextId };
}
