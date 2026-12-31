import { describe, expect, it } from "vitest";
import {
  asksNow,
  decisionTabs,
  starAnswers,
  starTotal,
  toAnswer,
  withoutChoice,
} from "../src/renderer/src/decisions/decisions";
import type { EventRecord, EventSnapshot } from "../src/sim";

// One decision window a turn (GDD v1.51 topic 3, build plan 2.42 step 4): which decisions get a tab,
// which are only news, and what several new stars cost together. The screen is in the smoke test.

const card = (
  id: number,
  quarter: number,
  { template = "rival-pushback", blocker = null as string | null, kind = "decision" } = {},
) =>
  ({
    id,
    quarter,
    kind,
    templateId: template,
    defaultChoice: "hold",
    choices: [
      { id: "cheap", cost: 10, blocker },
      { id: "standard", cost: 20, blocker },
      { id: "hold", cost: 0, blocker: null },
    ],
  }) as unknown as EventSnapshot;
const star = (id: number, quarter: number, blocker: string | null = null) =>
  card(id, quarter, { template: "star-backable", blocker });
const answered = (id: number, quarter: number, turn: number, automatic = false) =>
  ({
    id,
    quarter,
    turn,
    templateId: "rival-pushback",
    resolution: { choiceId: "cheap", automatic },
  }) as unknown as EventRecord;
const keys = (events: EventSnapshot[], history: EventRecord[] = [], shown: number[] = []) =>
  decisionTabs({ events, eventHistory: history, turn: 9 }, shown).map((tab) => [
    tab.key,
    tab.open.length,
    tab.answered.length,
  ]);

describe("the decision window", () => {
  it("gives each decision a tab in the order they happened, new stars sharing one", () => {
    const events = [star(1, 8), card(2, 7), star(3, 8), card(4, 8, { kind: "moment" })];
    expect(keys(events)).toEqual([
      ["2", 1, 0],
      ["stars", 2, 0],
    ]);
  });

  it("leaves out a decision with nothing to choose until a choice opens", () => {
    const full = [star(1, 8, "slots"), card(2, 8, { blocker: "money" })];
    expect(keys(full)).toEqual([]);
    expect(asksNow(full, [])).toBe(false);
    expect(withoutChoice(full).map(({ id }) => id)).toEqual([1, 2]);
    // A slot is free: the star is a question again, even after the rest was left for later.
    expect(asksNow([star(1, 8), card(2, 8)], [2])).toBe(true);
    expect(asksNow([star(1, 8), card(2, 8)], [1, 2])).toBe(false);
  });

  it("asks for every decision that can be answered, set aside or not (GDD v1.52)", () => {
    const events = [star(1, 8), card(2, 8), card(3, 8, { blocker: "money" })];
    expect(toAnswer(events).map(({ id }) => id)).toEqual([1, 2]);
  });

  it("keeps a tab once shown, and this turn's own answers, not automatic or older ones", () => {
    const spent = card(2, 8, { blocker: "money" });
    const history = [answered(5, 7, 9), answered(6, 7, 8), answered(7, 7, 9, true)];
    expect(keys([spent], history, [2])).toEqual([
      ["5", 0, 1],
      ["2", 1, 0],
    ]);
  });

  it("prices several stars together, within the purse and the free slots", () => {
    const stars = [star(1, 8), star(2, 8), star(3, 8)];
    expect(starTotal(stars, {}, 100, 2)).toEqual({ count: 0, cost: 0, problem: null });
    const two = { 1: "standard", 2: "cheap" };
    expect(starTotal(stars, two, 100, 2)).toEqual({ count: 2, cost: 30, problem: null });
    expect(starTotal(stars, two, 29, 2).problem).toBe("money");
    expect(starTotal(stars, { ...two, 3: "cheap" }, 100, 2).problem).toBe("slots");
    expect(starAnswers(stars, two)).toEqual([
      { eventId: 1, choiceId: "standard" },
      { eventId: 2, choiceId: "cheap" },
      { eventId: 3, choiceId: "hold" },
    ]);
  });
});
