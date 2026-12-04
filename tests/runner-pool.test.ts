import { describe, expect, it } from "vitest";
import type { CampaignPlan } from "../src/runner/campaign";
import { DEFAULT_CONTENT_DIR, loadWorldFromDisk } from "../src/runner/content-from-disk";
import { randomGenome } from "../src/runner/genome-arg";
import { planKey, playAll } from "../src/runner/pool";
import { world } from "./helpers";

// Runner tooling (GDD v1.45 topic 7, tech plan 2.36 step 1): campaigns on worker threads give the
// same results as one thread, and the --rivals sweep returns a left-out rival to "other sports".

const plans: CampaignPlan[] = [1, 2].map((seed) => ({
  seed,
  anchorCountryId: "portugal",
  genome: randomGenome(seed),
  genomeLabel: `random:${seed}`,
  bot: "builder",
  turns: 6,
}));

describe("the campaign pool", () => {
  it("plays the same campaigns on worker threads as in this thread", async () => {
    const settings = { contentDir: DEFAULT_CONTENT_DIR };
    const here = await playAll(world, plans, { ...settings, workers: 1 }, () => {});
    const pooled = await playAll(world, plans, { ...settings, workers: 2 }, () => {});
    for (const plan of plans) {
      expect(JSON.stringify(pooled(plan))).toBe(JSON.stringify(here(plan)));
    }
  });

  it("refuses a campaign nobody planned", async () => {
    const play = await playAll(
      world,
      plans.slice(0, 1),
      { contentDir: DEFAULT_CONTENT_DIR, workers: 1 },
      () => {},
    );
    expect(() => play(plans[1] as CampaignPlan)).toThrow(/not planned/);
    expect(planKey(plans[0] as CampaignPlan)).toBe(planKey({ ...(plans[0] as CampaignPlan) }));
  });
});

describe("the rival sweep", () => {
  it("returns a left-out rival's hardcore fans to other sports and drops its casual fans", () => {
    const soccerOnly = loadWorldFromDisk(DEFAULT_CONTENT_DIR, ["soccer"]);
    expect(soccerOnly.rivals.map((rival) => rival.id)).toEqual(["soccer"]);
    expect(soccerOnly.config.rivalAI.tournaments.map((t) => t.sportId)).toEqual(["soccer"]);
    const at = (w: typeof world) => w.countries.findIndex((country) => country.id === "india");
    const india = world.countries[at(world)];
    const cricket = india?.startingRivalFans.cricket?.hardcore ?? 0;
    expect(cricket).toBeGreaterThan(0);
    expect(soccerOnly.countries[at(soccerOnly)]?.startingRivalFans.cricket).toBeUndefined();
    expect(soccerOnly.derived[at(soccerOnly)]?.otherHardcoreShare).toBeCloseTo(
      (world.derived[at(world)]?.otherHardcoreShare ?? 0) + cricket,
      6,
    );
  });

  it("rejects an unknown rival", () => {
    expect(() => loadWorldFromDisk(DEFAULT_CONTENT_DIR, ["soccer", "quidditch"])).toThrow(
      /unknown rival/,
    );
  });
});
