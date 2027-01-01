import { describe, expect, it } from "vitest";
import type { NodeEffect } from "../src/content";
import {
  type ActiveCountermove,
  applyAction,
  cardTrack,
  checkAction,
  checkInvariants,
  computeExposure,
  createCampaign,
  focusCost,
  formationThreshold,
  type GameState,
  growthFactors,
  growthFactorsAt,
  heldForTier,
  investCardPP,
  investIncome,
  investUnits,
  levelStatus,
  levelTier,
  marketPrice,
  mediaRevenueFactor,
  offerForkCards,
  offerLevelCards,
  PLAYER_INDEX,
  priceIncome,
  quarterPpIncome,
  runningCostPerQuarter,
  sideBlocker,
  snapshot,
  stepQuarter,
  takeSide,
  trackShares,
  type World,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, withWorld, world } from "./helpers";

// PP growth tree (GDD PP Growth Tree) tested through consequences: each effect type changes the
// quantity it names by the configured amount with everything else equal, conditions apply only
// where the attribute matches, and investment (GDD v1.44) opens levels by threshold, waits at
// forks and raises efficiency.

const TEST_NODE = "test-node";
const ANCHOR = "austria";
const RIVAL = "soccer";

/** The shipped world with a one-node tree carrying exactly these effects. */
function treeWorld(effects: NodeEffect[], base: World = world): World {
  return withWorld(base, (content) => {
    content.growthTree = {
      levelTiers: [1],
      categories: { grassroots: { unlockTier: 1 } },
      limits: { minFactor: 0.25 },
      startDials: { grassroots: 100 },
      efficiency: { ...base.growthTree.efficiency, tracks: { grassroots: [] } },
      forks: [],
      thresholds: base.growthTree.thresholds,
      nodes: [
        {
          id: TEST_NODE,
          category: "grassroots",
          level: 1,
          quarters: 1,
          requires: [],
          requiresAny: [],
          effects,
        },
      ],
    };
  });
}

const owning = (state: GameState): GameState => ({ ...state, growthNodes: [TEST_NODE] });

function withCountry(
  state: GameState,
  w: World,
  countryId: string,
  change: (country: GameState["countries"][number]) => GameState["countries"][number],
): GameState {
  const index = countryIndex(w, countryId);
  return {
    ...state,
    countries: state.countries.map((country, i) => (i === index ? change(country) : country)),
  };
}

function withPlayerFans(
  state: GameState,
  w: World,
  countryId: string,
  casual: number,
  hardcore: number,
): GameState {
  return withCountry(state, w, countryId, (country) => ({
    ...country,
    fans: country.fans.map((f, i) => (i === PLAYER_INDEX ? { ...f, casual, hardcore } : f)),
  }));
}

/** No noise and no rival, poaching, turnover or countermove activity; player flows as chosen. */
function quiet(w: World, keep: "casual" | "churn" | "hardcore" | "none"): World {
  return withConfig(w, (config) => {
    config.dynamics.noise = 0;
    const player = config.dynamics.player;
    if (keep !== "casual") player.casualConversionRate = 0;
    if (keep !== "churn") {
      player.casualChurnRate = 0;
      player.casualDecayRate = 0;
    }
    if (keep !== "hardcore") player.hardcoreConversionRate = 0;
    config.poaching.rate = 0;
    config.turnover.annualRate = 0;
    config.rivalAI.movesPerQuarter = 0;
  });
}

/** One quarter's change in a sport's fans in a country. */
function change(w: World, state: GameState, countryId: string, sportIndex = PLAYER_INDEX) {
  const index = countryIndex(w, countryId);
  const next = stepQuarter(state, w);
  const before = state.countries[index]?.fans[sportIndex];
  const after = next.countries[index]?.fans[sportIndex];
  if (!before || !after) throw new Error("fans missing");
  return { casual: after.casual - before.casual, hardcore: after.hardcore - before.hardcore };
}

