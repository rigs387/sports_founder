import type { EventEffect } from "../../../content";
import type { EventRecord, EventSnapshot, RecapMark, TurnSnapshot } from "../../../sim";

// The turn's news (GDD v1.51 topic 3), as pure functions of the snapshot: which stories the page tells
// and in what order, what they paid, and the story behind a mark on the map.

/** Front pages that lead any other (GDD v1.55), the biggest first. */
const LEADS: readonly string[] = [
  "sport-won",
  "sport-first",
  "sport-dethroned",
  "season-lost",
  "flagship-brink",
  "elite-lost",
  "championship-champion",
  "market-lost",
];

/**
 * The page's stories: the turn's big and headline moments, the weightiest first (GDD v1.26), then in
 * the order they happened. The first one leads.
 */
export function bigMoments(events: readonly EventSnapshot[]): EventSnapshot[] {
  const rank = (event: EventSnapshot) => {
    if (event.weight !== "headline") return LEADS.length + 1;
    const lead = LEADS.indexOf(event.templateId);
    return lead < 0 ? LEADS.length : lead;
  };
  return events
    .filter((event) => event.kind === "moment" && event.weight !== "minor")
    .sort((a, b) => rank(a) - rank(b) || a.quarter - b.quarter || a.id - b.id);
}

/** Every word a card's names can be read from (its text variables). */
type NamedBy = "country" | "rival" | "name" | "tradition" | "star" | "player" | "partner" | "node";

/**
 * Cards told as one story when a turn brings several (GDD v1.52): the words that tell them
 * (`news.together.<as>`) and what the story names. A card that is not here always stands alone.
 */
export const TOGETHER: Readonly<Record<string, { as: string; by: NamedBy }>> = {
  "first-following": { as: "first-following", by: "country" },
  "league-arrival": { as: "league-arrival", by: "country" },
  "moving-up": { as: "moving-up", by: "country" },
  "rival-reclaim": { as: "rival-reclaim", by: "country" },
  "rival-championship": { as: "rival-championship", by: "rival" },
  "rival-championship-minor": { as: "rival-championship", by: "rival" },
  "rival-new-leader": { as: "rival-new-leader", by: "country" },
  "rival-breaks-in": { as: "rival-breaks-in", by: "country" },
  "rival-league-collapsed": { as: "rival-league-collapsed", by: "country" },
  "rival-league-troubled": { as: "rival-league-troubled", by: "country" },
  "rival-league-returned": { as: "rival-league-returned", by: "country" },
  "rival-legend-retired": { as: "rival-legend-retired", by: "star" },
  "rival-tradition-lost": { as: "rival-tradition-lost", by: "tradition" },
  "rival-countermove": { as: "rival-countermove", by: "country" },
  "tradition-born": { as: "tradition-born", by: "name" },
  "tradition-lost": { as: "tradition-lost", by: "name" },
  "national-name-born": { as: "national-name-born", by: "country" },
  "national-name-lost": { as: "national-name-lost", by: "country" },
  "chant-spread": { as: "chant-spread", by: "name" },
  "elite-won": { as: "elite-won", by: "country" },
  "elite-notice-abroad": { as: "elite-notice-abroad", by: "country" },
  "elite-lost": { as: "elite-lost", by: "country" },
  "support-cut": { as: "support-cut", by: "country" },
  "youth-lost": { as: "youth-lost", by: "country" },
  "deal-ended": { as: "deal-ended", by: "partner" },
  "talent-arrived": { as: "talent-arrived", by: "player" },
  "star-final-season": { as: "star-final-season", by: "player" },
  "star-retired": { as: "star-retired", by: "player" },
  "star-moved": { as: "star-moved", by: "player" },
  "star-left": { as: "star-left", by: "player" },
  "level-opened": { as: "level-opened", by: "node" },
};

type Card = Pick<EventRecord, "id" | "templateId" | "turn">;

/** The turn's cards as stories: those of one kind together, where the first of them stood. */
export function asStories<T extends Card>(events: readonly T[]): [T, ...T[]][] {
  const stories = new Map<string, [T, ...T[]]>();
  for (const event of events) {
    const kind = TOGETHER[event.templateId]?.as;
    const key = kind ? `${kind} ${event.turn}` : `card ${event.id}`;
    const story = stories.get(key);
    if (story) story.push(event);
    else stories.set(key, [event]);
  }
  return [...stories.values()];
}

/** The page's stories and its small news: small cards of a kind the page tells join that story. */
export function pageStories(events: readonly EventSnapshot[], small: readonly EventRecord[]) {
  const big = asStories(bigMoments(events));
  const kindOf = (event: EventRecord) => TOGETHER[event.templateId]?.as;
  const told = new Set(big.flatMap(([first]) => kindOf(first) ?? []));
  const joins = (event: EventRecord) => told.has(kindOf(event) ?? "");
  return {
    stories: big.map((cards) => ({
      cards,
      joined: small.filter((event) => joins(event) && kindOf(event) === kindOf(cards[0])),
    })),
    small: asStories(small.filter((event) => !joins(event))),
  };
}

/** Stories told on a page even alone: a season's end, a rival sport's boom or slump (GDD v1.57). */
const WHOLE_PAGE: readonly string[] = [
  "season-champion",
  "swing-boom",
  "swing-slump",
  "swing-over",
];

/**
 * How big the turn's news is (GDD v1.55): a front page for a headline, a page for a season's end or
 * several stories, and for one ordinary story a card beside the map, which Next Turn does not wait
 * for. Null with no big news.
 */
export type NewsSize = "front" | "page" | "card";
export function newsSize(events: readonly EventSnapshot[]): NewsSize | null {
  const big = bigMoments(events);
  const [lead] = big;
  if (!lead) return null;
  if (lead.weight === "headline") return "front";
  const whole = big.some(({ templateId }) => WHOLE_PAGE.includes(templateId));
  return whole || asStories(big).length > 1 ? "page" : "card";
}

/** The stories Next Turn waits for: every one on a page, none on a card. */
export const unread = (events: readonly EventSnapshot[]): number =>
  newsSize(events) === "card" ? 0 : bigMoments(events).length;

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
