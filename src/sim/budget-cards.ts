import type { EventState } from "./events-state";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// The fund's budget as news (GDD v1.53): a young league going without support, told in its own
// country, and a World Championship called off, told at the seat. Both follow a landmark and take
// no moment slot.

const TOLD = ["supportCut", "championshipCalledOff"] as const;

/** Offers the moments the recent landmarks call for, oldest fact first. */
export function offerBudgetCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    const trigger = TOLD.find((kind) => kind === landmark.kind);
    if (!trigger || !("countryId" in landmark)) continue;
    const card = world.events.cards.find((c) => c.trigger === trigger);
    const country = state.countries.find((c) => c.countryId === landmark.countryId);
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
        championship: null,
        legacy: null,
        stoppage: null,
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}
