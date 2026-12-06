import { describe, expect, it } from "vitest";
import { judgeForkPair } from "../src/runner/experiments";

// The forced-side fork measurement (tech plan 2.34 step 1): which side of a fork was the better
// pick on one anchor and genome. A win beats no win; then the earlier win; then more Fandom Score.

const won = (turn: number) => ({ reached: true, wonTurn: turn, fandomScore: 0 });
const lost = (score: number) => ({ reached: true, wonTurn: null, fandomScore: score });

describe("judging a forced fork pair", () => {
  it("a win beats no win, whatever the scores", () => {
    expect(judgeForkPair(won(300), lost(1e9), 0.1)).toBe(1);
    expect(judgeForkPair(lost(1e9), won(300), 0.1)).toBe(0);
  });

  it("the earlier win is better, and wins within the tie share tie", () => {
    expect(judgeForkPair(won(200), won(260), 0.1)).toBe(1);
    expect(judgeForkPair(won(260), won(200), 0.1)).toBe(0);
    expect(judgeForkPair(won(200), won(215), 0.1)).toBe(0.5);
  });

  it("without a win the higher Fandom Score is better, ties within the share", () => {
    expect(judgeForkPair(lost(100), lost(50), 0.1)).toBe(1);
    expect(judgeForkPair(lost(100), lost(95), 0.1)).toBe(0.5);
  });
});
