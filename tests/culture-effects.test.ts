import { describe, expect, it } from "vitest";
import {
  createCampaign,
  cultureFactors,
  derbyIncome,
  type GameState,
  PLAYER_INDEX,
  stepQuarter,
  traditionPulls,
  traditionShelter,
  traditionWeights,
  type World,
} from "../src/sim";
import { withTradition } from "./culture-helpers";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// Culture, first build (GDD v1.22): what traditions do.

const ANCHOR = "england";

/** Only one hardcore loss moves fans: turnover or poaching; no conversion, noise or rivals moving. */
function only(base: World, loss: "turnover" | "poaching"): World {
  return withConfig(base, (config) => {
    if (loss === "poaching") config.turnover.annualRate = 0;
    else config.poaching.rate = 0;
    config.dynamics.noise = 0;
    config.dynamics.player = {
      casualConversionRate: 0,
      casualChurnRate: 0,
      casualDecayRate: 0,
      hardcoreConversionRate: 0,
    };
    config.rivalAI.movesPerQuarter = 0;
    for (const tier of config.ppTiers) if (tier.tier > 1) tier.fandomScoreRequired = 1e15;
  });
}

function start(w: World): GameState {
  const state = createCampaign(w, setupFor(1, ANCHOR));
  const index = countryIndex(w, ANCHOR);
  return {
    ...state,
    countries: state.countries.map((country, i) =>
      i !== index
        ? country
        : {
            ...country,
            fans: country.fans.map((f, s) =>
              s === PLAYER_INDEX ? { ...f, casual: 1_000_000, hardcore: 2_000_000 } : f,
            ),
          },
    ),
  };
}

/** Player hardcore fans lost in the anchor over a year. */
function yearLoss(state: GameState, w: World): number {
  const index = countryIndex(w, ANCHOR);
  let current = state;
  for (let q = 0; q < 4; q += 1) current = stepQuarter(current, w);
  const before = state.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
  return before - (current.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0);
}

describe("weight", () => {
  it("sums the strength held in a country, abroad at the follower share, capped", () => {
    const base = createCampaign(world, setupFor(1, ANCHOR));
    const one = withTradition(base, "derby", ANCHOR, {
      strength: 0.6,
      followers: [ANCHOR, "wales"],
    });
    const weights = traditionWeights(one, world);
    expect(weights[countryIndex(world, ANCHOR)]).toBeCloseTo(0.6);
    expect(weights[countryIndex(world, "wales")]).toBeCloseTo(
      0.6 * world.config.culture.reach.followerShare,
    );
    let many = base;
    for (let i = 0; i < 5; i += 1) many = withTradition(many, "derby", ANCHOR);
    expect(traditionWeights(many, world)[countryIndex(world, ANCHOR)]).toBe(
      world.config.culture.weightCap,
    );
    const lost = withTradition(base, "derby", ANCHOR, {
      strength: 0,
      lost: { turn: 1, quarter: 0, reason: "faded", fans: 0 },
    });
    expect(traditionWeights(lost, world)[countryIndex(world, ANCHOR)]).toBe(0);
  });
});

describe("the protection of hardcore fans (GDD v1.60)", () => {
  it("is shared out: no kind fills it alone, and each brings its own part", () => {
    const { shelter, turnoverCut, poachCut } = world.config.culture;
    expect(shelter.nationalName + shelter.venue + shelter.hall).toBeCloseTo(1);
    const plain = createCampaign(world, setupFor(1, ANCHOR));
    const i = countryIndex(world, ANCHOR);
    const level = (s: GameState) => traditionPulls(s, world).shelter[i];
    expect(level(plain)).toBe(0);
    expect(level(withTradition(plain, "venue", ANCHOR))).toBeCloseTo(shelter.venue);
    expect(level(withTradition(plain, "nationalName", ANCHOR))).toBeCloseTo(shelter.nationalName);
    expect(level(withTradition(plain, "derby", ANCHOR))).toBe(0);
    expect(traditionShelter(1, world)).toEqual({
      turnover: 1 - turnoverCut,
      poaching: 1 - poachCut,
    });
  });

  it("cuts turnover and rival poaching where it is held", () => {
    const { shelter, turnoverCut, poachCut } = world.config.culture;
    const both = shelter.nationalName + shelter.venue;
    for (const [loss, cut] of [
      ["turnover", turnoverCut],
      ["poaching", poachCut],
    ] as const) {
      const w = only(world, loss);
      const plain = start(w);
      const held = withTradition(withTradition(plain, "venue", ANCHOR), "nationalName", ANCHOR);
      expect(yearLoss(plain, w)).toBeGreaterThan(1000);
      expect(yearLoss(held, w) / yearLoss(plain, w)).toBeCloseTo(1 - cut * both, 1);
    }
  });
});

