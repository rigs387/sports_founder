import { describe, expect, it } from "vitest";
import { newWindowTally, recordWindows, windowsLines } from "../src/runner/window-facts";
import { createCampaign, endTurn, type GameState, momentIds } from "../src/sim";
import { setupFor, world } from "./helpers";

// The runner's count of what opens after a turn (GDD v1.51, build plan 2.42 step 5).

describe("the runner's window count", () => {
  it("counts at most one news page and one decision window a turn, and leaves the campaign alone", () => {
    const tally = newWindowTally();
    let state: GameState = createCampaign(world, setupFor(4, "nigeria"));
    for (let turn = 0; turn < 24; turn += 1) {
      state = endTurn(state, world);
      const before = structuredClone(state.events);
      const waiting = momentIds(state, world).length;
      const seen = { ...tally };
      recordWindows(tally, state, world);
      expect(state.events).toEqual(before);
      expect(tally.stories - seen.stories).toBeLessThanOrEqual(waiting);
      expect(tally.newsPages - seen.newsPages).toBeLessThanOrEqual(1);
      expect(tally.decisionWindows - seen.decisionWindows).toBeLessThanOrEqual(1);
      expect(tally.marks - seen.marks).toBe(state.recap.last?.marks.length ?? 0);
    }
    expect(tally.turns).toBe(24);
    expect(tally.newsPages).toBeGreaterThan(0);
    expect(tally.decisionWindows).toBeGreaterThan(0);
    expect(tally.mostWindows).toBeLessThanOrEqual(2);
    // Cards of one kind share a story (GDD v1.52), so one window a card would be at least this many.
    expect(tally.oneEach).toBeGreaterThanOrEqual(
      tally.stories + tally.decisions + tally.withoutChoice,
    );
    const [windows] = windowsLines([tally], world);
    expect(windows).toContain(`Windows: ${tally.newsPages + tally.decisionWindows} in 24 turns`);
  });

  it("counts nothing once a campaign is over", () => {
    const tally = newWindowTally();
    const state = createCampaign(world, setupFor(4, "nigeria"));
    const over = { ...state, outcome: { kind: "retired" } } as unknown as GameState;
    recordWindows(tally, over, world);
    expect(tally).toEqual(newWindowTally());
  });
});
