import type { EventEffect } from "../../../content";
import type { EventRecord, EventSnapshot, RecapMark, TurnSnapshot } from "../../../sim";

// The turn's news (GDD v1.51 topic 3), as pure functions of the snapshot: which stories the page tells
// and in what order, what they paid, and the story behind a mark on the map.

/**
 * The page's stories: the turn's big and headline moments, the weightiest first (GDD v1.26), then in
 * the order they happened. The first one leads.
 */
export function bigMoments(events: readonly EventSnapshot[]): EventSnapshot[] {
  const rank = (event: EventSnapshot) => (event.weight === "headline" ? 0 : 1);
  return events
    .filter((event) => event.kind === "moment" && event.weight !== "minor")
    .sort((a, b) => rank(a) - rank(b) || a.quarter - b.quarter || a.id - b.id);
}

type Told = Pick<TurnSnapshot, "events" | "eventHistory">;

/** A story by its id, waiting or on record; null once the record has let it go. */
export const storyOf = (snapshot: Told, id: number | null): EventRecord | null =>
  id === null
    ? null
    : (snapshot.eventHistory.find((event) => event.id === id) ??
      snapshot.events.find((event) => event.id === id) ??
      null);

/** Whether a mark opens a story: it has a gold edge then. */
export const hasStory = (snapshot: Told, mark: Pick<RecapMark, "eventId">) =>
  storyOf(snapshot, mark.eventId) !== null;

/** The effects the rewards line adds up; the rest are said under their own story. */
const ADDED_UP: readonly EventEffect["type"][] = ["pp", "leagueCash", "traditionWeight"];
export const ownEffects = (event: EventSnapshot) =>
  event.effects.filter((effect) => !ADDED_UP.includes(effect.type));

export interface Rewards {
  pp: number;
  /** Cash into the flagship league's reserve, and into the other leagues'. */
  seatCash: number;
  leagueCash: number;
  /** How many traditions grew stronger. */
  traditions: number;
}

/** What waiting stories will pay and recorded ones have paid, added up. */
export function rewardsOf(
  waiting: readonly Pick<EventSnapshot, "effects">[],
  banked: readonly Pick<EventRecord, "id" | "facts" | "resolution">[],
  seatId: string,
): Rewards {
  const total: Rewards = { pp: 0, seatCash: 0, leagueCash: 0, traditions: 0 };
  const grown = new Set<string>();
  for (const effect of waiting.flatMap((event) => event.effects)) {
    if (effect.type === "pp") total.pp += effect.amount;
    if (effect.type === "leagueCash")
      total[effect.countryId === seatId ? "seatCash" : "leagueCash"] += effect.amount;
    if (effect.type === "traditionWeight") grown.add(`${effect.traditionId}`);
  }
  for (const { id, facts, resolution } of banked) {
    total.pp += resolution?.ppGained ?? 0;
    const reward = resolution?.reward;
    if (reward?.kind === "tradition") grown.add(`${facts.tradition?.traditionId ?? `card ${id}`}`);
    else if (reward) total[reward.kind] += reward.amount;
  }
  total.traditions = grown.size;
  return total;
}
