import type { FounderMoveId } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import type { EventRecord, FounderOffer } from "./events-state";
import { activeClubs, rankTable } from "./flagship";
import { foundingClubOf } from "./identity";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { type FounderState, type GameState, PLAYER_INDEX, type World } from "./types";

// The founder's move (GDD v1.54, build plan 2.46 step 4). Early on the fund buys next to nothing, so
// what the founder has to spend is their own time: a turn with no other decision offers three ways to
// spend it, drawn from what is true in the campaign. They cost no money and each does something for a
// year or two; the ones in config `founder.returning` come back years later as a moment. It ends for
// good once the sport first reaches `founder.untilTier`. The draws have their own random stream.

/** Distinguishes the founder's random stream from every other. */
const FOUNDER_STREAM = 0x2c9b_53d7;

export function newFounder(seed: number): FounderState {
  return { rng: createRngState((seed ^ FOUNDER_STREAM) >>> 0), moves: [], over: false };
}

/** The growth forks already shown before this turn: seeing one again is no new decision. */
function shownBefore(state: GameState, event: EventRecord): boolean {
  const forkId = event.facts.growth?.forkId;
  return (
    forkId != null &&
    state.events.history.some((past) => past.facts.growth?.forkId === forkId && past.id < event.id)
  );
}

/**
 * Whether the turn asks something new (GDD v1.54): a card with something to choose besides its free
 * default that can be chosen now. `blocked` says whether a choice cannot be (`eventBlocker`).
 */
export function asksSomething(
  state: GameState,
  world: World,
  blocked: (eventId: number, choiceId: string) => boolean,
): boolean {
  return state.events.pending.some((event) => {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (card?.kind !== "decision" || shownBefore(state, event)) return false;
    return card.choices.some((c) => c.id !== card.defaultChoice && !blocked(event.id, c.id));
  });
}

/** Everything the founder could do now, each from a fact, in the content's order. */
export function founderOffers(state: GameState, world: World, rng: Rng): FounderOffer[] {
  const home = state.anchorCountryId;
  const index = world.countries.findIndex((c) => c.id === home);
  const market = world.countries[index];
  const here = state.countries[index];
  if (!market || !here?.league) return [];
  const base = { countryId: home, clubId: null, place: null, sportId: null };
  const offers: FounderOffer[] = [];
  const add = (id: FounderMoveId, facts: Partial<FounderOffer> = {}) =>
    offers.push({ id, ...base, ...facts });
  const pick = <T>(list: readonly T[]): T | undefined =>
    list[Math.floor(nextFloat(rng) * list.length)];

  const clubs = activeClubs(state.flagship).filter((club) => club.countryId === home);
  const founding = foundingClubOf(state.flagship.clubs, home);
  const visited = pick(clubs.filter((club) => club.id !== founding?.id));
  if (visited) add("visit-club", { clubId: visited.id, place: visited.place });
  const table = rankTable(state.flagship.table);
  const leader = clubs.find((club) => club.id === table[0]?.clubId) ?? founding;
  if (leader) add("school", { clubId: leader.id, place: leader.place });
  const place = table.findIndex((row) => row.clubId === founding?.id);
  if (founding && place >= table.length / 2) {
    add("newspaper", { clubId: founding.id, place: founding.place });
    add("founding-club", { clubId: founding.id, place: founding.place });
  }
  const worker = pick(clubs);
  if (worker && here.league.tier === "amateur") add("workplace", { place: worker.place });
  if (founding && here.league.venue.level <= 1) add("field", { place: founding.place });
  // A neighbor where next to nobody follows the sport yet, the biggest one.
  const { quietShare } = world.config.founder;
  const quiet = world.countries
    .filter((other, i) => {
      const near =
        market.neighbors.includes(other.id) ||
        other.neighbors.includes(home) ||
        market.seaLinks.includes(other.id) ||
        other.seaLinks.includes(home);
      const fans = state.countries[i]?.fans[PLAYER_INDEX];
      return near && (fans?.casual ?? 0) + (fans?.hardcore ?? 0) < quietShare * other.population;
    })
    .sort((a, b) => b.population - a.population)[0];
  if (quiet) add("letter", { countryId: quiet.id });
  const rival = here.fans
    .filter((fans, i) => i !== PLAYER_INDEX && state.rivals.some((r) => r.sportId === fans.sportId))
    .sort((a, b) => b.hardcore - a.hardcore)[0];
  if (rival && rival.hardcore > 0) add("rival-match", { sportId: rival.sportId });
  return offers;
}

