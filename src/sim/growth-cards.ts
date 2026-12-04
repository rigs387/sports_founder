import type { EventRecord, EventState } from "./events-state";
import { forkOf, GROWTH_TRACKS } from "./growth";
import { takeSide } from "./tracks";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// The growth-fork card (GDD v1.44): a track whose investment reached a fork waits for a side. The
// card is offered at End Turn's end while the track waits and no card for that fork is pending,
// so declining (later, the free default) brings it back next turn. It takes no slot.

export function offerForkCards(state: GameState, world: World, events: EventState): EventState {
  const card = world.events.cards.find((c) => c.trigger === "growthFork");
  if (!card) return events;
  const anchor = state.countries.find((c) => c.countryId === state.anchorCountryId);
  const fans = anchor?.fans[PLAYER_INDEX];
  if (!anchor || !fans) return events;
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const track of GROWTH_TRACKS) {
    const forkId = state.growth[track].waiting;
    if (forkId === null) continue;
    if (pending.some((e) => e.templateId === card.id && e.facts.growth?.forkId === forkId))
      continue;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: anchor.countryId,
      turn: state.turn,
      quarter: state.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: anchor.league?.tier ?? null,
        health: anchor.league?.health ?? null,
        rivalId: null,
        season: null,
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        // Key order follows the save schema, so a save re-serializes byte-identically.
        growth: { forkId, nodeId: null },
        legacy: null,
        stoppage: null,
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}

/**
 * Level-opened toasts (GDD v1.44): a minor moment, no slot, for each level investment opened since
 * the last turn. A fork side is the player's own answer on its card, so it is not told again.
 */
export function offerLevelCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const card = world.events.cards.find((c) => c.trigger === "growthLevel");
  const anchor = state.countries.find((c) => c.countryId === state.anchorCountryId);
  const fans = anchor?.fans[PLAYER_INDEX];
  if (!card || !anchor || !fans) return events;
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    if (landmark.kind !== "levelOpened" || forkOf(world, landmark.nodeId)) continue;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: anchor.countryId,
      turn: state.turn,
      quarter: landmark.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: anchor.league?.tier ?? null,
        health: anchor.league?.health ?? null,
        rivalId: null,
        season: null,
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        growth: { forkId: null, nodeId: landmark.nodeId },
        legacy: null,
        stoppage: null,
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}

/** The fork side a growth-fork card's answer names (0 or 1), or null for another card. */
export function forkSide(
  world: World,
  event: Pick<EventRecord, "facts">,
  side: 0 | 1,
): string | null {
  const forkId = event.facts.growth?.forkId;
  return world.growthTree.forks.find((fork) => fork.id === forkId)?.nodes[side] ?? null;
}

/** The growthSide effect: takes the side, if its track still waits on that fork. */
export function takeForkSide(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts">,
  side: 0 | 1,
): GameState {
  const nodeId = forkSide(world, event, side);
  return nodeId === null ? state : takeSide(state, world, nodeId);
}