describe("each growth node effect changes what it names by the configured amount", () => {
  it("spread channel: a proximity node raises inbound proximity exposure and nothing else", () => {
    const w = treeWorld([{ type: "spreadChannel", channel: "proximity", amount: 0.2 }]);
    const state = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, ANCHOR, 2e6, 2e5);
    const target = countryIndex(w, "czechia");
    const plain = computeExposure(state, w)[target];
    const boosted = computeExposure(owning(state), w)[target];
    if (!plain || !boosted) throw new Error("no exposure");
    expect(plain.proximity).toBeGreaterThan(0);
    expect(boosted.proximity / plain.proximity).toBeCloseTo(1.2, 12);
    expect(boosted.language).toBe(plain.language);
    expect(boosted.media).toBe(plain.media);
    expect(boosted.local).toBe(plain.local);
  });

  it("spread channel: language and media nodes act on their own channel only", () => {
    const w = treeWorld([
      { type: "spreadChannel", channel: "language", amount: 0.3 },
      { type: "spreadChannel", channel: "media", amount: 0.5 },
    ]);
    const source = w.inbound.flatMap((links, target) =>
      links.filter((l) => l.media > 0 && l.language > 0).map((l) => ({ ...l, target })),
    )[0];
    if (!source) throw new Error("content has no link with both language and media reach");
    const sourceId = w.countries[source.source]?.id ?? "";
    const state = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, sourceId, 3e6, 3e5);
    const plain = computeExposure(state, w)[source.target];
    const boosted = computeExposure(owning(state), w)[source.target];
    if (!plain || !boosted) throw new Error("no exposure");
    expect(boosted.language / plain.language).toBeCloseTo(1.3, 12);
    expect(boosted.media / plain.media).toBeCloseTo(1.5, 12);
    expect(boosted.proximity).toBe(plain.proximity);
  });

  it("casual conversion: the player's uninterested → casual flow grows by the amount", () => {
    const w = quiet(treeWorld([{ type: "casualConversion", amount: 0.2 }]), "casual");
    const base = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, ANCHOR, 200_000, 20_000);
    const plain = change(w, base, ANCHOR);
    const boosted = change(w, owning(base), ANCHOR);
    expect(plain.casual).toBeGreaterThan(10_000);
    expect(boosted.casual / plain.casual).toBeCloseTo(1.2, 3);
    expect(boosted.hardcore).toBe(plain.hardcore);
  });

  it("hardcore conversion: the casual → hardcore flow grows by the amount", () => {
    const w = quiet(treeWorld([{ type: "hardcoreConversion", amount: 0.15 }]), "hardcore");
    // 3e6 casuals, not 2e6: the pool only has to be large enough that the flow is worth dividing.
    // At 2e6 the flow sat just above the guard and the 2026-09-17 crowding change tipped it under.
    const base = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, ANCHOR, 3e6, 20_000);
    const plain = change(w, base, ANCHOR);
    const boosted = change(w, owning(base), ANCHOR);
    expect(plain.hardcore).toBeGreaterThan(10_000);
    expect(boosted.hardcore / plain.hardcore).toBeCloseTo(1.15, 3);
  });

  it("churn reduction: casual churn and decay shrink by the amount; a negative amount raises them", () => {
    const cut = quiet(treeWorld([{ type: "churnReduction", amount: 0.25 }]), "churn");
    const base = withPlayerFans(createCampaign(cut, setupFor(1, ANCHOR)), cut, ANCHOR, 2e6, 1000);
    const plain = change(cut, base, ANCHOR).casual;
    expect(plain).toBeLessThan(-10_000);
    expect(change(cut, owning(base), ANCHOR).casual / plain).toBeCloseTo(0.75, 3);

    const raised = quiet(treeWorld([{ type: "churnReduction", amount: -0.1 }]), "churn");
    expect(change(raised, owning(base), ANCHOR).casual / plain).toBeCloseTo(1.1, 3);
  });

  it("formation threshold: the hardcore fans a league needs shrink by the amount", () => {
    const w = treeWorld([{ type: "formationThresholdReduction", amount: 0.3 }]);
    const index = countryIndex(w, "united-states");
    const plain = formationThreshold(w, index, []);
    expect(plain).toBeGreaterThan(10_000);
    expect(formationThreshold(w, index, [TEST_NODE])).toBe(Math.ceil(plain * 0.7));
  });

  it("formation threshold: a league forms earlier with the node, with everything else equal", () => {
    const w = quiet(treeWorld([{ type: "formationThresholdReduction", amount: 0.5 }]), "none");
    const index = countryIndex(w, "czechia");
    const between = Math.ceil(formationThreshold(w, index, []) * 0.75);
    // Money set aside for new leagues, so the fund founds one as soon as there are fans for it.
    const start = createCampaign(w, setupFor(1, ANCHOR));
    const state = withPlayerFans(
      { ...start, budget: { ...start.budget, leagueCash: 1e9 } },
      w,
      "czechia",
      0,
      between,
    );
    expect(stepQuarter(state, w).countries[index]?.league).toBeNull();
    expect(stepQuarter(owning(state), w).countries[index]?.league?.tier).toBe("amateur");
  });

  it("cold-launch cost: the premium above the exposed cost shrinks; an exposed push is unchanged", () => {
    const w = treeWorld([{ type: "coldLaunchCostReduction", amount: 0.5 }]);
    const state = createCampaign(w, setupFor(1, ANCHOR));
    // Quarters of the running cost of the country's league (GDD v1.53).
    const unit = (id: string) => marketPrice(state, w, countryIndex(w, id), 1);
    const coldLaunchCost = w.config.focus.coldLaunchQuarters * unit("tuvalu");
    const exposedCost = w.config.focus.exposedQuarters * unit("tuvalu");
    // Far-off Tuvalu has only a trickle of exposure: its push is all but a cold launch.
    const plain = focusCost(state, w, "tuvalu");
    expect(plain).toBeGreaterThan(coldLaunchCost * 0.99);
    expect(focusCost(owning(state), w, "tuvalu")).toBeCloseTo(
      exposedCost + (plain - exposedCost) * 0.5,
      9,
    );
    // A country whose own fans fully expose it costs the exposed price: no premium to cut.
    const exposed = withPlayerFans(state, w, ANCHOR, 2e6, 2e5);
    const exposedPrice = w.config.focus.exposedQuarters * unit(ANCHOR);
    expect(focusCost(exposed, w, ANCHOR)).toBe(exposedPrice);
    expect(focusCost(owning(exposed), w, ANCHOR)).toBe(exposedPrice);
  });

  it("PP income: income grows by the amount; a conditioned node is weighted by where the fans are", () => {
    const flat = treeWorld([{ type: "ppIncome", amount: 0.08 }]);
    const state = withPlayerFans(
      createCampaign(flat, setupFor(1, ANCHOR)),
      flat,
      "dr-congo",
      1e6,
      1e5,
    );
    const plain = quarterPpIncome(state.countries, growthFactors(flat, []), flat.config);
    const boosted = quarterPpIncome(state.countries, growthFactors(flat, [TEST_NODE]), flat.config);
    expect(plain).toBeGreaterThan(0);
    expect(boosted / plain).toBeCloseTo(1.08, 12);

    // 0.05 + 0.1 × wealth position is zero well below the world average: the rich anchor's fans
    // count, poor DR Congo's do not.
    const rich = treeWorld([{ type: "ppIncome", amount: 0.05, conditions: { wealth: 0.1 } }]);
    const factors = growthFactors(rich, [TEST_NODE]);
    const casualWeight = rich.config.fandomScore.casualWeight;
    let score = 0;
    let weighted = 0;
    state.countries.forEach((country, i) => {
      const fans = country.fans[PLAYER_INDEX];
      const here = (fans?.hardcore ?? 0) + (fans?.casual ?? 0) * casualWeight;
      score += here;
      weighted += here * (factors[i]?.ppIncome ?? 1);
    });
    expect(quarterPpIncome(state.countries, factors, rich.config) / plain).toBeCloseTo(
      weighted / score,
      12,
    );
    expect(factors[countryIndex(rich, "dr-congo")]?.ppIncome).toBe(1);
  });

  it("running cost: every tier's running cost shrinks by the amount, down to the floor", () => {
    const w = treeWorld([{ type: "runningCostReduction", amount: 0.2 }]);
    const index = countryIndex(w, ANCHOR);
    for (const tier of ["amateur", "semi-pro", "minor-pro", "professional"] as const) {
      const plain = runningCostPerQuarter(w, index, tier, []);
      expect(runningCostPerQuarter(w, index, tier, [TEST_NODE]) / plain).toBeCloseTo(0.8, 12);
    }
    const stacked = treeWorld([
      { type: "runningCostReduction", amount: 0.9 },
      { type: "runningCostReduction", amount: 0.9 },
    ]);
    expect(
      runningCostPerQuarter(stacked, index, "professional", [TEST_NODE]) /
        runningCostPerQuarter(stacked, index, "professional", []),
    ).toBeCloseTo(stacked.growthTree.limits.minFactor, 12);
  });

  it("countermove resistance: a rival's media blitz boost there shrinks by the amount", () => {
    const w = withConfig(treeWorld([{ type: "countermoveResistance", amount: 0.4 }]), (config) => {
      config.dynamics.noise = 0;
      config.dynamics.player.hardcoreConversionRate = 0;
      config.poaching.rate = 0;
      config.turnover.annualRate = 0;
      config.rivalAI.movesPerQuarter = 0;
    });
    const rivalIndex = 1;
    // The rival has lost every casual fan there, so it converts with no churn to net against.
    const base = withCountry(createCampaign(w, setupFor(1, ANCHOR)), w, ANCHOR, (c) => ({
      ...c,
      fans: c.fans.map((f, i) => (i === rivalIndex ? { ...f, casual: 0 } : f)),
    }));
    const blitz: ActiveCountermove = { kind: "mediaBlitz", sportId: RIVAL, endQuarter: 99 };
    const blitzed = withCountry(base, w, ANCHOR, (c) => ({ ...c, countermoves: [blitz] }));
    const plain = change(w, base, ANCHOR, rivalIndex).casual;
    const boost = w.config.rivalAI.countermoves.mediaBlitz.casualConversionBoost;
    expect(plain).toBeGreaterThan(10_000);
    expect(change(w, blitzed, ANCHOR, rivalIndex).casual / plain).toBeCloseTo(1 + boost, 3);
    expect(change(w, owning(blitzed), ANCHOR, rivalIndex).casual / plain).toBeCloseTo(
      1 + boost * 0.6,
      3,
    );
    // Without a countermove the node changes nothing for the rival.
    expect(change(w, owning(base), ANCHOR, rivalIndex)).toStrictEqual(
      change(w, base, ANCHOR, rivalIndex),
    );
  });

  it("countermove resistance: a sponsor lockout cuts less, and a broadcast deal leaves part of media reach open", () => {
    const w = treeWorld([{ type: "countermoveResistance", amount: 0.4 }]);
    const effect = growthFactors(w, [TEST_NODE])[0]?.countermoveEffect ?? 1;
    expect(effect).toBeCloseTo(0.6, 12);
    const lockout: ActiveCountermove = { kind: "sponsorLockout", sportId: RIVAL, endQuarter: 99 };
    const cut = w.config.rivalAI.countermoves.sponsorLockout.mediaRevenueCut;
    expect(mediaRevenueFactor({ countermoves: [lockout] }, w.config, effect)).toBeCloseTo(
      1 - cut * 0.6,
      12,
    );

    const targetIndex = w.inbound.findIndex((links) => links.some((l) => l.media > 0));
    const link = w.inbound[targetIndex]?.find((l) => l.media > 0);
    const source = w.countries[link?.source ?? -1]?.id;
    const dealIn = w.countries[targetIndex]?.id;
    if (!source || !dealIn) throw new Error("content has no media reach link");
    const base = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, source, 5e6, 5e5);
    const deal: ActiveCountermove = { kind: "broadcastDeal", sportId: RIVAL, endQuarter: 99 };
    const dealt = withCountry(base, w, dealIn, (c) => ({ ...c, countermoves: [deal] }));
    const open = computeExposure(base, w)[targetIndex]?.media ?? 0;
    expect(open).toBeGreaterThan(0);
    expect(computeExposure(dealt, w)[targetIndex]?.media).toBe(0);
    expect(computeExposure(owning(dealt), w)[targetIndex]?.media).toBeCloseTo(open * 0.4, 12);
  });
});

