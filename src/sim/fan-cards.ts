import type { EventState } from "./events-state";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

/** Regulars' goodbyes (GDD v1.61), told from their landmarks: a story for an old friend, else a line in brief. */
export function offerFanCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  const { farewellYears } = world.config.fanVoices;
  for (const landmark of recent) {
    if (landmark.kind !== "regularLeft") continue;
    const { farewell, countryId, quarter } = landmark;
    const id = farewell.near && farewell.years >= farewellYears ? "fan-farewell" : "fan-goodbye";
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!country || !fans || !world.events.cards.some((card) => card.id === id)) continue;
    pending.push({
      id: nextId++,
      templateId: id,
      countryId,
      turn: state.turn,
      quarter,
      // Key order follows the save schema, so a loaded state re-serializes identically.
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
        farewell,
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}
