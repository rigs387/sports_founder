import { describe, expect, it } from "vitest";
import { withoutSwings } from "../src/runner/content-from-disk";
import {
  applyAction,
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  reversalCurve,
  reversalLength,
  serializeSave,
} from "../src/sim";
import { landmarks } from "../src/sim/records";
import {
  chanceCountry,
  startSwing,
  swingCandidates,
  swingCurve,
  swingFactor,
  swingLength,
  swingOrigin,
  updateSwings,
} from "../src/sim/swings";
import { funded, setupFor, world } from "./helpers";
import { grudgeOf, offerSwing } from "./swing-helpers";

// Rivals that rise and fall (GDD v1.57, build plan 2.49).

const { curve, home } = world.config.swings;
const quiet = withoutSwings(world);
const fresh = createCampaign(quiet, setupFor(3, "france"));
const at = (state: GameState, quarter: number): GameState => ({ ...state, quarter, turn: quarter });
const slump = (state: GameState) =>
  startSwing(
    state,
    world,
    { causeId: "match-fixing", sportId: "soccer", countryId: "germany", star: null },
    0.5,
  );
const chapters = (state: GameState) =>
  state.landmarks.flatMap((l) => (l.kind === "swing" ? [l.facts.chapter] : []));

describe("a boom or slump", () => {
  it("builds, holds and fades", () => {
    expect(swingCurve(-1, world.config)).toBe(0);
    expect(swingCurve(curve.buildQuarters - 1, world.config)).toBe(1);
    expect(swingCurve(curve.buildQuarters + curve.peakQuarters - 1, world.config)).toBe(1);
    expect(swingCurve(swingLength(world.config) - 1, world.config)).toBe(0);
  });

  it("is strongest in its home region and leaves other sports alone", () => {
    const state = at(slump(fresh), curve.buildQuarters);
    const near = swingFactor(state, world, "italy", "soccer");
    const far = swingFactor(state, world, "brazil", "soccer");
    expect(near).toBeLessThan(far);
    expect(far).toBeLessThan(1);
    expect(Math.log(near) / Math.log(far)).toBeCloseTo(home.strength);
    expect(swingFactor(state, world, "italy", "rugby")).toBe(1);
  });

  it("is told at its start, its height and its end, once each, and then the sport rests", () => {
    let state = slump(fresh);
    for (let q = 1; q <= swingLength(world.config) + 2; q += 1)
      state = updateSwings(at(state, q), quiet);
    expect(chapters(state)).toEqual(["start", "height", "over"]);
    expect(state.swings.running).toEqual([]);
    expect(swingCandidates(state, world, false).some((c) => c.sportId === "soccer")).toBe(false);
  });
});

describe("causes", () => {
  it("hold only when their facts do", () => {
    const origin = (cause: Parameters<typeof swingOrigin>[0], sport: string, state = fresh) =>
      swingOrigin(cause, state, world, sport);
    expect(origin("injuries", "rugby")).not.toBe(null);
    expect(origin("injuries", "cricket")).toBe(null);
    expect(origin("legend-gone", "soccer")).toBe(null);
    expect(origin("boom-bust", "soccer")).toBe(null);
    const star = origin("golden-generation", "soccer");
    if (star) expect(fresh.rivalStars.active.map((s) => s.name)).toContain(star.star);
  });
});

describe("a boom that went bust", () => {
  const collapse = (countryId: string) => ({
    ...landmarks.swing(1, 30, countryId, {} as never),
    kind: "rivalLeagueCollapsed" as const,
    sportId: "soccer",
  });
  const ended = (endQuarter: number): GameState => ({
    ...at(fresh, 50),
    landmarks: [collapse("italy"), collapse("spain")] as unknown as GameState["landmarks"],
    swings: {
      ...fresh.swings,
      last: [{ sportId: "soccer", countryId: "italy", boom: true, endQuarter, peakQuarter: 20 }],
    },
  });

  it("waits a year after the boom, and is then the slump to tell", () => {
    const { afterQuarters } = world.config.swings.facts.bust;
    const causes = (endQuarter: number) =>
      swingCandidates(ended(endQuarter), world, false).map((c) => c.causeId);
    expect(causes(50)).not.toContain("boom-bust");
    expect(causes(50 - afterQuarters)).toEqual(["boom-bust"]);
  });
});

describe("over a campaign", () => {
  it("never more than two at once, valid at every turn, and saved exactly", () => {
    const busy = {
      ...world,
      config: {
        ...world.config,
        swings: { ...world.config.swings, fromYear: 2026, chancePerQuarter: 1, restQuarters: 0 },
      },
    };
    let state = createCampaign(busy, setupFor(5, "france"));
    for (let turn = 0; turn < 45 && !state.outcome; turn += 1) {
      state = endTurn(state, busy);
      expect(state.swings.running.length).toBeLessThanOrEqual(2);
    }
    expect(chapters(state)).toContain("over");
    const text = serializeSave(state);
    expect(serializeSave(deserializeSave(text, busy))).toBe(text);
  });
});

describe("going after a slump", () => {
  const target = chanceCountry(fresh, world, "soccer");
  it("is offered where the player has a league", () => expect(target).toBe("france"));

  it("costs money, wins fans there, and makes the rival defend it harder once it is over", () => {
    const { state, eventId } = offerSwing(funded(slump(fresh)), world);
    const chased = applyAction(state, quiet, {
      type: "chooseEvent",
      eventId,
      choiceId: "stadiums",
    });
    expect(chased.swings.running[0]?.chasedIn).toBe("france");
    expect(chased.events.modifiers.some((m) => m.countryId === "france")).toBe(true);
    const left = applyAction(state, quiet, { type: "chooseEvent", eventId, choiceId: "leave" });
    expect(left.swings.running[0]?.chasedIn).toBe(null);
    const length = swingLength(world.config);
    const held = updateSwings(at(chased, length), quiet);
    expect(grudgeOf(held, world)).toBeGreaterThan(1);
    expect(grudgeOf(updateSwings(at(left, length), quiet), world)).toBe(1);
    expect(grudgeOf(at(held, length + world.config.swings.grudge.quarters), world)).toBe(1);
  });
});

describe("a campaign's first reversals", () => {
  it("run at half length with the strength unchanged", () => {
    const { short } = world.config.reversals.start;
    expect(reversalLength(world.config, short.pace)).toBe(
      reversalLength(world.config) * short.pace,
    );
    const peak = (pace: number) =>
      Math.max(...Array.from({ length: 50 }, (_, q) => reversalCurve(q, world.config, pace)));
    expect(peak(short.pace)).toBe(peak(1));
  });
});
