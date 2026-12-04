import { describe, expect, it } from "vitest";
import { judgeDialCell, phaseTurns } from "../src/runner/experiments";
import type { CampaignResult } from "../src/runner/report";

// The dial check (GDD v1.44 item 11): phases by milestone, fastest split best, ties within a share.

const result = (tier3: number | null, tier5: number | null, won: number | null) =>
  ({
    tierReached: {
      ...(tier3 === null ? {} : { 3: { turnsCompleted: tier3 } }),
      ...(tier5 === null ? {} : { 5: { turnsCompleted: tier5 } }),
    },
    wonTurn: won,
  }) as unknown as CampaignResult;

describe("the dial check", () => {
  it("reads the turns through each phase from the milestones", () => {
    expect(phaseTurns(result(30, 90, 140))).toEqual({ early: 30, mid: 60, late: 50 });
    expect(phaseTurns(result(30, null, null))).toEqual({ early: 30, mid: null, late: null });
  });

  it("names a clear best only beyond the tie share, and treats an unfinished phase as slowest", () => {
    expect(judgeDialCell({ a: 50, b: 54, c: 70 }, 0.1)).toEqual({ tied: ["a", "b"], best: null });
    expect(judgeDialCell({ a: 50, b: 56, c: null }, 0.1)).toEqual({ tied: ["a"], best: "a" });
    expect(judgeDialCell({ a: null, b: null }, 0.1)).toEqual({ tied: [], best: null });
  });
});