describe("conditions apply only where the country attribute matches", () => {
  it("a climate condition: the node acts in cold countries and nowhere else", () => {
    const w = treeWorld([
      {
        type: "spreadChannel",
        channel: "proximity",
        amount: 0.1,
        conditions: { climate: { temperate: -0.1, tropical: -0.1, arid: -0.1 } },
      },
    ]);
    const factors = growthFactors(w, [TEST_NODE]);
    w.countries.forEach((country, i) => {
      expect(factors[i]?.proximity, country.id).toBeCloseTo(
        country.climate === "cold" ? 1.1 : 1,
        12,
      );
    });
    // Measured on exposure: cold Czechia gains, temperate Italy does not (both border the anchor).
    const state = withPlayerFans(createCampaign(w, setupFor(1, ANCHOR)), w, ANCHOR, 2e6, 2e5);
    for (const [id, expected] of [
      ["czechia", 1.1],
      ["italy", 1],
    ] as const) {
      const i = countryIndex(w, id);
      const plain = computeExposure(state, w)[i]?.proximity ?? 0;
      expect(plain).toBeGreaterThan(0);
      expect((computeExposure(owning(state), w)[i]?.proximity ?? 0) / plain).toBeCloseTo(
        expected,
        12,
      );
    }
  });

  it("a numeric condition scales with the attribute, and never flips the effect's sign", () => {
    const w = treeWorld([
      { type: "runningCostReduction", amount: 0.1, conditions: { wealth: 0.1 } },
      { type: "casualConversion", amount: -0.1, conditions: { wealth: -0.3 } },
    ]);
    const factors = growthFactors(w, [TEST_NODE]);
    w.derived.forEach((attributes, i) => {
      const id = w.countries[i]?.id;
      const at = attributes.position.wealth;
      // 0.1 + 0.1 × wealth position, never below zero
      expect(factors[i]?.runningCost, id).toBeCloseTo(1 - Math.max(0, 0.1 + 0.1 * at), 12);
      // −0.1 − 0.3 × wealth position, which may not turn into a bonus
      expect(factors[i]?.casualConversion, id).toBeCloseTo(1 + Math.min(0, -0.1 - 0.3 * at), 12);
    });
    const poor = w.derived.findIndex((a) => a.position.wealth < -1 / 3);
    const rich = w.derived.findIndex((a) => a.position.wealth > 0);
    expect(factors[poor]?.casualConversion).toBe(1);
    expect(factors[rich]?.casualConversion).toBeLessThan(1);
  });
});

