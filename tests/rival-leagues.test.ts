import { describe, expect, it } from "vitest";
import {
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  type LeagueTierId,
  qualifiedTier,
  type RivalLeague,
  runTurns,
  serializeSave,
  stepRivalLeague,
  stepRivalLeagues,
} from "../src/sim";
import { countryIndex, setupFor, world } from "./helpers";

// Rival leagues (GDD v1.50, build plan 2.41 step 1): where they stand, what breaks one, how it
// comes back, and that nothing reads them yet.

const settings = world.config.rivalLeagues;
const start = createCampaign(world, setupFor(4, "nigeria"));

function leagueOf(state: GameState, countryId: string, sportId: string): RivalLeague {
  const league = state.rivalLeagues.find((l) => l.countryId === countryId && l.sportId === sportId);
  if (!league) throw new Error(`no ${sportId} league in ${countryId}`);
  return league;
}
const england = leagueOf(start, "england", "soccer");

/** Plays one league for `quarters` on an income that changes by `rate` a year. */
function play(league: RivalLeague, income: number, rate: number, quarters: number) {
  let current = league;
  const told: { kind: string; quarter: number }[] = [];
  for (let q = 1; q <= quarters; q += 1) {
    const now = income * (1 + rate) ** (q / 4);
    const step = stepRivalLeague(current, now, league.tier, world, q, q);
    if (step.landmark) told.push({ kind: step.landmark.kind, quarter: q });
    current = step.league;
  }
  return { league: current, told };
}

describe("rival leagues", () => {
  it("start Healthy at rest, at the tier their fans qualify for", () => {
    expect(start.rivalLeagues.length).toBeGreaterThan(500);
    expect(england.tier).toBe("elite");
    for (const league of start.rivalLeagues) {
      const index = countryIndex(world, league.countryId);
      const fans = start.countries[index]?.fans.find((f) => f.sportId === league.sportId);
      expect(league.health).toBe("healthy");
      expect(league.tier).toBe(qualifiedTier(world, index, fans?.hardcore ?? 0));
    }
    // Steady income leaves a league where it is, for 85 years.
    const steady = play(england, england.peakIncome, 0, 340);
    expect(steady.told).toEqual([]);
    expect(steady.league.cost).toBeCloseTo(england.cost, 0);
  });

  it("breaks on a fast decline, not on a slow one, with warning first", () => {
    expect(play(england, england.peakIncome, -0.005, 340).told).toEqual([]);
    const fast = play(england, england.peakIncome, -0.05, 200).told;
    expect(fast[0]?.kind).toBe("rivalLeagueTroubled");
    expect(fast[1]?.kind).toBe("rivalLeagueCollapsed");
  });

  it("collapses one tier down with costs it can pay, and never folds", () => {
    const broke = { ...england, health: "near-collapse" as const, cash: 0 };
    const income = england.peakIncome * 0.5;
    const { league, landmark } = stepRivalLeague(broke, income, "elite", world, 9, 9);
    expect(landmark).toMatchObject({
      kind: "rivalLeagueCollapsed",
      from: "elite",
      to: "professional",
    });
    expect(league).toMatchObject({ tier: "professional", health: "healthy" });
    expect(league.cost).toBeLessThan(income);
    expect(league.peakIncome).toBe(england.peakIncome);
    const bottom = stepRivalLeague({ ...broke, tier: "amateur" }, income, null, world, 9, 9);
    expect(bottom.league.tier).toBe("amateur");
  });

  it("climbs back once Healthy long enough, if the fans are there", () => {
    const fallen: RivalLeague = {
      ...england,
      tier: "professional",
      healthySince: 0,
      fell: { tier: "elite", quarter: 0 },
    };
    const at = (quarter: number, qualified: LeagueTierId) =>
      stepRivalLeague(fallen, england.peakIncome, qualified, world, quarter, quarter);
    expect(at(settings.climbQuarters - 1, "elite").landmark).toBeNull();
    expect(at(settings.climbQuarters, "professional").landmark).toBeNull();
    const back = at(settings.climbQuarters, "elite");
    expect(back.landmark).toMatchObject({ kind: "rivalLeagueReturned", tier: "elite" });
    expect(back.league).toMatchObject({ tier: "elite", fell: null });
  });

  it("forms an Amateur league where a rival grows into one", () => {
    const without = { ...start, rivalLeagues: start.rivalLeagues.filter((l) => l !== england) };
    const { leagues } = stepRivalLeagues(without, start.countries, world, 1);
    expect(leagues).toHaveLength(start.rivalLeagues.length);
    expect(leagues.find((l) => l.countryId === "england" && l.sportId === "soccer")?.tier).toBe(
      "amateur",
    );
  });

  it("saves and loads, starts afresh for an older save, and changes nothing else", () => {
    const played = runTurns(start, world, 6);
    expect(checkInvariants(played, world)).toEqual([]);
    const text = serializeSave(played);
    expect(serializeSave(deserializeSave(text, world))).toBe(text);

    const { rivalLeagues: _gone, ...older } = played;
    const loaded = deserializeSave(JSON.stringify({ ...JSON.parse(text), state: older }), world);
    expect(loaded.rivalLeagues.length).toBeGreaterThan(500);
    expect(loaded.rivalLeagues.every((l) => l.health === "healthy")).toBe(true);

    // No rule reads them yet: a world whose rivals' leagues are all broken plays the same.
    const broken = {
      ...played,
      rivalLeagues: played.rivalLeagues.map((l) => ({ ...l, cash: -1 })),
    };
    const [a, b] = [endTurn(played, world), endTurn(broken, world)];
    expect(b.countries).toEqual(a.countries);
    expect(b.rivals).toEqual(a.rivals);
    expect(b.rng).toEqual(a.rng);
  });
});
