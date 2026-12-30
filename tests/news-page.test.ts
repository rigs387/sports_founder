import { describe, expect, it } from "vitest";
import { bigMoments, hasStory, ownEffects, rewardsOf } from "../src/renderer/src/news/news";
import { createSimWorkerApi } from "../src/renderer/src/worker/api";
import {
  applyAction,
  checkAction,
  createCampaign,
  type EventSnapshot,
  endTurn,
  type GameState,
  minorMomentIds,
  snapshot,
} from "../src/sim";
import { setupFor, world } from "./helpers";

// One news page a turn (GDD v1.51 topic 3, build plan 2.42 step 3): what it tells and in what order,
// what it pays, and small rewards that bank themselves. The screen itself is in the smoke test.

const waiting = (state: GameState) =>
  Object.values(state.growth).some((track) => track.waiting !== null);

const story = (id: number, quarter: number, weight: EventSnapshot["weight"]) =>
  ({
    id,
    quarter,
    weight,
    kind: weight ? "moment" : "decision",
    effects: [],
  }) as unknown as EventSnapshot;

describe("the news page", () => {
  it("leads with the weightiest story, then the order they happened, and leaves the rest out", () => {
    const events = [
      story(1, 8, "big"),
      story(2, 7, "minor"),
      story(3, 7, "big"),
      story(4, 8, "headline"),
      story(5, 6, null),
    ];
    expect(bigMoments(events).map(({ id }) => id)).toEqual([4, 3, 1]);
  });

  it("adds up what stories pay, a tradition once, and leaves other effects with their story", () => {
    const waiting = [
      { effects: [{ type: "leagueCash", countryId: "brazil", amount: 5 }] },
      {
        effects: [
          { type: "traditionWeight", traditionId: 3, strength: 0.1 },
          { type: "conversion", target: "hardcore", factor: 1.05, quarters: 4 },
        ],
      },
      { effects: [{ type: "traditionWeight", traditionId: 3, strength: 0.1 }] },
      { effects: [{ type: "pp", amount: 8 }] },
    ] as unknown as EventSnapshot[];
    const banked = [
      { id: 9, facts: {}, resolution: { ppGained: 5, reward: null } },
      { id: 10, facts: {}, resolution: { ppGained: 0, reward: { kind: "leagueCash", amount: 2 } } },
    ] as unknown as Parameters<typeof rewardsOf>[1];
    expect(rewardsOf(waiting, banked, "brazil")).toEqual({
      pp: 13,
      seatCash: 5,
      leagueCash: 2,
      traditions: 1,
    });
    expect(waiting.flatMap(ownEffects).map(({ type }) => type)).toEqual(["conversion"]);
  });
});

describe("rewards bank themselves", () => {
  it("offers a fork's card at once when a reward brings its track there", () => {
    let state = createCampaign(world, setupFor(5, "brazil"));
    while (!minorMomentIds(state, world).length) state = endTurn(state, world);
    // The same small reward, banked over and over with no turn between.
    const paid = state.events.pending.find((event) => event.templateId === "first-following");
    expect(paid).toBeDefined();
    let left = state;
    for (let i = 0; i < 400 && !waiting(left); i += 1) {
      const copy = structuredClone(state);
      if (paid) copy.events.pending = [{ ...paid, id: copy.events.nextId++ }];
      copy.growth = left.growth;
      copy.growthNodes = left.growthNodes;
      left = applyAction(copy, world, { type: "collectMinorMoments" });
    }
    expect(waiting(left)).toBe(true);
    expect(left.events.pending.map((event) => event.templateId)).toEqual(["growth-fork"]);
  });

  it("banks small news as a turn ends, tells it once, and leaves the page to one Continue", () => {
    const setup = setupFor(5, "brazil");
    const api = createSimWorkerApi(world);
    api.newCampaign(setup);
    let plain = createCampaign(world, setup);
    let gold = 0;
    let brief = 0;
    let several = 0;
    for (let turn = 0; turn < 40; turn += 1) {
      let shown = api.endTurn();
      // The same campaign as one whose every moment is collected by hand.
      plain = endTurn(plain, world);
      if (checkAction(plain, world, { type: "collectMoments" }) === null)
        plain = applyAction(plain, world, { type: "collectMoments" });
      expect(shown.events.some((event) => event.weight === "minor")).toBe(false);
      const marks = shown.recap?.marks ?? [];
      gold += marks.filter((mark) => hasStory(shown, mark)).length;
      brief += shown.newsInBrief.length;
      for (const id of shown.newsInBrief) {
        expect(marks.some((mark) => mark.eventId === id)).toBe(false);
        expect(shown.eventHistory.find((event) => event.id === id)?.turn).toBe(shown.turn);
      }
      const page = bigMoments(shown.events);
      if (page.length > 1) several += 1;
      const read = api.applyAction({ type: "collectMoments" });
      expect(read.ok).toBe(page.length > 0);
      shown = read.snapshot;
      expect(bigMoments(shown.events)).toEqual([]);
      const same = snapshot(plain, world);
      expect(shown.countries).toEqual(same.countries);
      expect(shown.growth).toEqual(same.growth);
    }
    expect(gold).toBeGreaterThan(0);
    expect(brief).toBeGreaterThan(0);
    expect(several).toBeGreaterThan(0);
  });
});
