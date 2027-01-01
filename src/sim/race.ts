import type { RaceCard } from "../content";
import type { EventRecord, EventState, RaceFacts } from "./events-state";
import { rankTable, totalRounds } from "./flagship";
import { foundingClubOf } from "./identity";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// The season while it is played (GDD v1.54, build plan 2.46 step 3). Opening day is told a quarter
// into the season and the title race a quarter before its end, from the flagship's table and nothing
// else; there is no randomness. In the first `race.earlySeasons` seasons every race is a decision;
// later only a race that stands out is, each kind on a cooldown. Selling the chase is a bet: the
// season's final table settles it, read back from the journal when the season ends.

/** What the table says, or null with no matches to tell of (no league, a stoppage, the break). */
export function raceFacts(state: GameState, world: World): RaceFacts | null {
  const { flagship } = state;
  const table = rankTable(flagship.table);
  const [leader, second] = table;
  if (flagship.offseason || flagship.quartersPlayed >= flagship.seasonQuarters) return null;
  if (!leader || !second || leader.played === 0) return null;
  const { race, flagship: settings } = world.config;
  const rounds = totalRounds(table.length);
  const founding = foundingClubOf(flagship.clubs, state.anchorCountryId)?.id;
  const place = table.findIndex((row) => row.clubId === founding);
  const gap = leader.points - second.points;
  const left = Math.max(1, rounds - flagship.round) * settings.points.win;
  const last = flagship.quartersPlayed === flagship.seasonQuarters - 1;
  const kind = !last
    ? "opening"
    : gap >= race.runawayShare * left
      ? "runaway"
      : place >= 0 && place >= table.length - race.troublePlaces
        ? "trouble"
        : "close";
  return {
    kind,
    season: flagship.season,
    round: flagship.round,
    rounds,
    gap,
    clubId: kind === "trouble" ? (founding ?? leader.clubId) : leader.clubId,
    foundingId: place >= 0 ? (founding ?? null) : null,
    rows: table.flatMap((row, i) =>
      i < race.rows || i === place
        ? [
            {
              clubId: row.clubId,
              place: i + 1,
              won: row.won,
              drawn: row.drawn,
              lost: row.lost,
              points: row.points,
            },
          ]
        : [],
    ),
    bet: null,
  };
}

/** The card for the table as it stands, or null when it has nothing to say this season. */
function raceCard(
  state: GameState,
  world: World,
  facts: RaceFacts,
  offered: Readonly<Record<string, number>>,
): RaceCard | null {
  const { race, flagship } = world.config;
  const early = facts.season <= race.earlySeasons;
  if (facts.kind === "opening") return early ? "opening" : "openingLater";
  if (early) return facts.kind;
  if (facts.kind === "close" && facts.gap > race.closeWins * flagship.points.win) return null;
  const card = world.events.cards.find((c) => c.race === facts.kind);
  const last = card ? offered[card.id] : undefined;
  return last !== undefined && facts.season - last < race.cooldownSeasons ? null : facts.kind;
}

/** A bet on the chase made this season, from the journal. */
function betOn(events: EventState, world: World, season: number) {
  for (const event of events.history) {
    const race = event.facts.race;
    if (race?.season !== season || !event.resolution) continue;
    const effect = world.events.cards
      .find((c) => c.id === event.templateId)
      ?.choices.find((c) => c.id === event.resolution?.choiceId)
      ?.effects.find((e) => e.type === "chaseBet");
    if (effect?.type === "chaseBet") return { effect, race, countryId: event.countryId };
  }
  return null;
}

/** Offers the season's cards for this turn: a bet settled, opening day or the title race. */
export function offerRaceCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  const modifiers = [...events.modifiers];
  const seasonOffered = { ...events.seasonOffered };
  let nextId = events.nextId;
  const offer = (told: RaceCard, race: RaceFacts, countryId: string, quarter: number) => {
    const card = world.events.cards.find((c) => c.race === told);
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans || state.ppTier < card.minTier) return null;
    const event: EventRecord = {
      id: nextId++,
      templateId: card.id,
      countryId,
      turn: state.turn,
      quarter,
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
        championship: null,
        legacy: null,
        stoppage: null,
        race,
      },
      resolution: null,
    };
    pending.push(event);
    return event;
  };
  for (const landmark of recent) {
    if (landmark.kind !== "seasonChampion") continue;
    const bet = betOn(events, world, landmark.season);
    const top = state.flagship.seasons.find((s) => s.season === landmark.season)?.standings[0];
    if (!bet || !top) continue;
    const won = top.clubId !== bet.race.clubId;
    const race: RaceFacts = { ...bet.race, kind: "bet", rows: [], bet: { won, topId: top.clubId } };
    const told = offer("bet", race, bet.countryId, landmark.quarter);
    if (!told) continue;
    const { win, lose, quarters } = bet.effect;
    modifiers.push({
      eventId: told.id,
      countryId: bet.countryId,
      effect: { type: "conversion", target: "casual", factor: won ? win : lose, quarters },
      endQuarter: state.quarter + quarters,
    });
  }
  const facts = raceFacts(state, world);
  const card = facts && raceCard(state, world, facts, seasonOffered);
  if (facts && card) {
    const told = offer(card, facts, state.flagship.countryId, state.quarter);
    if (told) seasonOffered[told.templateId] = facts.season;
  }
  return { ...events, pending, modifiers, seasonOffered, nextId };
}
