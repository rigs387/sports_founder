import { describe, expect, it } from "vitest";
import { withoutReversals } from "../src/runner/content-from-disk";
import {
  causeHolds,
  checkInvariants,
  createCampaign,
  deserializeSave,
  type GameState,
  type ReversalContext,
  reversalCandidates,
  reversalPlaces,
  serializeSave,
  startReversal,
  stepQuarter,
  type World,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// When a reversal starts and which (GDD v1.49, tech plan 2.40 step 2). One anchor, no bot: the
// player is given fans, and the clock is moved to 2040.

const { start, facts } = world.config.reversals;
const FROM = (start.fromYear - world.config.calendar.startYear) * 4;

/** Brazil with `share` of every country as the player's casual fans, `quarter` quarters in. */
function spreadOut(share: number, quarter = FROM, seed = 3): GameState {
  const state = createCampaign(world, setupFor(seed, "brazil"));
  return {
    ...state,
    quarter,
    countries: state.countries.map((country, i) => ({
      ...country,
      fans: country.fans.map((fans, s) =>
        s === 0
          ? { ...fans, casual: Math.floor((world.countries[i]?.population ?? 0) * share) }
          : fans,
      ),
    })),
  };
}

const contextOf = (state: GameState): ReversalContext => ({
  state,
  countries: state.countries,
  championships: state.reversals.championships,
  quarter: state.quarter,
});
const candidates = (state: GameState, w: World = world) =>
  reversalCandidates(contextOf(state), w, state.reversals.running, state.landmarks);
const holds = (state: GameState, cause: Parameters<typeof causeHolds>[0], id: string, sport = "") =>
  causeHolds(cause, contextOf(state), world, countryIndex(world, id), sport || null);

function quarters(state: GameState, count: number, w: World): GameState {
  let current = state;
  for (let q = 0; q < count; q += 1) current = stepQuarter(current, w);
  return current;
}

/** Every quiet quarter starts one if it can. */
const eager = withConfig(world, (config) => {
  config.reversals.start.chancePerQuietYear = 1;
  config.reversals.start.places = [{ fromRatio: 0, running: 1 }];
});

describe("when one starts", () => {
  it("never before 2040, and only with player fans to lose", () => {
    const early = quarters(spreadOut(0.3, FROM - 6), 5, eager);
    expect(early.reversals.running).toEqual([]);
    expect(early.reversals.championships).toEqual([]);
    expect(candidates(spreadOut(0))).toEqual([]);
  });

  it("starts from a fact that holds, one at a time, and never moves the world's random sequence", () => {
    const state = spreadOut(0.3);
    const played = quarters(state, 14, eager);
    expect(played.reversals.running).toHaveLength(1);
    const begun = played.landmarks.find((l) => l.kind === "reversalStarted");
    expect(begun).toMatchObject({
      causeId: played.reversals.running[0]?.causeId,
      countryId: played.reversals.running[0]?.countryId,
      quarter: played.reversals.quietSince,
    });
    expect(quarters(state, 14, eager)).toStrictEqual(played);
    expect(played.rng).toEqual(quarters(state, 14, withoutReversals(world)).rng);
    expect(checkInvariants(played, world)).toEqual([]);
  });

  it("the chance rises with each quiet year", () => {
    // A roll a quarter of a quiet year in is far less likely to fall than one five years in.
    const settled = withConfig(world, (config) => {
      config.reversals.start.chancePerQuietYear = 0.2;
    });
    const starts = (quarter: number) =>
      Array.from({ length: 24 }, (_, seed) => {
        const state = spreadOut(0.3, quarter, seed + 1);
        return stepQuarter(state, settled).reversals.running.length;
      }).reduce((sum, n) => sum + n, 0);
    expect(starts(FROM + 20)).toBeGreaterThan(starts(FROM));
  });

  it("leaves room for more the closer the player is to #1", () => {
    const places = [0.001, 0.2, 0.9].map((share) => reversalPlaces(spreadOut(share), world));
    expect(places[0]).toBe(1);
    expect(places[2]).toBe(3);
    expect(places[1]).toBeGreaterThanOrEqual(places[0] ?? 0);
  });
});

describe("what may start", () => {
  const state = spreadOut(0.3);

  it("only true facts: a sport's star needs a country that follows it", () => {
    expect(holds(state, "generational-star", "japan", "baseball")).toBe(true);
    expect(holds(state, "generational-star", "france", "baseball")).toBe(false);
    expect(holds(state, "hit-series", "japan", "baseball")).toBe(true);
    // Nobody but the anchor has a league yet.
    expect(holds(state, "parents-sport", "japan")).toBe(false);
    expect(holds(state, "schools-choose-another", "japan", "baseball")).toBe(false);
    expect(holds(state, "ignored-small-countries", "chile")).toBe(false);
  });

  it("a league's age, a youth program and a focus slot decide the causes of its own making", () => {
    const league = state.countries[countryIndex(world, "brazil")]?.league;
    if (!league) throw new Error("the anchor has a league");
    const withLeague = (change: Partial<typeof league>, focus = state.focus): GameState => ({
      ...state,
      focus,
      countries: state.countries.map((c) =>
        c.countryId === "chile" ? { ...c, league: { ...league, ...change } } : c,
      ),
    });
    const old = withLeague({ formedQuarter: FROM - facts.parentsSport.minLeagueQuarters });
    // Leagues cannot be that old in 2040, so the rule is read at the same quarter offset.
    expect(holds(old, "parents-sport", "chile")).toBe(true);
    expect(holds(withLeague({ formedQuarter: FROM - 4 }), "parents-sport", "chile")).toBe(false);
    expect(holds(old, "schools-choose-another", "chile", "soccer")).toBe(true);
    const taught = withLeague({ youth: { level: 1, building: null, opened: [1] } });
    expect(holds(taught, "schools-choose-another", "chile", "soccer")).toBe(false);
    expect(holds(old, "ignored-small-countries", "chile")).toBe(true);
    expect(holds(withLeague({}, ["chile"]), "ignored-small-countries", "chile")).toBe(false);
  });

  it("a rival's hosting, a shorter game and a shared calendar each need their facts", () => {
    const edition = {
      sportId: "baseball",
      quarter: FROM,
      hostId: "japan",
      championId: "south-korea",
      runnerUpId: "japan",
      underdogId: null,
    };
    const hosted = (championId: string): GameState => ({
      ...state,
      reversals: { ...state.reversals, championships: [{ ...edition, championId }] },
    });
    expect(holds(hosted("south-korea"), "host-country", "japan", "baseball")).toBe(true);
    // A host who won has the better story, and it is told once.
    expect(holds(hosted("japan"), "host-country", "japan", "baseball")).toBe(false);
    const withLength = (matchLength: "short" | "long"): GameState => ({
      ...state,
      rivals: state.rivals.map((r) => ({ ...r, genome: { ...r.genome, matchLength } })),
    });
    expect(holds(withLength("long"), "short-format", "india", "cricket")).toBe(true);
    expect(holds(withLength("short"), "short-format", "india", "cricket")).toBe(false);
    // Told about the bigger of two big rivals, never the smaller.
    const big = ["soccer", "basketball"].map((id) => state.sports.findIndex((s) => s.id === id));
    const people = world.countries[countryIndex(world, "spain")]?.population ?? 0;
    const shares = (other: number): GameState => ({
      ...state,
      countries: state.countries.map((c) =>
        c.countryId === "spain"
          ? {
              ...c,
              fans: c.fans.map((f, s) => ({
                ...f,
                casual: s === big[0] ? people * 0.4 : s === big[1] ? people * other : 0,
                hardcore: 0,
              })),
            }
          : c,
      ),
    });
    expect(holds(shares(0.3), "shared-season", "spain", "soccer")).toBe(true);
    expect(holds(shares(0.3), "shared-season", "spain", "basketball")).toBe(false);
    expect(holds(shares(0.05), "shared-season", "spain", "soccer")).toBe(false);
  });

  it("one winner and too many matches are read from the flagship's recorded seasons", () => {
    const league = state.countries[countryIndex(world, "brazil")]?.league;
    if (!league) throw new Error("the anchor has a league");
    const row = { clubId: 1, played: 0, won: 0, drawn: 0, lost: 0 };
    const seasons = (champions: number[], played: number): GameState => ({
      ...state,
      countries: state.countries.map((c) =>
        c.countryId === "chile" ? { ...c, league: { ...league, tier: "professional" } } : c,
      ),
      flagship: {
        ...state.flagship,
        seasons: champions.map((championId) => ({
          championId,
          standings: [{ ...row, played }],
        })) as unknown as GameState["flagship"]["seasons"],
      },
    });
    const { titles, seasons: window } = facts.oneWinner;
    const others = Array.from({ length: window - titles }, (_, i) => i + 10);
    const dynasty = [...others, ...Array<number>(titles).fill(1)];
    const { minMatches } = facts.manyMatches;
    expect(holds(seasons(dynasty, 10), "one-winner", "chile")).toBe(true);
    expect(holds(seasons([20, ...others, 1, 1], 10), "one-winner", "chile")).toBe(false);
    // Never at the seat: there they are proud of it.
    expect(holds(seasons(dynasty, 10), "one-winner", "brazil")).toBe(false);
    expect(holds(seasons([1], minMatches), "too-many-matches", "chile")).toBe(true);
    expect(holds(seasons([1], minMatches - 1), "too-many-matches", "chile")).toBe(false);
    expect(holds(state, "too-many-matches", "chile")).toBe(false);
  });

  it("heat, crowded cities and an old game follow the sport's own rules and the country", () => {
    const played = (change: Partial<GameState["genome"]>): GameState => ({
      ...state,
      genome: { ...state.genome, ...change },
    });
    expect(holds(played({ surface: "grass" }), "hot-summers", "india")).toBe(true);
    expect(holds(played({ surface: "grass" }), "hot-summers", "norway")).toBe(false);
    expect(holds(played({ surface: "indoor" }), "hot-summers", "india")).toBe(false);
    const field = { surface: "grass", footprint: "large" } as const;
    expect(holds(played(field), "no-space", "japan")).toBe(true);
    expect(holds(played(field), "no-space", "india")).toBe(false);
    expect(holds(played({ ...field, footprint: "small" }), "no-space", "japan")).toBe(false);
    const other = state.sports.findIndex((s) => s.kind === "other");
    const revived = (share: number): GameState => ({
      ...state,
      countries: state.countries.map((c, i) => ({
        ...c,
        fans: c.fans.map((f, s) =>
          s === other
            ? {
                ...f,
                casual: 0,
                hardcore: Math.ceil((world.countries[i]?.population ?? 0) * share),
              }
            : f,
        ),
      })),
    });
    expect(holds(revived(facts.folkGame.minOtherShare), "folk-game", "chile")).toBe(true);
    expect(holds(revived(0.01), "folk-game", "chile")).toBe(false);
  });

  it("a home win and an underdog's run need a recorded championship, and a recent one", () => {
    const edition = {
      sportId: "baseball",
      quarter: FROM,
      hostId: "japan",
      championId: "japan",
      runnerUpId: "south-korea",
      underdogId: "south-korea",
    };
    const held: GameState = {
      ...state,
      reversals: { ...state.reversals, championships: [edition] },
    };
    expect(holds(state, "home-championship", "japan", "baseball")).toBe(false);
    expect(holds(held, "home-championship", "japan", "baseball")).toBe(true);
    expect(holds(held, "home-championship", "south-korea", "baseball")).toBe(false);
    expect(holds(held, "underdog-run", "south-korea", "baseball")).toBe(true);
    const later = { ...held, quarter: FROM + facts.championshipQuarters };
    expect(holds(later, "home-championship", "japan", "baseball")).toBe(false);
  });

  it("only where it matters, never where one runs or lately ran, nor the same cause soon", () => {
    const all = candidates(state);
    expect(all.length).toBeGreaterThan(0);
    const total = state.countries.reduce((sum, c) => sum + (c.fans[0]?.casual ?? 0), 0);
    for (const c of all) {
      expect(c.atStake).toBeGreaterThanOrEqual(facts.ignoredSmall.minRegionShare * total);
      const home = state.countries[countryIndex(world, c.countryId)]?.fans[0]?.casual ?? 0;
      expect(home).toBeGreaterThanOrEqual(start.minHomeOfRegion * c.atStake);
    }
    expect(all.map((c) => c.countryId)).toContain("japan");
    const after = candidates(
      startReversal(state, world, {
        causeId: "generational-star",
        sportId: "baseball",
        countryId: "japan",
      }),
    );
    expect(after.map((c) => c.countryId)).not.toContain("japan");
    expect(after.map((c) => c.cause.id)).not.toContain("generational-star");
  });
});

it("draws a host and two finalists for each edition from 2040, and saves them", () => {
  // The first soccer edition after 2040 starts in 2042.
  const state = spreadOut(0.3, (2042 - world.config.calendar.startYear) * 4 - 1);
  const played = quarters(state, 3, withoutReversals(world));
  const soccer = played.reversals.championships.find((e) => e.sportId === "soccer");
  if (!soccer) throw new Error("the 2042 soccer edition must be drawn");
  expect(soccer.championId).not.toBe(soccer.runnerUpId);
  expect([soccer.championId, soccer.runnerUpId, null]).toContain(soccer.underdogId);
  // The spread-out state skipped its yearly records, so only the reversals part is checked here.
  const text = JSON.parse(serializeSave(played));
  text.state.yearly = [];
  const loaded = deserializeSave(JSON.stringify(text), world);
  expect(loaded.reversals).toStrictEqual(played.reversals);
});