describe("what each kind does (GDD v1.60)", () => {
  const i = countryIndex(world, ANCHOR);
  const plain = createCampaign(world, setupFor(1, ANCHOR));
  const { derby, chant, curse, stories } = world.config.culture;

  it("a derby wins casual fans and money, more on a weekend of its own", () => {
    const held = withTradition(plain, "derby", ANCHOR);
    expect(traditionPulls(held, world).casual[i]).toBeCloseTo(1 + derby.casual);
    expect(derbyIncome(held, world)).toBeCloseTo(derby.income);
    const weekend = withTradition(plain, "derby", ANCHOR, { mode: "weekend" });
    expect(derbyIncome(weekend, world)).toBeCloseTo(
      derby.income * stories.derby.lift - stories.derby.weekend,
    );
  });

  it("a chant wins hardcore fans as well abroad as at home", () => {
    const held = withTradition(plain, "chant", ANCHOR, { followers: [ANCHOR, "wales"] });
    const { hardcore } = traditionPulls(held, world);
    expect(hardcore[i]).toBeCloseTo(1 + chant.hardcore);
    expect(hardcore[countryIndex(world, "wales")]).toBeCloseTo(1 + chant.hardcore);
  });

  it("a curse costs hardcore fans, and twice as many once it is sold", () => {
    const held = traditionPulls(withTradition(plain, "curse", ANCHOR), world);
    expect(held.curse[i]).toBeCloseTo(curse.turnoverPenalty);
    const sold = traditionPulls(withTradition(plain, "curse", ANCHOR, { mode: "sold" }), world);
    expect(sold.curse[i]).toBeCloseTo(curse.turnoverPenalty * stories.curse.soldCost);
  });

  it("counts what each has brought", () => {
    let state = withTradition(start(world), "venue", ANCHOR);
    state = withTradition(state, "curse", ANCHOR);
    for (let q = 0; q < 4; q += 1) state = stepQuarter(state, world);
    const [ground, cursed] = state.culture.traditions;
    expect(ground?.brought.fans).toBeGreaterThan(0);
    expect(cursed?.brought.fans).toBeLessThan(0);
  });
});

describe("the Culture category", () => {
  it("nurtures by type: strength, protection and hold, and the fork's downside", () => {
    const none = cultureFactors(world, [], "derby");
    expect(none).toEqual({
      strength: 1,
      reach: { proximity: 1, language: 1 },
      protection: 1,
      hold: 1,
    });
    // The Culture track (GDD v1.35): Local Pride strengthens derbies and national names only.
    const derby = cultureFactors(world, ["local-pride"], "derby");
    expect(derby.strength).toBeCloseTo(1.5);
    expect(cultureFactors(world, ["local-pride"], "venue")).toEqual(none);
    const heritage = cultureFactors(world, ["heritage"], "rite");
    expect(heritage.protection).toBeCloseTo(1 - 0.3);
    expect(heritage.hold).toBeCloseTo(1.05);
    const living = cultureFactors(world, ["supporters-clubs", "living-game"], "rite");
    expect(living.protection).toBeCloseTo(1 - 0.05 + 0.2);
    expect(living.reach).toEqual({ proximity: 1.5, language: 1.5 });
  });

  it("hold raises a tradition's weight: stickier fans, and harder betrayals", () => {
    const base = createCampaign(world, setupFor(1, ANCHOR));
    const held = withTradition(base, "derby", ANCHOR, { strength: 0.5 });
    const index = countryIndex(world, ANCHOR);
    expect(traditionWeights(held, world)[index]).toBeCloseTo(0.5);
    expect(traditionWeights({ ...held, growthNodes: ["heritage"] }, world)[index]).toBeCloseTo(
      0.525,
    );
  });
});