/** The offer a founder's card makes under a choice, or null for resting and every other card. */
export function founderOffer(
  event: Pick<EventRecord, "facts">,
  choiceId: string | null,
): FounderOffer | null {
  return event.facts.founder?.offers.find((offer) => offer.id === choiceId) ?? null;
}

/** Puts a move on record, with the quarter it comes back in if it does. */
export function recordFounderMove(state: GameState, world: World, offer: FounderOffer): GameState {
  const { returning, returnYears } = world.config.founder;
  const rng = restoreRng(state.founder.rng);
  const back = returning.includes(offer.id);
  const years = returnYears.min + (returnYears.max - returnYears.min) * nextFloat(rng);
  return {
    ...state,
    founder: {
      ...state.founder,
      rng: saveRng(rng),
      moves: [
        ...state.founder.moves,
        {
          offer,
          quarter: state.quarter,
          returnQuarter: back ? state.quarter + Math.round(years * QUARTERS_PER_YEAR) : null,
        },
      ],
    },
  };
}

/**
 * At End Turn's end, after every other card: a move that comes back now, then the founder's own card
 * on a turn that asks nothing else. The offseason has the year's league business instead.
 */
export function offerFounder(
  state: GameState,
  world: World,
  blocked: (eventId: number, choiceId: string) => boolean,
): GameState {
  if (state.outcome) return state;
  const { untilTier, offers: places, restQuarters } = world.config.founder;
  let next = state;
  const push = (trigger: "founder" | "founderReturn", offers: FounderOffer[], years: number) => {
    const card = world.events.cards.find((c) => c.trigger === trigger);
    const countryId = trigger === "founder" ? state.anchorCountryId : (offers[0]?.countryId ?? "");
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans) return;
    const { events } = next;
    const event: EventRecord = {
      id: events.nextId,
      templateId: card.id,
      countryId,
      turn: state.turn,
      quarter: state.quarter,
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
        founder: { offers, years },
      },
      resolution: null,
    };
    next = {
      ...next,
      events: { ...events, pending: [...events.pending, event], nextId: events.nextId + 1 },
    };
  };

  const due = state.founder.moves.find(
    (move) => move.returnQuarter !== null && move.returnQuarter <= state.quarter,
  );
  if (due) {
    push("founderReturn", [due.offer], Math.round((state.quarter - due.quarter) / 4));
    const moves = state.founder.moves.map((move) =>
      move === due ? { ...move, returnQuarter: null } : move,
    );
    next = { ...next, founder: { ...next.founder, moves } };
  }

  if (state.founder.over) return next;
  if (state.ppTier >= untilTier) return { ...next, founder: { ...next.founder, over: true } };
  if (state.flagship.offseason || asksSomething(state, world, blocked)) return next;
  const rng = restoreRng(next.founder.rng);
  const lately = (offer: FounderOffer) =>
    state.founder.moves.some(
      (move) => move.offer.id === offer.id && state.quarter - move.quarter < restQuarters,
    );
  const drawn = founderOffers(state, world, rng)
    .map((offer) => ({ offer, order: nextFloat(rng) + (lately(offer) ? 1 : 0) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, places)
    .map(({ offer }) => offer);
  next = { ...next, founder: { ...next.founder, rng: saveRng(rng) } };
  if (drawn.length >= 2) push("founder", drawn, 0);
  return next;
}