describe("investing in the growth tracks (GDD v1.44)", () => {
  const start = createCampaign(world, setupFor(1));
  const atTier = (state: GameState, tier: number, peak = tier): GameState => ({
    ...state,
    ppTier: tier,
    tierTrack: { ...state.tierTrack, peakTier: peak },
  });
  const quarters = (id: string) =>
    world.growthTree.nodes.find((node) => node.id === id)?.quarters ?? Number.NaN;
  const dials = (grassroots: number, media: number, institutions = 0, culture = 0) => ({
    grassroots,
    media,
    institutions,
    culture,
  });
  /** Enough Grassroots investment to reach the gear fork, plus `extra`. */
  const toFork = (state: GameState, extra = 0) =>
    investUnits(
      state,
      world,
      "grassroots",
      ["backyard-clinics", "weekend-leagues", "word-of-mouth", "cheap-gear"]
        .map(quarters)
        .reduce((sum, q) => sum + q, 0) + extra,
    );

  it("the dials are whole percents for every track adding up to 100, and cost nothing", () => {
    const set = applyAction(start, world, { type: "setDials", dials: dials(70, 30) });
    expect(set.growth.grassroots.dial).toBe(70);
    expect(set.growth.media.dial).toBe(30);
    expect(checkInvariants(set, world)).toEqual([]);
    expect(checkAction(start, world, { type: "setDials", dials: dials(70, 20) })).toMatch(/100/);
    expect(checkAction(start, world, { type: "setDials", dials: dials(70.5, 29.5) })).toMatch(
      /whole percent/,
    );
    expect(set.federation).toStrictEqual(start.federation);
  });

  it("income is split by the dials across all four tracks from tier 1 (GDD v1.54)", () => {
    const tier2 = applyAction(start, world, { type: "setDials", dials: dials(60, 40) });
    const ten = priceIncome(tier2, world) * 10;
    const split = investIncome(tier2, world, ten);
    expect(split.growth.grassroots.units).toBeCloseTo(6, 9);
    expect(split.growth.media.units).toBeCloseTo(4, 9);
    for (const share of Object.values(trackShares(start, world))) expect(share).toBeGreaterThan(0);
  });

  it("a track holds at its tier's last level: 4, then 8, then 12 (GDD v1.54)", () => {
    const forked = toFork(start, 0.5);
    const four = takeSide(forked, world, "cheap-gear");
    expect(heldForTier(four, world, "grassroots")).toBe(2);
    const held = investUnits(four, world, "grassroots", 50);
    expect(held.growthNodes).toStrictEqual(four.growthNodes);
    expect(held.growth.grassroots.sinceLevel).toBe(four.growth.grassroots.sinceLevel);
    expect(held.growth.grassroots.efficiency).toBeCloseTo(
      four.growth.grassroots.efficiency + 50,
      9,
    );
    // The next tier opens the way to level 8's fork and no further.
    const on = investUnits(atTier(held, 2), world, "grassroots", 50);
    expect(on.growth.grassroots.waiting).toBe("where-to-play");
    expect(heldForTier(on, world, "grassroots")).toBeNull();
    expect(levelTier(world, 9)).toBe(3);
  });

  it("a quarter's income is invested, and Prestige never banks", () => {
    const next = stepQuarter(start, world);
    expect("pp" in next).toBe(false);
    for (const track of Object.values(next.growth)) expect(track.units).toBeGreaterThan(0);
  });

  it("a level opens when its threshold is reached, the rest carrying to the next", () => {
    const opened = investUnits(start, world, "grassroots", quarters("backyard-clinics") + 0.3);
    expect(opened.growthNodes).toStrictEqual(["backyard-clinics"]);
    expect(opened.growth.grassroots.sinceLevel).toBeCloseTo(0.3, 9);
    expect(opened.landmarks.at(-1)).toStrictEqual({
      kind: "levelOpened",
      turn: 1,
      quarter: 0,
      nodeId: "backyard-clinics",
    });
    const short = investUnits(start, world, "grassroots", quarters("backyard-clinics") - 0.1);
    expect(short.growthNodes).toStrictEqual([]);
    expect(checkInvariants(opened, world)).toEqual([]);
  });

  it("a fork holds its track until a side is taken; investment still raises efficiency", () => {
    const waiting = toFork(start, 2);
    expect(waiting.growthNodes).toStrictEqual([
      "backyard-clinics",
      "weekend-leagues",
      "word-of-mouth",
    ]);
    expect(waiting.growth.grassroots.waiting).toBe("gear");
    const held = investUnits(waiting, world, "grassroots", 5);
    expect(held.growth.grassroots.sinceLevel).toBe(waiting.growth.grassroots.sinceLevel);
    expect(held.growth.grassroots.efficiency).toBeCloseTo(
      waiting.growth.grassroots.efficiency + 5,
      9,
    );
    expect(held.growthNodes).toStrictEqual(waiting.growthNodes);
  });

  it("the fork's card takes one side for good, and the other is closed", () => {
    const waiting = toFork(start, 1);
    const events = offerForkCards(waiting, world, waiting.events);
    const card = events.pending.find((event) => event.facts.growth?.forkId === "gear");
    expect(card).toBeDefined();
    // A second offer while the card is pending adds nothing.
    expect(offerForkCards(waiting, world, events).pending).toHaveLength(events.pending.length);
    const chosen = applyAction({ ...waiting, events }, world, {
      type: "chooseEvent",
      eventId: card?.id ?? -1,
      choiceId: "second",
    });
    expect(chosen.growthNodes).toContain("premium-gear");
    expect(chosen.growthNodes).not.toContain("cheap-gear");
    expect(chosen.growth.grassroots.waiting).toBeNull();
    expect(levelStatus(chosen, world, "cheap-gear")).toBe("excluded");
    expect(sideBlocker(chosen, world, "cheap-gear")).not.toBeNull();
    // Declining (later) leaves the track waiting; a later turn offers the card again.
    const later = applyAction({ ...waiting, events }, world, {
      type: "chooseEvent",
      eventId: card?.id ?? -1,
      choiceId: "later",
    });
    expect(later.growth.grassroots.waiting).toBe("gear");
  });

  it("a level investment opens is a toast; a side taken on its card is not told again", () => {
    const opened = investUnits(start, world, "grassroots", quarters("backyard-clinics"));
    const recent = opened.landmarks.slice(start.landmarks.length);
    const toasts = offerLevelCards(opened, world, recent, opened.events).pending.filter(
      (event) => event.templateId === "level-opened",
    );
    expect(toasts.map((event) => event.facts.growth)).toStrictEqual([
      { forkId: null, nodeId: "backyard-clinics" },
    ]);
    const waiting = toFork(start, 0);
    const side = takeSide(waiting, world, "cheap-gear");
    const sideLandmarks = side.landmarks.slice(waiting.landmarks.length);
    expect(sideLandmarks.map((l) => l.kind)).toStrictEqual(["levelOpened"]);
    expect(
      offerLevelCards(side, world, sideLandmarks, side.events).pending.filter(
        (event) => event.templateId === "level-opened",
      ),
    ).toHaveLength(0);
  });

  it("efficiency raises the track's rates per unit, at a lower rate after the last level", () => {
    const amount =
      world.growthTree.efficiency.tracks.grassroots?.find((e) => e.type === "casualConversion")
        ?.amount ?? 0;
    expect(amount).toBeGreaterThan(0);
    const index = countryIndex(world, ANCHOR);
    const efficient: GameState = {
      ...start,
      growth: { ...start.growth, grassroots: { ...start.growth.grassroots, efficiency: 10 } },
    };
    expect(growthFactorsAt(world, start, index).casualConversion).toBeCloseTo(1, 9);
    expect(growthFactorsAt(world, efficient, index).casualConversion).toBeCloseTo(
      1 + 10 * amount,
      6,
    );
    const all = world.growthTree.nodes
      .filter((node) => node.category === "grassroots")
      .filter((node) => {
        const fork = world.growthTree.forks.find((f) => f.nodes.includes(node.id));
        return !fork || fork.nodes[0] === node.id;
      })
      .map((node) => node.id);
    const done: GameState = { ...start, growthNodes: all };
    const after = investUnits(done, world, "grassroots", 4);
    expect(after.growth.grassroots.efficiency).toBeCloseTo(
      4 * world.growthTree.efficiency.afterLastLevel,
      9,
    );
    expect(after.growth.grassroots.units).toBeCloseTo(4, 9);
  });

  it("card Prestige goes to the card's own track", () => {
    const pp = priceIncome(start, world) * 3;
    expect(investCardPP(start, world, "season", pp).growth.media.units).toBeCloseTo(3, 9);
    const tier2 = atTier(start, 2);
    expect(investCardPP(tier2, world, "season", pp).growth.media.units).toBeCloseTo(3, 9);
    expect(investCardPP(tier2, world, "sport", pp).growth.grassroots.units).toBeCloseTo(3, 9);
    expect(cardTrack(atTier(start, 3), world, "hall")).toBe("culture");
    expect(cardTrack(atTier(start, 3), world, "business")).toBe("institutions");
  });

  it("a demoted sport keeps its levels, and holds there until the tier is back", () => {
    const four = takeSide(toFork(start, 0.5), world, "cheap-gear");
    const deeper = investUnits(atTier(four, 2), world, "grassroots", quarters("fan-meetups"));
    expect(deeper.growthNodes).toContain("fan-meetups");
    const demoted = atTier(deeper, 1, 2);
    expect(investUnits(demoted, world, "grassroots", 50).growthNodes).toStrictEqual(
      deeper.growthNodes,
    );
  });

  it("the snapshot shows each track's dial, progress and levels, and each level's status", () => {
    const waiting = toFork(start, 0.5);
    const view = snapshot(waiting, world);
    const grassroots = view.growth.find((track) => track.track === "grassroots");
    expect(grassroots).toMatchObject({
      dial: waiting.growth.grassroots.dial,
      open: true,
      levelsOpen: 3,
      waiting: "gear",
      next: ["cheap-gear", "premium-gear"],
    });
    expect(view.growth.find((track) => track.track === "media")).toMatchObject({
      open: true,
      heldForTier: null,
    });
    const byId = (id: string) => view.growthNodes.find((node) => node.nodeId === id);
    expect(view.growthNodes.map((n) => n.nodeId)).toStrictEqual(
      world.growthTree.nodes.map((n) => n.id),
    );
    expect(byId("word-of-mouth")).toMatchObject({ status: "open", level: 3 });
    expect(byId("cheap-gear")).toMatchObject({ status: "waiting", forkId: "gear" });
    expect(byId("fan-meetups")).toMatchObject({
      status: "locked",
      threshold: quarters("fan-meetups"),
    });
    expect(byId("local-radio")?.status).toBe("next");
    expect(byId("fan-meetups")?.unlockTier).toBe(2);
    const preview = byId("fan-meetups")?.preview;
    expect(preview?.markets.length).toBeGreaterThan(0);
  });
});
