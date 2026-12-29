import { describe, expect, it } from "vitest";
import { playCampaign } from "../src/runner/campaign";
import {
  checkInvariants,
  createCampaign,
  deserializeSave,
  type GameState,
  newReversals,
  playerHold,
  type ReversalStart,
  reversalCurve,
  reversalLength,
  reversalNeighbors,
  reversalStrength,
  rivalSurge,
  serializeSave,
  startReversal,
  stepQuarter,
} from "../src/sim";
import { baseGenome, countryIndex, setupFor, withConfig, world } from "./helpers";

// Reversals, the engine (GDD v1.49, tech plan 2.40 step 1). One anchor, no bot: the player is given
// fans in East Asia so there is ground to lose.

const REGION = ["japan", "south-korea", "chinese-taipei", "guam", "china", "north-korea"];
const STAR: ReversalStart = {
  causeId: "generational-star",
  sportId: "baseball",
  countryId: "japan",
};

function founded(seed = 3): GameState {
  const state = createCampaign(world, setupFor(seed, "japan"));
  return {
    ...state,
    countries: state.countries.map((country, i) =>
      REGION.includes(country.countryId)
        ? {
            ...country,
            fans: country.fans.map((fans, s) =>
              s === 0
                ? { ...fans, casual: Math.floor((world.countries[i]?.population ?? 0) * 0.3) }
                : fans,
            ),
          }
        : country,
    ),
  };
}

function quarters(state: GameState, count: number, w = world): GameState {
  let current = state;
  for (let q = 0; q < count; q += 1) current = stepQuarter(current, w);
  return current;
}

const fansIn = (state: GameState, countryId: string, sport: number) => {
  const fans = state.countries[countryIndex(world, countryId)]?.fans[sport];
  return (fans?.casual ?? 0) + (fans?.hardcore ?? 0);
};
const baseball = 1 + world.rivals.findIndex((rival) => rival.id === "baseball");

describe("with no reversal running", () => {
  it("nothing reads the reversal sizes, and their random stream never moves", () => {
    const wild = withConfig(world, (config) => {
      config.reversals.player.casualChurnBoost = 9;
      config.reversals.rival.casualConversionBoost = 9;
      config.reversals.spread.chancePerQuarter = 1;
    });
    const plain = quarters(founded(), 12);
    expect(quarters(founded(), 12, wild)).toStrictEqual(plain);
    expect(plain.reversals).toStrictEqual(newReversals(3));
    expect(Object.values(playerHold(plain, world, "japan"))).toEqual([1, 1, 1, 1]);
    expect(rivalSurge(plain, world, "japan", "baseball")).toEqual({ casual: 1, hardcore: 1 });
  });
});

