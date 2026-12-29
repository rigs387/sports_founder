/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import {
  barelyReached,
  fitAverages,
  fitBand,
  fitDiscovered,
  fundIncome,
  fundTotals,
  KEY_LENS_IDS,
  leagueProfit,
  lensView,
  namedSources,
  quartersToFull,
  reachFull,
} from "../src/renderer/src/lens/lens";
import { dashes, routePoints } from "../src/renderer/src/map/routes";
import { runBot } from "../src/runner/policy";
import {
  computeExposure,
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  type LeagueState,
  leverMultipliers,
  serializeSave,
  shapeFactors,
  snapshot,
} from "../src/sim";
import { countryIndex, setupFor, world } from "./helpers";

// The map lenses (GDD v1.48, tech plan 2.39): the facts the snapshot carries and what each lens
// makes of them, on one young campaign with leagues, half-full countries and undiscovered fits.

const state = (() => {
  let s: GameState = createCampaign(world, setupFor(4, "nigeria"));
  while (s.turn < 34) s = endTurn(runBot("builder", s, world).state, world);
  return s;
})();
const shot = snapshot(state, world);
const nigeria = countryIndex(world, "nigeria");

const withLeague = (edit: Partial<LeagueState>, base = state): GameState => ({
  ...base,
  countries: base.countries.map((country, i) =>
    i === nigeria && country.league
      ? { ...country, league: { ...country.league, ...edit } }
      : country,
  ),
});
const leagueOf = (s: GameState) => {
  const league = snapshot(s, world).countries[nigeria]?.league;
  if (!league) throw new Error("Nigeria has no league");
  return league;
};

