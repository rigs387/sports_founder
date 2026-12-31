import type { EventRecord, EventSnapshot, TurnSnapshot } from "../../../sim";

// The turn's decisions (GDD v1.51 topic 3), as pure functions of the snapshot: which ones can be
// answered, how they share one window's tabs, and what several new stars cost together.

/** The card of a new star that can be backed: several share one tab. */
export const NEW_STAR = "star-backable";

const byWhenItHappened = (a: EventRecord, b: EventRecord) => a.quarter - b.quarter || a.id - b.id;

/** Whether anything but its free default can be chosen now. */
export const answerable = (event: EventSnapshot) =>
  event.choices.some((choice) => choice.id !== event.defaultChoice && choice.blocker === null);

const pending = (events: readonly EventSnapshot[]) =>
  events.filter((event) => event.kind === "decision").sort(byWhenItHappened);

/** Decisions with nothing to choose: a line of news, not a question. */
export const withoutChoice = (events: readonly EventSnapshot[]) =>
  pending(events).filter((event) => !answerable(event));

/** Decisions Next Turn waits for (GDD v1.52): each needs an answer, if only to do nothing. */
export const toAnswer = (events: readonly EventSnapshot[]) => pending(events).filter(answerable);

/** Whether the window opens: something can be answered that the player has not put away. */
export const asksNow = (events: readonly EventSnapshot[], left: readonly number[]) =>
  toAnswer(events).some((event) => !left.includes(event.id));

export interface DecisionTab {
  key: string;
  /** Still to answer. */
  open: EventSnapshot[];
  /** Answered by the player this turn. */
  answered: EventRecord[];
}

/**
 * The window's tabs in the order their facts happened, new stars together. A decision already shown
 * keeps its tab when another answer used up what it needed, so no tab vanishes under the pointer.
 */
export function decisionTabs(
  snapshot: Pick<TurnSnapshot, "events" | "eventHistory" | "turn">,
  shown: readonly number[],
): DecisionTab[] {
  const open = pending(snapshot.events).filter(
    (event) => answerable(event) || shown.includes(event.id),
  );
  const answered = snapshot.eventHistory.filter(
    ({ turn, resolution }) =>
      turn === snapshot.turn && !!resolution?.choiceId && !resolution.automatic,
  );
  const waiting = new Map(open.map((event) => [event.id, event]));
  const tabs = new Map<string, DecisionTab>();
  for (const event of [...open, ...answered].sort(byWhenItHappened)) {
    const key = event.templateId === NEW_STAR ? "stars" : String(event.id);
    const tab = tabs.get(key) ?? { key, open: [], answered: [] };
    const asked = waiting.get(event.id);
    if (asked) tab.open.push(asked);
    else tab.answered.push(event);
    tabs.set(key, tab);
  }
  return [...tabs.values()];
}

/** Picks for several new stars: the level chosen for each, by event id. */
export type StarPicks = Readonly<Record<number, string>>;

/** What the picks cost together, and what stops them, if anything. */
export function starTotal(
  events: readonly EventSnapshot[],
  picks: StarPicks,
  purse: number,
  freeSlots: number,
): { count: number; cost: number; problem: "money" | "slots" | null } {
  const chosen = events.flatMap(
    (event) => event.choices.find((choice) => choice.id === picks[event.id]) ?? [],
  );
  const cost = chosen.reduce((sum, choice) => sum + choice.cost, 0);
  const count = chosen.length;
  return { count, cost, problem: count > freeSlots ? "slots" : cost > purse ? "money" : null };
}

/** The answers one confirmation gives: the picked stars are backed, the rest are not. */
export const starAnswers = (events: readonly EventSnapshot[], picks: StarPicks) =>
  events.flatMap((event) => {
    const choiceId = picks[event.id] ?? event.defaultChoice;
    return choiceId ? [{ eventId: event.id, choiceId }] : [];
  });