describe("a forced reversal", () => {
  const { buildQuarters, peakQuarters } = world.config.reversals.curve;
  const length = reversalLength(world.config);
  const untouched = quarters(founded(), 30);
  const hit = quarters(startReversal(founded(), world, STAR), 30);

  it("builds, holds and fades over about 12 years, then is over", () => {
    const curve = Array.from({ length }, (_, q) => reversalCurve(q, world.config));
    expect(length / 4).toBeGreaterThanOrEqual(11);
    expect(length / 4).toBeLessThanOrEqual(13);
    expect(curve[0]).toBeGreaterThan(0);
    for (let q = 1; q < length; q += 1) {
      const step = (curve[q] ?? 0) - (curve[q - 1] ?? 0);
      if (q < buildQuarters) expect(step).toBeGreaterThan(0);
      else if (q < buildQuarters + peakQuarters) expect(step).toBe(0);
      else expect(step).toBeLessThan(0);
    }
    expect(Math.max(...curve)).toBe(1);
    expect(reversalCurve(length, world.config)).toBe(0);

    const last = { ...hit, reversals: { ...hit.reversals } };
    const [running] = last.reversals.running;
    if (!running) throw new Error("the reversal must still be running");
    // One quarter from its end.
    last.reversals.running = [{ ...running, startQuarter: last.quarter - length + 1, reached: [] }];
    expect(stepQuarter(last, world).reversals.running).toEqual([]);
  });

  it("takes the player's fans and gives the rival some", () => {
    expect(fansIn(hit, "japan", 0)).toBeLessThan(fansIn(untouched, "japan", 0) * 0.85);
    expect(fansIn(hit, "japan", baseball)).toBeGreaterThan(fansIn(untouched, "japan", baseball));
    expect(checkInvariants(hit, world)).toEqual([]);
  });

  it("gives the same result on the same seed, and never moves the world's random sequence", () => {
    expect(quarters(startReversal(founded(), world, STAR), 30)).toStrictEqual(hit);
    expect(hit.rng).toEqual(untouched.rng);
  });

  it("spreads only to neighbors that follow the sport, and is weaker there", () => {
    const eager = withConfig(world, (config) => {
      config.reversals.spread.chancePerQuarter = 1;
      config.reversals.spread.maxNeighbors = 99;
    });
    const { fromQuarter } = world.config.reversals.spread;
    const before = quarters(startReversal(founded(), world, STAR), fromQuarter - 1, eager);
    expect(before.reversals.running[0]?.reached).toEqual([]);
    const spread = quarters(before, 12, eager);
    const [reversal] = spread.reversals.running;
    if (!reversal) throw new Error("the reversal must still be running");
    // China and North Korea are neighbors with player fans, but nobody follows baseball there.
    expect(reversal.reached.map((r) => r.countryId).sort()).toEqual([
      "chinese-taipei",
      "guam",
      "south-korea",
    ]);
    const neighbors = reversalNeighbors(world, "japan").map((n) => n.countryId);
    expect(neighbors).toEqual(expect.arrayContaining(["china", "north-korea", "south-korea"]));
    expect(neighbors).not.toContain("united-states");
    const at = (id: string) => reversalStrength(reversal, id, spread.quarter, world.config);
    expect(at("south-korea")).toBeGreaterThan(0);
    expect(at("south-korea")).toBeLessThan(at("japan"));
    expect(at("china")).toBe(0);
  });

  it("round-trips through a save and plays on identically", () => {
    expect(hit.reversals.running[0]?.reached.length).toBeGreaterThan(0);
    const text = serializeSave(hit);
    const loaded = deserializeSave(text, world);
    expect(loaded).toStrictEqual(hit);
    expect(serializeSave(loaded)).toBe(text);
    expect(quarters(loaded, 4)).toStrictEqual(quarters(hit, 4));
  });
});

describe("saves and bad input", () => {
  it("a format 38 save from before reversals loads with none running", () => {
    const state = founded();
    const save = JSON.parse(serializeSave(state));
    delete save.state.reversals;
    expect(deserializeSave(JSON.stringify(save), world)).toStrictEqual(state);
  });

  it("refuses a cause, sport or country that does not fit", () => {
    const start = (change: Partial<ReversalStart>) => () =>
      startReversal(founded(), world, { ...STAR, ...change });
    expect(start({ causeId: "scandal" as ReversalStart["causeId"] })).toThrow("unknown cause");
    expect(start({ sportId: null })).toThrow("needs a rival sport");
    expect(start({ causeId: "street-version" })).toThrow("has no rival");
    expect(start({ sportId: "other" })).toThrow("not a rival sport");
    expect(start({ countryId: "atlantis" })).toThrow("unknown country");
    const none = startReversal(founded(), world, {
      causeId: "street-version",
      sportId: null,
      countryId: "japan",
    });
    expect(playerHold(none, world, "japan").casualChurn).toBeGreaterThan(1);
    expect(rivalSurge(none, world, "japan", "baseball").casual).toBe(1);
  });
});

it("the runner forces one on its turn and records the region a year at a time", () => {
  const play = (start: boolean) =>
    playCampaign(world, {
      seed: 3,
      anchorCountryId: "japan",
      genome: baseGenome,
      genomeLabel: "default",
      bot: "builder",
      turns: 10,
      reversal: { ...STAR, turn: 2, start },
    });
  const forced = play(true);
  const watched = play(false);
  expect(forced.finalState.reversals.running).toMatchObject([{ ...STAR, startQuarter: 1 }]);
  expect(watched.finalState.reversals.running).toEqual([]);
  const japan = (played: typeof forced) =>
    (played.result.reversal?.years ?? []).filter((row) => row.countryId === "japan");
  expect(japan(forced).map((row) => row.year)).toEqual([0, 1, 2]);
  expect(japan(forced)[0]).toEqual(japan(watched)[0]);
});