describe("map lenses", () => {
  it("place every country in one row of every key", () => {
    for (const id of KEY_LENS_IDS) {
      const view = lensView(id, shot);
      const rows = new Set(view.classes.map((row) => row.id));
      expect(view.fills.size).toBe(world.countries.length);
      expect([...view.fills.values()].every((fill) => rows.has(fill))).toBe(true);
      expect([...view.counts.values()].reduce((a, b) => a + b, 0)).toBe(world.countries.length);
    }
  });

  it("league health: the reason, the watch and the list", () => {
    const limit = world.config.leagues.health.hardcoreFallingRate;
    const watched = leagueOf(withLeague({ health: "healthy", lastHardcoreRate: -limit * 0.75 }));
    expect(watched.trouble).toMatchObject({ reason: "fans", watch: true });
    const calm = leagueOf(withLeague({ health: "healthy", lastHardcoreRate: -limit * 0.25 }));
    expect(calm.trouble).toMatchObject({ reason: null, watch: false });
    const struggling = withLeague({
      health: "struggling",
      lastFlowPerQuarter: 5,
      lastHardcoreRate: 0.01,
    });
    expect(leagueOf(struggling).trouble).toMatchObject({ reason: "recovering", watch: false });
    const broke = withLeague({ health: "near-collapse", lastFlowPerQuarter: -5 });
    expect(leagueOf(broke).trouble).toMatchObject({ reason: "money", flow: -5 });
    const view = lensView("health", snapshot(broke, world));
    expect(view.listed[0]).toBe("nigeria");
    expect(view.fills.get("nigeria")).toBe("near-collapse");
    expect(view.badges.get("nigeria")?.glyph).toBe("$");
  });

  it("finances: shares of the fund, losses and the savings' fill time", () => {
    const { dues, levy, total } = fundTotals(shot);
    expect(total).toBeCloseTo(dues + levy, 6);
    expect(total).toBeGreaterThan(0);
    const view = lensView("finances", shot);
    // Only the health lens can show a rival's leagues.
    expect(lensView("finances", shot, "soccer")).toEqual(view);
    const pays = (id: string | undefined) => {
      const league = shot.countries.find((c) => c.countryId === id)?.league;
      return league ? fundIncome(league) : 0;
    };
    expect(pays(view.listed[0])).toBeGreaterThanOrEqual(pays(view.listed[1]));
    for (const { countryId, league } of shot.countries) {
      if (!league) continue;
      expect(view.fills.get(countryId) === "loss").toBe(leagueProfit(league) < 0);
      const quarters = quartersToFull(league);
      if (quarters !== null)
        expect(league.cash + quarters * leagueProfit(league)).toBeGreaterThanOrEqual(
          league.reserve,
        );
    }
    // A Healthy league losing money is watched: the two lenses agree.
    for (const { league } of shot.countries)
      if (league?.health === "healthy" && leagueProfit(league) < 0)
        expect(league.trouble.reason).toBe("money");
  });

  it("spread: routes add up to the exposure, and sources and targets mirror each other", () => {
    const exposure = computeExposure(state, world);
    for (const [i, country] of shot.countries.entries()) {
      const { routes, sources, level } = country.spread;
      expect(level).toBeCloseTo((exposure[i]?.total ?? 0) / world.config.exposure.cap, 9);
      expect(level).toBeLessThanOrEqual(1 + 1e-9);
      if (sources.length > 0) {
        const shares = sources.reduce((sum, source) => sum + source.share, 0);
        expect(shares).toBeLessThanOrEqual(1 + 1e-9);
        expect(routes.proximity + routes.language + routes.media).toBeGreaterThan(0);
      }
      expect(sources.every((source) => source.countryId !== country.countryId)).toBe(true);
      expect(namedSources(country).length).toBeLessThanOrEqual(sources.length);
      expect(barelyReached(country) && reachFull(country)).toBe(false);
    }
    const target = shot.countries[nigeria]?.spread.targets[0];
    const fed = shot.countries.find((c) => c.countryId === target?.countryId);
    const back = fed?.spread.sources.find((source) => source.countryId === "nigeria");
    if (back) expect(back).toMatchObject({ route: target?.route, share: target?.share });
    const focused = shot.countries.filter((c) => c.focused).map((c) => c.countryId);
    expect([...lensView("spread", shot).badges.keys()].sort()).toEqual(focused.sort());
  });

  it("affinity: hidden until discovered, and its reasons add up to the lever", () => {
    const view = lensView("affinity", shot);
    for (const country of shot.countries)
      expect(view.fills.get(country.countryId) === "undiscovered").toBe(!fitDiscovered(country));
    const averages = fitAverages(shot);
    for (const id of view.listed) {
      const country = shot.countries.find((c) => c.countryId === id);
      if (!country) throw new Error(id);
      expect(fitDiscovered(country) && country.affinity >= 1.1).toBe(true);
      expect(country.share).toBeLessThan(averages[fitBand(country)] ?? 0);
    }
    const climate = shapeFactors(world, state).climateFit;
    for (const id of ["nigeria", "united-states", "india"]) {
      const i = countryIndex(world, id);
      const sum = (shot.countries[i]?.fitReasons ?? []).reduce((a, r) => a + r.delta, 0);
      expect(1 + sum).toBeCloseTo(leverMultipliers(world, state.genome, i, climate).affinity, 6);
    }
  });

  it("keep the hardcore rate through a save, and read saves from before it", () => {
    const text = serializeSave(state);
    const loaded = deserializeSave(text, world);
    expect(serializeSave(loaded)).toBe(text);
    expect(leagueOf(loaded).trouble).toEqual(leagueOf(state).trouble);
    const older = deserializeSave(text.replace(/"lastHardcoreRate":[^,]+,/g, ""), world);
    expect(older.countries[nigeria]?.league?.lastHardcoreRate).toBeNull();
  });

  it("draw routes from end to end, dashed ones with gaps", () => {
    const points = routePoints([0, 0], [100, 0]);
    expect(points[0]).toEqual([0, 0]);
    expect(points.at(-1)).toEqual([100, 0]);
    const straight = dashes(
      [
        [0, 0],
        [30, 0],
      ],
      7,
      6,
    );
    expect(straight.map((line) => [line[0]?.[0], line.at(-1)?.[0]])).toEqual([
      [0, 7],
      [13, 20],
      [26, 30],
    ]);
  });
});
