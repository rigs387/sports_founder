import type { EventState, SwingFacts } from "./events-state";
import { chanceCountry } from "./swings";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// A rival sport's boom or slump as news (GDD v1.57), told from its landmarks, no slot: a page when it
// starts, a line in brief at its height and a page when it is over, with what came of it. At a slump's
// height comes the one decision: going after it in one of the player's countries.

/** Offers the cards the recent landmarks call for, oldest fact first. */
export function offerSwingCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  const offer = (id: string, countryId: string, quarter: number, swing: SwingFacts) => {
    const card = world.events.cards.find((c) => c.trigger === "swing" && c.id === id);
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans || state.ppTier < card.minTier) return;
    pending.push({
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
        rivalId: swing.sportId,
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
        swing,
      },
      resolution: null,
    });
  };
  for (const landmark of recent) {
    if (landmark.kind !== "swing") continue;
    const { facts, countryId, quarter } = landmark;
    const start = facts.boom ? "swing-boom" : "swing-slump";
    const id = { start, height: "swing-height", over: "swing-over" }[facts.chapter];
    offer(id, countryId, quarter, facts);
    if (facts.chapter !== "height" || facts.boom) continue;
    const target = chanceCountry(state, world, facts.sportId);
    if (target) offer("swing-chance", target, quarter, facts);
  }
  return { ...events, pending, nextId };
}
