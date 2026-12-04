import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../src/renderer/src/i18n/locales/en.json";
import { leadingSports } from "../src/renderer/src/sports/leaders";
import { SPORT_GLYPHS, SPORT_HATCH, SPORT_ORDER } from "../src/renderer/src/sports/palette";
import { coloredSports, spreadLabels } from "../src/renderer/src/standings/chart-layout";
import { createCampaign, snapshot } from "../src/sim";
import { setupFor, world } from "./helpers";

// The eight rivals' UI (GDD v1.45 topic 9): every sport has a color, glyph and hatch; the
// standings chart colors the player and three rivals and keeps its end labels apart; the "#1
// sport" key; the card's dominant rival is the one similarity reads.

const view = snapshot(createCampaign(world, setupFor(1, "united-states")), world);

describe("the eight rivals' UI", () => {
  it("gives every modeled sport a color, a glyph and a hatch, and nothing else", () => {
    const sports = ["player", ...world.rivals.map((rival) => rival.id)];
    expect([...SPORT_ORDER].sort()).toEqual([...sports].sort());
    const css = readFileSync("src/renderer/src/styles.css", "utf8");
    const colors = [...css.matchAll(/--sport-([a-z-]+?): (#[0-9a-f]{6});/g)]
      .map((match) => match[1] ?? "")
      .filter((id) => !id.endsWith("-ink") && id !== "rest");
    // The CSS lists them in the validated order.
    expect(colors).toEqual([...SPORT_ORDER]);
    expect(Object.keys(SPORT_HATCH).sort()).toEqual([...sports].sort());
    expect(new Set(Object.values(SPORT_HATCH)).size).toBe(sports.length);
    // The player's glyph is its emblem; every rival draws its own.
    expect(Object.keys(SPORT_GLYPHS).sort()).toEqual(sports.filter((id) => id !== "player").sort());
  });

  it("colors the player and the top three rivals in the standings chart", () => {
    const colored = coloredSports(view);
    const rivals = view.standings.sports.filter((sport) => sport.sportId !== "player");
    expect([...colored]).toEqual(["player", ...rivals.slice(0, 3).map((sport) => sport.sportId)]);
  });

  it("spreads end labels so none overlap and none leave the chart", () => {
    // The four smallest sports end on nearly the same line, as they did before the fix.
    const ys = [40, 210, 211, 212, 213, 120];
    const placed = spreadLabels(ys, 13, 16, 214);
    const sorted = [...placed].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++)
      expect((sorted[i] ?? 0) - (sorted[i - 1] ?? 0)).toBeGreaterThanOrEqual(13 - 1e-9);
    expect(Math.max(...placed)).toBeLessThanOrEqual(214);
    expect(Math.min(...placed)).toBeGreaterThanOrEqual(16);
    // Labels with room stay where their lines end.
    expect(placed[0]).toBe(40);
    expect(placed[5]).toBe(120);
  });

  it("lists only leading sports in the #1 sport key, most countries first", () => {
    const rows = leadingSports(view);
    const led = view.countries.filter((country) => country.leaderSportId !== null);
    expect(rows.reduce((sum, row) => sum + row.count, 0)).toBe(led.length);
    expect(rows.every((row) => row.count > 0)).toBe(true);
    expect(rows.map((row) => row.count)).toEqual(
      rows.map((row) => row.count).sort((a, b) => b - a),
    );
    for (const row of rows) {
      const standing = view.standings.sports.find((sport) => sport.sportId === row.sportId);
      expect(standing?.numberOne).toBe(row.count);
    }
  });

  it("names the dominant rival as the one with the most hardcore fans", () => {
    for (const id of ["united-states", "canada", "india", "new-zealand"]) {
      const country = view.countries.find((c) => c.countryId === id);
      const rivals = country?.sports.filter((sport) => sport.sportId !== "player") ?? [];
      const most = rivals.reduce((best, sport) => (sport.hardcore > best.hardcore ? sport : best));
      expect(country?.dominantRivalId).toBe(most.sportId);
    }
    expect(view.countries.find((c) => c.countryId === "united-states")?.dominantRivalId).toBe(
      "american-football",
    );
  });

  it("has words for every escalation level and the card's controls", () => {
    expect(Object.keys(en.rivals.levels).sort()).toEqual(
      ["entrenched", "defending", "watching", "none"].sort(),
    );
    expect(en.map.moreRivals).toContain("{{count}}");
  });
});
