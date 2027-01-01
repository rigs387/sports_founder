import type { MilestoneCard } from "../content";
import { turnsFor } from "./calendar";
import type { EventState } from "./events-state";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// The campaign's turning points as front pages (GDD v1.55): the sport's first time at #1, #1 lost,
// the win, and a flagship league close to collapse. Told from the turn's landmarks and the seat
// league's health, no moment slot and no effects. `scope` and the cooldown keep each of them rare.

interface Milestone {
  card: MilestoneCard;
  countryId: string;
  quarter: number;
  rivalId: string | null;
}

function milestones(state: GameState, recent: readonly Landmark[]): Milestone[] {
  const { anchorCountryId: home, quarter } = state;
  const found = recent.flatMap((l): Milestone[] => {
    const at = { countryId: home, quarter: l.quarter };
    if (l.kind === "won") return [{ ...at, card: "sport-won", rivalId: null }];
    if (l.kind === "rankOneTaken") return [{ ...at, card: "sport-first", rivalId: null }];
    if (l.kind === "rankOneLost") return [{ ...at, card: "sport-dethroned", rivalId: l.sportId }];
    return [];
  });
  const seatId = state.flagship.countryId;
  const seat = state.countries.find((c) => c.countryId === seatId);
  if (seat?.league?.health === "near-collapse")
    found.push({ card: "flagship-brink", countryId: seatId, quarter, rivalId: null });
  return found;
}

export function offerMilestoneCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  const offered = { ...events.offered };
  let nextId = events.nextId;
  for (const told of milestones(state, recent)) {
    const card = world.events.cards.find((c) => c.trigger === "milestone" && c.id === told.card);
    if (!card) continue;
    const last = offered[card.id];
    if (
      last !== undefined &&
      (card.cooldownQuarters === null ||
        state.turn - last < turnsFor(card.cooldownQuarters, state.ppTier, world.config))
    )
      continue;
    const country = state.countries.find((c) => c.countryId === told.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!country || !fans) continue;
    offered[card.id] = state.turn;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: country.countryId,
      turn: state.turn,
      quarter: told.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: told.rivalId,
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
  return { ...events, pending, offered, nextId };
}
