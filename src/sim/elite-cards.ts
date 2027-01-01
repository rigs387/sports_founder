import type { EventState } from "./events-state";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// Elite places as news (GDD v1.56): told once a year from the settlement's landmarks, no moment
// slot. A notice abroad is small news; the flagship's is big. A place lost is a front page when it is
// the flagship's or a big market's (`momentWeight`).

const CARDS = {
  eliteWon: "elite-won",
  eliteNotice: "elite-notice",
  eliteLost: "elite-lost",
} as const;

/** Offers the moments the recent landmarks call for, oldest fact first. */
export function offerEliteCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    if (
      landmark.kind !== "eliteWon" &&
      landmark.kind !== "eliteNotice" &&
      landmark.kind !== "eliteLost"
    )
      continue;
    const seat = landmark.countryId === state.flagship.countryId;
    const id =
      landmark.kind === "eliteNotice" && !seat ? "elite-notice-abroad" : CARDS[landmark.kind];
    const card = world.events.cards.find((c) => c.trigger === "elite" && c.id === id);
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
        elite: {
          rank: landmark.rank,
          seat,
          player: landmark.kind === "eliteLost" ? landmark.player : null,
        },
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}
