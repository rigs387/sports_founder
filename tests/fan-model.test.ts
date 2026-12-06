// One fan model and the correction (GDD v1.47 topic 1, topic 3 decisions 1-2, build plan 2.38
// step 2): with no player and no trends the real 2026 world rests where it is, and a rival never
// enters a market where it had no 2026 fans.
import { describe, expect, it } from "vitest";
import { createCampaign, stepQuarter } from "../src/sim";
import { campaignSports, fanCorrection } from "../src/sim/fan-model";
import { countryIndex, setupFor, withConfig, withoutPlayer, world } from "./helpers";

const RESTING = ["germany", "india", "united-states", "japan", "new-zealand"];

/** No noise and no world championships: the expected flows alone. */
const still = withConfig(world, (config) => {
  config.dynamics.noise = 0;
  config.rivalAI.tournaments = [];
});

describe("one fan model", () => {
  it("leaves the world at rest with no player and no trends", () => {
    const start = withoutPlayer(createCampaign(still, setupFor(1, "germany")));
    let state = start;
    for (let q = 0; q < 8; q++) state = stepQuarter(state, still);
    for (const id of RESTING) {
      const c = countryIndex(still, id);
      state.countries[c]?.fans.forEach((now, s) => {
        const before = start.countries[c]?.fans[s];
        if (!before) throw new Error(`no sport #${s} in ${id}`);
        // Stochastic rounding moves a few whole fans; anything more is drift.
        const slack = (count: number) => 0.002 * count + 50;
        expect(Math.abs(now.casual - before.casual), `${now.sportId} casual in ${id}`).toBeLessThan(
          slack(before.casual),
        );
        expect(
          Math.abs(now.hardcore - before.hardcore),
          `${now.sportId} hardcore in ${id}`,
        ).toBeLessThan(slack(before.hardcore));
      });
    }
  });

  it("gives a rival no correction, so no entry, where it had no 2026 fans", () => {
    const sports = campaignSports(world);
    const correction = fanCorrection(world);
    let empty = 0;
    world.countries.forEach((country, c) => {
      sports.forEach((sport, s) => {
        if (sport.kind !== "rival") return;
        const k = correction.rivals[c]?.[s];
        if (country.startingRivalFans[sport.id] === undefined) {
          empty += 1;
          expect(k, `${sport.id} in ${country.id}`).toEqual({ casual: 0, hardcore: 0 });
        } else expect(k?.casual ?? -1, `${sport.id} in ${country.id}`).toBeGreaterThanOrEqual(0);
      });
    });
    expect(empty).toBeGreaterThan(0);
  });
});
