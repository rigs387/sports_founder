import { describe, expect, it } from "vitest";
import { type GameState, landmarks, updateCulture } from "../src/sim";
import { clubIds, fresh, ofType, withSeason, withTradition } from "./culture-helpers";
import { withConfig, world } from "./helpers";

// What lasts and what returns (GDD v1.60): facts are never lost, and a lost tradition comes back only
// when what made it happens again.

const later = (state: GameState, years: number) =>
  updateCulture({ ...state, quarter: state.quarter + 4 * years }, world);

describe("facts", () => {
  it("never fade, and outlive a folded league; names and grounds do not", () => {
    const start = fresh();
    const home = start.anchorCountryId;
    const old = { strength: 0.3, renewedYear: 0 };
    let state = withTradition(start, "era", home, old);
    state = withTradition(state, "nationalName", home, old);
    state = withTradition(state, "venue", home, old);
    const gone = later(state, 30);
    expect(ofType(gone, "era")[0]?.lost).toBeNull();
    expect(ofType(gone, "nationalName")[0]?.lost?.reason).toBe("faded");
    expect(ofType(gone, "venue")[0]?.lost?.reason).toBe("faded");
    const fold = landmarks.leagueFolded(1, state.quarter, home, "amateur");
    const folded = updateCulture({ ...state, landmarks: [...state.landmarks, fold] }, world);
    expect(ofType(folded, "era")[0]?.lost).toBeNull();
    expect(ofType(folded, "venue")[0]?.lost?.reason).toBe("folded");
  });
});

describe("a lost tradition", () => {
  const lost = { turn: 0, quarter: 0, reason: "faded" as const, fans: 500 };

  it("returns, with its history, when its clubs earn it again", () => {
    const start = fresh("beach");
    const [, a = 0, b = 0] = clubIds(start);
    const pair = [Math.min(a, b), Math.max(a, b)];
    let state = withTradition(start, "derby", start.anchorCountryId, {
      clubIds: pair,
      strength: 0,
      lost,
      brought: { ...withTradition(start, "derby", "x").culture.traditions[0]!.brought, fans: 777 },
    });
    const { id } = state.culture.traditions[0] ?? { id: -1 };
    for (let n = 0; n < 6; n += 1)
      state = updateCulture(n % 2 ? withSeason(state, a, b) : withSeason(state, b, a), world);
    const derbies = ofType(state, "derby");
    expect(derbies).toHaveLength(1);
    expect(derbies[0]).toMatchObject({ id, lost: null, brought: { fans: 777 } });
    expect(derbies[0]?.lapses).toHaveLength(1);
    expect(state.landmarks.some((l) => l.kind === "traditionReturned")).toBe(true);
  });

  it("stays away while nothing happens", () => {
    const start = fresh();
    const state = withTradition(start, "venue", start.anchorCountryId, { strength: 0, lost });
    expect(ofType(later(state, 20), "venue")[0]?.lost).not.toBeNull();
  });
});

describe("places", () => {
  it("a full league has no room for another until one is lost", () => {
    const none = withConfig(world, (c) => {
      c.culture.places.amateur = 0;
    });
    const play = (w: typeof world) => {
      let state = fresh("beach");
      const [, a = 0, b = 0] = clubIds(state);
      for (let n = 0; n < 5; n += 1)
        state = updateCulture(n % 2 ? withSeason(state, a, b) : withSeason(state, b, a), w);
      return ofType(state, "derby").length;
    };
    expect(play(none)).toBe(0);
    expect(play(world)).toBe(1);
  });
});
