import { describe, expect, it } from "vitest";
import { rivalWing, strongestRival } from "../src/renderer/src/almanac/rival-wing";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  createCampaign,
  type GameState,
  isLegend,
  type RivalStar,
  snapshot,
  updateRivalStars,
} from "../src/sim";
import { setupFor, world } from "./helpers";

// The Almanac's Rival sports wing (GDD v1.50 topic 4, build plan 2.41 step 6): what the snapshot
// adds for it (legends, championship MVPs) and what the wing lists for one sport.

const start = createCampaign(world, setupFor(4, "nigeria"));
const first = snapshot(start, world);

/** The stars' own turns alone, forty years with the world standing still. */
let later: GameState = start;
for (let i = 0; i < 160; i += 1)
  later = updateRivalStars({ ...later, quarter: later.quarter + 1 }, world, later.quarter);
const view = snapshot(later, world);

describe("the Rival sports wing", () => {
  it("opens on the rival with the highest world Fandom Score", () => {
    const rivals = first.standings.sports.filter((sport) => sport.sportId !== "player");
    const best = Math.max(...rivals.map((sport) => sport.fandomScore));
    const opened = rivals.find((sport) => sport.sportId === strongestRival(first));
    expect(opened?.fandomScore).toBe(best);
  });

  it("starts with stars and traditions, no legends and no MVPs", () => {
    expect(first.rivalLegends).toEqual([]);
    for (const { id } of world.rivals) {
      const wing = rivalWing(first, id);
      expect(wing.stars).toHaveLength(world.config.rivalStars.places[id] ?? 0);
      expect(wing.kept.length).toBeGreaterThan(0);
      expect(wing.lost).toEqual([]);
      expect(wing.championship?.editions ?? []).toEqual([]);
      const leagues = start.rivalLeagues.filter((league) => league.sportId === id);
      expect(wing.professional).toBe(
        leagues.filter((league) => league.tier === "professional").length,
      );
      expect(wing.minorPro).toBe(leagues.filter((league) => league.tier === "minor-pro").length);
    }
  });

  it("has no championship page for American football and combat sports", () => {
    const without = world.rivals.map((r) => r.id).filter((id) => !rivalWing(view, id).championship);
    expect(without.sort()).toEqual(["american-football", "combat-sports"]);
  });

  it("lists each championship's MVPs, the latest first, and names the year of the next", () => {
    const soccer = rivalWing(view, "soccer").championship;
    expect(rivalWing(first, "soccer").championship?.nextYear).toBe(2026);
    const years = soccer?.editions.map((edition) => edition.year) ?? [];
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(years.at(-1)).toBe(2026);
    expect(soccer?.nextYear).toBe((years[0] ?? 0) + 4);
    // Before the first MVP, the year promised is the year it comes, in every sport.
    for (const { sportId, nextYear } of first.rivalChampionships)
      expect(rivalWing(view, sportId).championship?.editions.at(-1)?.year).toBe(nextYear);
    const everyone = [...later.rivalStars.active, ...later.rivalStars.past];
    for (const { year, championId, mvp } of soccer?.editions ?? []) {
      const star = everyone.find((s) => s.name === mvp && s.sportId === "soccer");
      expect(star?.countryId).toBe(championId);
      expect(star?.mvpYears).toContain(year);
    }
  });

  it("lists every legend with their years and honors, and no star who was not one", () => {
    const legends = later.rivalStars.past.filter((star) => isLegend(star, world));
    expect(legends.length).toBeGreaterThan(0);
    expect(view.rivalLegends.map((star) => star.id)).toEqual(legends.map((s) => s.id).reverse());
    for (const shown of view.rivalLegends) {
      const star = legends.find((s) => s.id === shown.id) as RivalStar;
      expect(shown.toYear).toBe(star.leftYear);
      expect(shown.awards).toBe(star.awardYears.length);
      // The first cast played before the campaign began: no first year is claimed for them.
      expect(shown.fromYear).toBe(star.sinceYear > 2026 ? star.sinceYear : null);
    }
  });

  it("shows no star's skill and no rival money", () => {
    const shown = JSON.stringify([
      view.rivalStars,
      view.rivalLegends,
      view.rivalChampionships,
      view.rivalTraditions,
      view.countries.map((country) => country.rivalLeagues),
    ]);
    expect(shown).not.toMatch(/skill|finalSeason|cash|cost|peakIncome/i);
  });

  it("keeps lost traditions apart, the latest first, each with its reason in words", () => {
    const list = start.rivalTraditions.list.map((t) => ({ ...t }));
    const mine = list.filter((t) => t.sportId === "soccer");
    const [a, b] = mine;
    if (!a || !b) throw new Error("soccer starts with too few traditions");
    a.lost = { quarter: 200, reason: "collapse" };
    b.lost = { quarter: 100, reason: "fans" };
    const state = { ...start, quarter: 200, rivalTraditions: { ...start.rivalTraditions, list } };
    const wing = rivalWing(snapshot(state, world), "soccer");
    expect(wing.lost.map((l) => [l.tradition.id, l.lost.year])).toEqual([
      [a.id, 2075],
      [b.id, 2050],
    ]);
    expect(wing.kept).toHaveLength(mine.length - 2);
    expect(Object.keys(en.rivalTraditions.lost).sort()).toEqual(["collapse", "faded", "fans"]);
  });
});
