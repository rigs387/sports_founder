// Rival against rival (GDD v1.47 topic 2, topic 3.0, build plan 2.38 step 3): rivals escalate
// against each other on ground taken, buy countermoves against each other in their own order,
// reclaim from each other, and copy rules only inside the guardrails.
import { describe, expect, it } from "vitest";
import { RULE_AXES } from "../src/content";
import {
  checkInvariants,
  createCampaign,
  driftSteps,
  type GameState,
  ruleGuard,
  ruleToCopy,
  stepQuarter,
  stepRivals,
  type World,
} from "../src/sim";
import { countryIndex, noTrends, setupFor, withConfig, withoutPlayer, world } from "./helpers";

// New Zealand: rugby leads (25% hardcore), cricket holds 13%, soccer 7%.
const COUNTRY = "new-zealand";
const index = countryIndex(world, COUNTRY);

const quiet = withConfig(noTrends(world), (config) => {
  config.dynamics.noise = 0;
  config.rivalAI.tournaments = [];
});

function start(w: World): GameState {
  return withoutPlayer(createCampaign(w, setupFor(1, "germany")));
}

function sportIndex(state: GameState, id: string): number {
  return state.sports.findIndex((sport) => sport.id === id);
}

/** The state with one sport's hardcore fans in the test country scaled by `factor`. */
function grown(state: GameState, sportId: string, factor: number): GameState {
  const s = sportIndex(state, sportId);
  return {
    ...state,
    countries: state.countries.map((country, c) =>
      c !== index
        ? country
        : {
            ...country,
            fans: country.fans.map((fans, i) =>
              i === s ? { ...fans, hardcore: Math.round(fans.hardcore * factor) } : fans,
            ),
          },
    ),
  };
}

/** One quarter of the rival AI alone, the countries as they stand. */
function rivalQuarter(state: GameState, w: World): GameState {
  const quarter = state.quarter + 1;
  const step = stepRivals(state, state.countries, quarter, w);
  return {
    ...state,
    quarter,
    rivals: step.rivals,
    countries: step.countries,
    landmarks: [...state.landmarks, ...step.landmarks],
  };
}

