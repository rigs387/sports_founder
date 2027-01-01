import { describe, expect, it } from "vitest";
import en from "../src/renderer/src/i18n/locales/en.json";
import { drawName, flagshipSnapshot } from "../src/sim";
import { createRngState, restoreRng } from "../src/sim/rng";
import { clubIds, fresh, withSeason } from "./culture-helpers";
import { world } from "./helpers";

// Press (GDD v1.33, tech plan 2.20 step 3): presentation only.

describe("the season's front page", () => {
  it("leads with a rare story and lists what the season's end brought", () => {
    const base = fresh();
    const [a = 0, b = 0] = clubIds(base).filter((id) => id !== base.identity.foundingClubId);
    // A first title in a European season: the lead is the first title.
    const first = withSeason(base, a, b);
    const page = flagshipSnapshot(first, world).frontPage;
    expect(page?.story).toBe("firstTitle");
    // The same club again, no dynasty yet: an ordinary lead.
    const again = withSeason(first, a, b);
    expect(flagshipSnapshot(again, world).frontPage?.story).toBeNull();
    expect(flagshipSnapshot(base, world).frontPage).toBeNull();
  });
});

describe("headline variants", () => {
  it("every card with variants keeps a base title, and variants run in order", () => {
    const cards = en.events.cards as unknown as Record<string, Record<string, string>>;
    let withVariants = 0;
    for (const [id, card] of Object.entries(cards)) {
      const variants = Object.keys(card).filter((key) => /^title_v\d+$/.test(key));
      if (variants.length === 0) continue;
      withVariants += 1;
      expect(card.title, id).toBeTruthy();
      for (let i = 1; i <= variants.length; i += 1)
        expect(card[`title_v${i}`], `${id} v${i}`).toBeTruthy();
    }
    // Opening day (both cards) and the founder's move joined in GDD v1.54.
    expect(withVariants).toBe(8);
  });
});

describe("names by language (GDD v1.40)", () => {
  it("English-sphere players are named from their region's pool", () => {
    const { pools } = world.names.playerNames;
    for (const [countryId, poolId] of [
      ["united-states", "north-american"],
      ["jamaica", "caribbean"],
    ] as const) {
      const rng = restoreRng(createRngState(7));
      const pool = pools[poolId];
      if (!pool) throw new Error(`No pool ${poolId}`);
      for (let i = 0; i < 5; i += 1) {
        const [given, ...family] = drawName(world, rng, countryId, new Set()).split(" ");
        expect(pool.given).toContain(given);
        expect(pool.family).toContain(family.join(" "));
      }
    }
    // Britain keeps the English pool.
    expect(world.names.playerNames.countries.england).toBeUndefined();
  });
});
