import { describe, expect, it } from "vitest";
import { lensView } from "../src/renderer/src/lens/lens";
import { rivalLeagueRows } from "../src/renderer/src/rival-leagues/rows";
import {
  checkInvariants,
  createCampaign,
  deserializeSave,
  type EscalationLevel,
  eventRecordSchema,
  type GameState,
  type Landmark,
  type LeagueTierId,
  landmarks,
  offerRivalNewsCards,
  qualifiedTier,
  type RivalLeague,
  runTurns,
  serializeSave,
  snapshot,
  stepRivalLeague,
  stepRivalLeagues,
  stepRivals,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// Rival leagues (GDD v1.50, build plan 2.41 steps 1 and 2): where they stand, what breaks one, how it
// comes back, and what its trouble does to fans and defense.

const settings = world.config.rivalLeagues;
const start = createCampaign(world, setupFor(4, "nigeria"));

function leagueOf(state: GameState, countryId: string, sportId: string): RivalLeague {
  const league = state.rivalLeagues.find((l) => l.countryId === countryId && l.sportId === sportId);
  if (!league) throw new Error(`no ${sportId} league in ${countryId}`);
  return league;
}
const england = leagueOf(start, "england", "soccer");

/** The start with England's soccer league changed. */
const withLeague = (change: Partial<RivalLeague>): GameState => ({
  ...start,
  rivalLeagues: start.rivalLeagues.map((l) => (l === england ? { ...l, ...change } : l)),
});

/** Soccer Entrenched in Germany and Defending in England, with money for any move. */
const defended = (state: GameState): GameState => ({
  ...state,
  rivals: state.rivals.map((rival) => ({ ...rival, budget: 1e9 })),
  countries: state.countries.map((country) => {
    const level = { germany: "entrenched", england: "defending" }[country.countryId] as
      | EscalationLevel
      | undefined;
    if (!level) return country;
    return {
      ...country,
      defense: country.defense.map((f) => (f.sportId === "soccer" ? { ...f, level } : f)),
    };
  }),
});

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
    expect(england.tier).toBe("professional");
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
    const { league, landmark } = stepRivalLeague(broke, income, "professional", world, 9, 9);
    expect(landmark).toMatchObject({
      kind: "rivalLeagueCollapsed",
      from: "professional",
      to: "minor-pro",
    });
    expect(league).toMatchObject({ tier: "minor-pro", health: "healthy" });
    expect(league.cost).toBeLessThan(income);
    expect(league.peakIncome).toBe(england.peakIncome);
    const bottom = stepRivalLeague({ ...broke, tier: "amateur" }, income, null, world, 9, 9);
    // With nowhere lower to go it is still at its old tier: nothing to come back to.
    expect(bottom.league).toMatchObject({ tier: "amateur", fell: null });
  });

  it("climbs back once Healthy long enough, if the fans are there", () => {
    const fallen: RivalLeague = {
      ...england,
      tier: "minor-pro",
      healthySince: 0,
      fell: { tier: "professional", quarter: 0 },
    };
    const at = (quarter: number, qualified: LeagueTierId) =>
      stepRivalLeague(fallen, england.peakIncome, qualified, world, quarter, quarter);
    expect(at(settings.climbQuarters - 1, "professional").landmark).toBeNull();
    expect(at(settings.climbQuarters, "minor-pro").landmark).toBeNull();
    const back = at(settings.climbQuarters, "professional");
    expect(back.landmark).toMatchObject({ kind: "rivalLeagueReturned", tier: "professional" });
    expect(back.league).toMatchObject({ tier: "professional", fell: null });
  });

  it("forms an Amateur league where a rival grows into one", () => {
    const without = { ...start, rivalLeagues: start.rivalLeagues.filter((l) => l !== england) };
    const { leagues } = stepRivalLeagues(without, start.countries, world, 1);
    expect(leagues).toHaveLength(start.rivalLeagues.length);
    expect(leagues.find((l) => l.countryId === "england" && l.sportId === "soccer")?.tier).toBe(
      "amateur",
    );
  });

  it("saves and loads, and starts afresh for an older save", () => {
    const played = runTurns(start, world, 6);
    expect(checkInvariants(played, world)).toEqual([]);
    const text = serializeSave(played);
    expect(serializeSave(deserializeSave(text, world))).toBe(text);

    const { rivalLeagues: _gone, ...older } = played;
    const loaded = deserializeSave(JSON.stringify({ ...JSON.parse(text), state: older }), world);
    expect(loaded.rivalLeagues.length).toBeGreaterThan(500);
    expect(loaded.rivalLeagues.every((l) => l.health === "healthy")).toBe(true);
  });

  it("turns the rival's own hardcore fans casual at each step down, and nobody else's", () => {
    const index = countryIndex(world, "england");
    const shares = world.config.leagues.health.demotionShare;
    const cases = [
      ["healthy", england.cost, shares.struggling],
      ["struggling", england.cost, shares["near-collapse"]],
      ["near-collapse", 0, shares.collapsed],
    ] as const;
    for (const [health, cash, share] of cases) {
      const state = withLeague({ health, cash, cost: england.cost * 1.5 });
      const step = stepRivalLeagues(state, state.countries, world, 1);
      const before = state.countries[index]?.fans ?? [];
      const after = step.countries[index]?.fans ?? [];
      before.forEach((fans, s) => {
        const lost = fans.sportId === "soccer" ? Math.floor(fans.hardcore * share) : 0;
        expect(after[s]?.hardcore).toBe(fans.hardcore - lost);
        expect(after[s]?.casual).toBe(fans.casual + lost);
      });
      expect(step.countries.filter((c, i) => c !== state.countries[i])).toHaveLength(1);
    }
  });

  it("shows the player its tier, health and lost income, with no money figures", () => {
    const state = withLeague({
      health: "struggling",
      tier: "minor-pro",
      peakIncome: england.peakIncome * 2,
      fell: { tier: "professional", quarter: 0 },
    });
    const shot = snapshot(state, world);
    const league = shot.countries[countryIndex(world, "england")]?.rivalLeagues.find(
      (l) => l.sportId === "soccer",
    );
    expect(league).toEqual({
      sportId: "soccer",
      tier: "minor-pro",
      health: "struggling",
      // One of soccer's Elite leagues in 2026 (GDD v1.56).
      elite: true,
      notice: false,
      incomeChange: expect.closeTo(-0.5, 3),
      peakYear: 2026,
      rebuilding: { tier: "professional", year: 2026 },
    });
    // The Rivals view puts it first; the health lens lists it and colors every country once.
    const rows = rivalLeagueRows(shot);
    expect(rows[0]?.country.countryId).toBe("england");
    expect(rows.every((r) => ["minor-pro", "professional"].includes(r.league.tier))).toBe(true);
    const view = lensView("health", shot, "soccer");
    expect(view.listed).toEqual(["england"]);
    expect(view.fills.get("england")).toBe("struggling");
    expect(view.classes.some((row) => row.id === "watch")).toBe(false);
    expect([...view.counts.values()].reduce((a, b) => a + b, 0)).toBe(world.countries.length);
  });

  it("is news once a year, a collapse before all else, and only while it still holds", () => {
    const told = (state: GameState, recent: Landmark[] = []) =>
      offerRivalNewsCards(state, world, recent, { ...state.events, pending: [] }).pending;
    const base = withLeague({ health: "struggling" });
    const known = (landmarksToTell: Landmark[], quarter = 8): GameState => ({
      ...base,
      quarter,
      countries: base.countries.map((c) => ({
        ...c,
        fans: c.fans.map((f, i) => (i === 0 ? { ...f, casual: 50_000 } : f)),
      })),
      landmarks: landmarksToTell,
    });
    const trouble = landmarks.rivalLeagueTroubled(1, 5, "england", "soccer", "professional");
    const fell = landmarks.rivalLeagueCollapsed(
      1,
      6,
      "germany",
      "soccer",
      "professional",
      "minor-pro",
    );
    const pass = landmarks.sportPassed(1, 8, "rugby", "baseball", 2027);
    const news = told(known([trouble, fell]), [pass]);
    expect(news.map((e) => e.templateId)).toEqual(["rival-league-collapsed", "sport-passed"]);
    expect(news[0]?.facts.rivalNews?.league).toEqual({ tier: "professional", to: "minor-pro" });
    expect(JSON.stringify(eventRecordSchema.parse(news[0]))).toBe(JSON.stringify(news[0]));
    expect(told(known([trouble])).map((e) => e.templateId)).toEqual(["rival-league-troubled"]);
    // Not before the year ends, not when it has passed, and not for small leagues.
    expect(told(known([trouble], 7))).toEqual([]);
    expect(told({ ...known([trouble]), rivalLeagues: start.rivalLeagues })).toEqual([]);
    const small = landmarks.rivalLeagueCollapsed(1, 6, "germany", "rugby", "semi-pro", "amateur");
    expect(told(known([small]))).toEqual([]);
  });

  it("is defended before any other country while cornered, whatever the level", () => {
    // Soccer can buy one move a quarter: Entrenched in Germany, only Defending in England.
    const first = (state: GameState) => {
      const step = stepRivals(defended(state), defended(state).countries, 1, world);
      return step.landmarks.find((l) => l.kind === "rivalCountermove" && l.sportId === "soccer");
    };
    expect(first(start)).toMatchObject({ countryId: "germany" });
    expect(first(withLeague({ health: "struggling" }))).toMatchObject({ countryId: "england" });
  });

  it("buys no business countermoves where its league fell, until it is back", () => {
    const business = withConfig(world, (config) => {
      for (const entry of Object.values(config.rivalAI.preference))
        entry.order = ["broadcastDeal", "sponsorLockout"];
    });
    const inEngland = (state: GameState) => {
      const step = stepRivals(defended(state), defended(state).countries, 1, business);
      return step.landmarks.filter(
        (l) => l.kind === "rivalCountermove" && l.sportId === "soccer" && l.countryId === "england",
      );
    };
    expect(inEngland(withLeague({ health: "struggling" }))).toHaveLength(1);
    const fallen = { tier: "minor-pro", fell: { tier: "professional", quarter: 0 } } as const;
    expect(inEngland(withLeague({ health: "struggling", ...fallen }))).toEqual([]);
  });
});