describe("rival against rival", () => {
  it("left at rest, no rival opens a front against another", () => {
    let state = start(quiet);
    for (let q = 0; q < 8; q += 1) state = stepQuarter(state, quiet);
    expect(state.countries.flatMap((country) => country.contests)).toEqual([]);
    expect(state.landmarks.filter((l) => l.kind.startsWith("contest"))).toEqual([]);
  });

  it("escalates against a rival holding ground above its 2026 level, only while losing fans itself", () => {
    // Rugby up 80% in New Zealand: ground taken above the entrenched line (÷ a small market's
    // value). Cricket has lost a tenth of its fans there; soccer holds its 2026 level.
    let state = grown(grown(start(quiet), "rugby", 1.8), "cricket", 0.9);
    const levels: string[] = [];
    for (let q = 0; q < 12; q += 1) {
      state = rivalQuarter(state, quiet);
      levels.push(
        state.countries[index]?.contests.find(
          (f) => f.sportId === "cricket" && f.targetId === "rugby",
        )?.level ?? "none",
      );
    }
    // One level at a time, after minQuartersAtLevel at each.
    const { minQuartersAtLevel } = quiet.config.rivalAI.escalation;
    expect(levels[minQuartersAtLevel - 2]).toBe("none");
    expect(levels[minQuartersAtLevel - 1]).toBe("watching");
    expect(levels.at(-1)).toBe("entrenched");
    expect(state.landmarks).toContainEqual(
      expect.objectContaining({
        kind: "contestEscalated",
        countryId: COUNTRY,
        sportId: "cricket",
        targetId: "rugby",
        to: "watching",
      }),
    );
    // Soccer is not losing fans here, so it does not press (decided 2026-12-06: no arms races).
    expect(
      state.countries[index]?.contests.find((f) => f.sportId === "soccer" && f.targetId === "rugby")
        ?.level ?? "none",
    ).toBe("none");
    // A rival too small here (under the meaningful share) never climbs.
    expect(
      state.countries[index]?.contests.find(
        (f) => f.sportId === "american-football" && f.targetId === "rugby",
      )?.level ?? "none",
    ).toBe("none");
    // The fronts against the player never moved.
    expect(state.countries[index]?.defense.every((front) => front.level === "none")).toBe(true);
  });

  it("buys countermoves against a rival in its own order, never a lockout or broadcast deal", () => {
    let state = start(quiet);
    state = {
      ...state,
      rivals: state.rivals.map((r) => ({ ...r, budget: 1e9 })),
      countries: state.countries.map((country, c) =>
        c !== index
          ? country
          : {
              ...country,
              contests: [
                {
                  sportId: "cricket",
                  level: "defending" as const,
                  pressure: 0.3,
                  quartersAtLevel: 0,
                  calmQuarters: 0,
                  targetId: "rugby",
                },
              ],
            },
      ),
    };
    state = grown(state, "rugby", 1.3);
    const next = rivalQuarter(state, quiet);
    // Cricket's order: reclaim (needs Entrenched), broadcast deal (the player only), then youth
    // programs.
    expect(quiet.config.rivalAI.preference.cricket?.order.slice(0, 3)).toEqual([
      "reclaim",
      "broadcastDeal",
      "youthPrograms",
    ]);
    const moves = next.landmarks.filter((l) => l.kind === "contestCountermove");
    expect(moves).toEqual([
      expect.objectContaining({ sportId: "cricket", targetId: "rugby", move: "youthPrograms" }),
    ]);
    expect(next.countries[index]?.countermoves).toContainEqual(
      expect.objectContaining({ kind: "youthPrograms", sportId: "cricket", targetId: "rugby" }),
    );
    expect(checkInvariants(next, quiet).filter((p) => !p.includes("anchor has no league"))).toEqual(
      [],
    );
  });

  it("a reclaim against a rival turns the target's hardcore fans into the reclaimer's", () => {
    const still = withConfig(quiet, (config) => {
      config.dynamics.player = {
        casualConversionRate: 0,
        casualChurnRate: 0,
        casualDecayRate: 0,
        hardcoreConversionRate: 0,
      };
      config.poaching.rate = 0;
      config.turnover.annualRate = 0;
      config.rivalAI.movesPerQuarter = 0;
    });
    let state = start(still);
    state = {
      ...state,
      countries: state.countries.map((country, c) =>
        c !== index
          ? country
          : {
              ...country,
              countermoves: [
                { kind: "reclaim" as const, sportId: "cricket", targetId: "rugby", endQuarter: 99 },
              ],
            },
      ),
    };
    const next = stepQuarter(state, still);
    const of = (s: GameState, id: string) => s.countries[index]?.fans[sportIndex(s, id)];
    const population = still.countries[index]?.population ?? 0;
    const floor = Math.ceil(still.config.turnover.floorShare * population);
    const won = Math.round(
      ((of(state, "rugby")?.hardcore ?? 0) - floor) *
        still.config.rivalAI.countermoves.reclaim.sharePerQuarter *
        still.config.rivalAI.contest.effect,
    );
    // Against a rival a reclaim runs at rivalAI.contest.effect of its size.
    expect(won).toBeGreaterThan(1000);
    expect((of(state, "rugby")?.hardcore ?? 0) - (of(next, "rugby")?.hardcore ?? 0)).toBe(won);
    expect((of(next, "cricket")?.hardcore ?? 0) - (of(state, "cricket")?.hardcore ?? 0)).toBe(won);
    // They stay casual about rugby.
    expect((of(next, "rugby")?.casual ?? 0) - (of(state, "rugby")?.casual ?? 0)).toBe(won);
  });
});

describe("rule-copying guardrails (GDD v1.47 topic 3.0)", () => {
  it("never copies a locked trait, a rule more than a step away, or past the changed-trait cap", () => {
    const soccer = ruleGuard(world, "soccer");
    const { maxSteps, maxTraitsChanged } = world.config.rivalAI.countermoves.ruleCopying;
    expect(soccer.locked).toContain("structure");
    // A player genome far from soccer's on every rule trait, and a rival that has already moved
    // as far as it may on some.
    const far = { ...soccer.real };
    for (const axis of RULE_AXES) {
      const options = world.genome.options[axis] as Record<string, unknown>;
      const ids = Object.keys(options);
      far[axis] = ids.find((id) => id !== soccer.real[axis]) as never;
    }
    let copies = 0;
    world.countries.forEach((_country, c) => {
      const copy = ruleToCopy(world, far, soccer.real, c, soccer);
      if (!copy) return;
      copies += 1;
      expect(soccer.locked).not.toContain(copy.axis);
      expect(driftSteps(copy.axis, soccer.real[copy.axis], copy.to, world)).toBeLessThanOrEqual(
        maxSteps,
      );
    });
    expect(copies).toBeGreaterThan(0);
    // At the cap, only copying back toward the real rule is allowed.
    const moved = { ...soccer.real };
    const changed = RULE_AXES.filter((axis) => !soccer.locked.includes(axis)).slice(
      0,
      maxTraitsChanged,
    );
    for (const axis of changed) (moved as Record<string, string>)[axis] = far[axis];
    world.countries.forEach((_country, c) => {
      const copy = ruleToCopy(world, far, moved, c, soccer);
      if (copy) expect(changed).toContain(copy.axis);
    });
  });
});
