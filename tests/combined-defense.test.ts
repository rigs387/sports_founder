import { describe, expect, it } from "vitest";
import { combinedDefensePeak } from "../src/runner/campaign";
import type { Landmark } from "../src/sim";

// The combined-defense watch (GDD v1.45 topic 8): the most countermoves bought in one country in
// one quarter, across rivals. Rule copying is not aimed at a country and is not counted.

const move = (quarter: number, countryId: string, sportId: string): Landmark => ({
  kind: "rivalCountermove",
  turn: quarter,
  quarter,
  countryId,
  sportId,
  move: "mediaBlitz",
  endQuarter: quarter + 4,
});

describe("the combined-defense peak", () => {
  it("counts countermoves per country and quarter across rivals, the first peak kept", () => {
    const peak = combinedDefensePeak([
      move(3, "canada", "ice-hockey"),
      move(3, "canada", "basketball"),
      move(3, "japan", "baseball"),
      move(4, "canada", "ice-hockey"),
      move(5, "japan", "baseball"),
      move(5, "japan", "baseball"),
      {
        kind: "rivalRuleCopied",
        turn: 5,
        quarter: 5,
        countryId: "japan",
        sportId: "soccer",
        axis: "scoring",
        from: "low",
        to: "high",
      } as Landmark,
    ]);
    expect(peak).toEqual({ countermoves: 2, rivals: 2, countryId: "canada", turn: 3, quarter: 3 });
  });

  it("is null without countermoves", () => {
    expect(combinedDefensePeak([])).toBeNull();
  });
});
