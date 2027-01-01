import type { EventTemplate } from "../content";
import { hasStory } from "./culture";
import type { EventRecord, EventState, TraditionFacts } from "./events-state";
import { allTraditionStories } from "./tradition-stories";
import {
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type TraditionStory,
  type World,
} from "./types";

// Traditions as cards (GDD v1.22). Since GDD v1.60 only the trophy, the food and the four traditions with
// a story have cards: born, back again or lost, a chant's first follower abroad (a toast), the
// questions their stories ask and what came of them. Facts and a country's own name for the sport are
// news to nobody; a lifted curse is told by the redemption it becomes. A birth pays PP by its type
// (config culture.birthPP); the rest pay nothing. None takes a slot: there are few, and they are asked once.

type Told = { card: string; facts: TraditionFacts };

const storyFacts = (story: TraditionStory): TraditionFacts["story"] => ({
  storyId: story.id,
  ask: story.ask,
  outcome: story.outcome,
  clubId: story.clubId,
  place: story.place,
  cash: story.cash,
  moved: story.moved,
});

/** The card a tradition's landmark is told with, and what it says, or null for none. */
function traditionFact(state: GameState, landmark: Landmark): Told | null {
  switch (landmark.kind) {
    case "chantSpread":
      return { card: "chant-spread", facts: { traditionId: landmark.traditionId, type: "chant" } };
    case "traditionStory": {
      const story = allTraditionStories(state).find((s) => s.id === landmark.storyId);
      const tradition = state.culture.traditions.find((t) => t.id === story?.traditionId);
      if (!story || !tradition) return null;
      const told = storyFacts({ ...story, outcome: landmark.outcome });
      return {
        card: landmark.outcome === null ? `tradition-${story.ask}` : "tradition-story",
        facts: { traditionId: tradition.id, type: tradition.type, ...(told && { story: told }) },
      };
    }
    case "traditionReturned":
    case "traditionBorn":
    case "traditionLost": {
      const { type, traditionId } = landmark;
      const facts = { traditionId, type };
      const shown = hasStory(type) || type === "trophy" || type === "matchdayFood";
      if (landmark.kind === "traditionReturned") return { card: "tradition-returned", facts };
      if (landmark.kind === "traditionBorn") {
        if (type === "curse") return { card: "curse-born", facts };
        return shown || type === "redemption" ? { card: "tradition-born", facts } : null;
      }
      // A lifted curse and a song sold are told by what they became.
      const told = landmark.reason === "lifted" || landmark.reason === "sold";
      return shown && !told ? { card: "tradition-lost", facts } : null;
    }
    default:
      return null;
  }
}

function record(
  state: GameState,
  card: EventTemplate,
  facts: TraditionFacts,
  countryId: string,
  quarter: number,
  id: number,
): EventRecord | null {
  const country = state.countries.find((c) => c.countryId === countryId);
  const fans = country?.fans[PLAYER_INDEX];
  if (!country || !fans) return null;
  return {
    id,
    templateId: card.id,
    countryId: country.countryId,
    turn: state.turn,
    // When it happened (GDD v1.24).
    quarter,
    facts: {
      casual: fans.casual,
      hardcore: fans.hardcore,
      leagueTier: country.league?.tier ?? null,
      health: country.league?.health ?? null,
      rivalId: null,
      season: null,
      star: null,
      tradition: facts,
      deal: null,
      venue: null,
      hall: null,
      countermove: null,
      championship: null,
      legacy: null,
      stoppage: null,
    },
    resolution: null,
  };
}

/** Offers the tradition cards the recent landmarks call for, oldest fact first. */
export function offerTraditionCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    const told = traditionFact(state, landmark);
    const card = told && world.events.cards.find((c) => c.id === told.card);
    if (!told || !card || state.ppTier < card.minTier || !("countryId" in landmark)) continue;
    const { countryId, quarter } = landmark;
    if (countryId === null) continue;
    const event = record(state, card, told.facts, countryId, quarter, nextId);
    if (!event) continue;
    nextId += 1;
    pending.push(event);
  }
  return { ...events, pending, nextId };
}

/** Offers a question at once, in the middle of the player's own business (GDD v1.60). */
export function offerTraditionQuestion(
  state: GameState,
  world: World,
  story: TraditionStory,
): GameState {
  const card = world.events.cards.find((c) => c.id === `tradition-${story.ask}`);
  const tradition = state.culture.traditions.find((t) => t.id === story.traditionId);
  const told = storyFacts(story);
  if (!card || !tradition || !told) return state;
  const facts = { traditionId: tradition.id, type: tradition.type, story: told };
  const { countryId } = tradition;
  const event = record(state, card, facts, countryId, state.quarter, state.events.nextId);
  if (!event) return state;
  return {
    ...state,
    events: {
      ...state.events,
      pending: [...state.events.pending, event],
      nextId: event.id + 1,
    },
  };
}

/** The seasons a redemption's curse lasted: its first season to the title's (GDD v1.36). */
export function seasonsCursed(seasons: readonly number[]): number {
  return Math.max(0, (seasons.at(-1) ?? 0) - (seasons[0] ?? 0));
}

/** A birth moment's PP by the tradition's type; a lifted curse pays by how long it lasted. */
export function birthPP(
  state: Pick<GameState, "culture">,
  world: World,
  event: Pick<EventRecord, "facts">,
): number {
  const told = event.facts.tradition;
  if (!told) return 0;
  const { birthPP: base, curse } = world.config.culture;
  if (told.type !== "redemption") return base[told.type];
  const tradition = state.culture.traditions.find((t) => t.id === told.traditionId);
  const lasted = tradition ? seasonsCursed(tradition.seasons) : 0;
  return Math.min(curse.redemptionMaxPP, base.redemption + curse.redemptionPerSeason * lasted);
}
