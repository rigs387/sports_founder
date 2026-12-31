import { describe, expect, it } from "vitest";
import {
  applyAction,
  awaitsLeague,
  budgetSnapshot,
  carryPrice,
  checkAction,
  checkInvariants,
  createCampaign,
  evaluateLeagues,
  formationThreshold,
  type GameState,
  type LeagueTierId,
  leagueFoundingPrice,
  marketPrice,
  newLeague,
  offerEvents,
  PLAYER_INDEX,
  runningCostPerQuarter,
  stepBudget,
} from "../src/sim";
import { countryIndex, funded, setupFor, world } from "./helpers";

// The fund's budget (GDD v1.53, tech plan 2.45): prices, founding and carrying leagues, the order,
// the world program, the savings limit and what goes first when money is short.

const { federation } = world.config;
const at = (id: string) => countryIndex(world, id);
const none: number[] = new Array(world.countries.length).fill(0);
/** `amount` of dues this quarter, all from the anchor. */
const dues = (amount: number) => none.map((_, i) => (i === at("brazil") ? amount : 0));
const start = createCampaign(world, setupFor(3, "brazil"));

/** Countries with exactly the hardcore fans for a league, and no league. */
function ready(state: GameState, ids: string[], times = 1): GameState {
  return {
    ...state,
    countries: state.countries.map((country, i) =>
      ids.includes(country.countryId)
        ? {
            ...country,
            league: null,
            fans: country.fans.map((fans, sport) =>
              sport === PLAYER_INDEX
                ? { ...fans, hardcore: formationThreshold(world, i, state) * times }
                : fans,
            ),
          }
        : country,
    ),
  };
}

function withLeague(state: GameState, id: string, tier: LeagueTierId = "amateur"): GameState {
  return {
    ...state,
    countries: state.countries.map((country, i) =>
      country.countryId === id
        ? {
            ...country,
            league: {
              ...newLeague(world, i, 0, country.fans[PLAYER_INDEX]?.hardcore ?? 0, []),
              tier,
            },
          }
        : country,
    ),
  };
}

const leagueIn = (state: GameState, id: string) => state.countries[at(id)]?.league ?? null;
const hardcoreIn = (state: GameState, id: string) =>
  state.countries[at(id)]?.fans[PLAYER_INDEX]?.hardcore ?? 0;

describe("the fund's budget (GDD v1.53)", () => {
  it("a price follows the league that is there now", () => {
    const pro = withLeague(start, "chile", "professional");
    expect(marketPrice(start, world, at("chile"), 2)).toBeCloseTo(
      2 * runningCostPerQuarter(world, at("chile"), "amateur", []),
    );
    expect(marketPrice(pro, world, at("chile"), 2)).toBeCloseTo(
      2 * runningCostPerQuarter(world, at("chile"), "professional", []),
    );
  });

  it("founds waiting leagues in order while the money lasts; the rest lose hardcore fans", () => {
    const waiting = ready(start, ["chile", "france"], 100);
    const cheap = leagueFoundingPrice(world, at("chile"));
    expect(leagueFoundingPrice(world, at("france"))).toBeGreaterThan(cheap);
    const paid = { ...waiting, budget: { ...waiting.budget, leagueCash: cheap } };
    const byPrice = applyAction(paid, world, { type: "setLeagueOrder", order: "cheapest" });
    const next = stepBudget(byPrice, world, none);
    expect(leagueIn(next, "chile")?.tier).toBe("amateur");
    expect(leagueIn(next, "france")).toBeNull();
    expect(hardcoreIn(next, "france")).toBe(
      hardcoreIn(waiting, "france") -
        Math.floor(hardcoreIn(waiting, "france") * federation.support.waitingLoss),
    );
    expect(next.budget.leagueCash).toBeCloseTo(0);
    expect(checkInvariants(next, world)).toEqual([]);
    // A pinned country goes first, so nobody is founded until its price is there.
    const pinned = applyAction(byPrice, world, {
      type: "pinLeague",
      countryId: "france",
      pinned: true,
    });
    expect(budgetSnapshot(pinned, world).waiting[0]?.countryId).toBe("france");
    expect(leagueIn(stepBudget(pinned, world, none), "chile")).toBeNull();
    expect(
      checkAction(pinned, world, { type: "pinLeague", countryId: "france", pinned: true }),
    ).toMatch(/already pinned/);
  });

  it("the player can found a waiting league at once from the fund's cash", () => {
    const waiting = ready(start, ["chile"]);
    const price = leagueFoundingPrice(world, at("chile"));
    const action = { type: "foundLeague", countryId: "chile" } as const;
    expect(checkAction(funded(waiting, price - 0.01), world, action)).toMatch(/cannot pay/);
    expect(checkAction(funded(start, 1e9), world, action)).toMatch(/not waiting/);
    const made = applyAction(funded(waiting, price + 5), world, action);
    expect(leagueIn(made, "chile")).not.toBeNull();
    expect(made.federation.cash).toBeCloseTo(5);
    expect(awaitsLeague(made, world, at("chile"))).toBe(false);
  });

  it("carries a young league until it is Professional or at its country's ceiling", () => {
    const young = funded(withLeague(start, "chile"), 1e6);
    const price = carryPrice(world, at("chile"));
    const next = stepBudget(young, world, none);
    expect(next.federation.cash).toBeCloseTo(1e6 - price);
    expect(
      (leagueIn(next, "chile")?.cash ?? 0) - (leagueIn(young, "chile")?.cash ?? 0),
    ).toBeCloseTo(price);
    const grown = funded(withLeague(start, "chile", "professional"), 1e6);
    expect(stepBudget(grown, world, none).federation.cash).toBe(1e6);
    // Tuvalu can never pass Amateur: founded, it costs nothing more.
    const tiny = funded(withLeague(start, "tuvalu"), 1e6);
    expect(stepBudget(tiny, world, none).federation.cash).toBe(1e6);
  });

  it("short of money, the bottom of the order goes unpaid, is told once, and falls a rung a year", () => {
    let state = withLeague(withLeague(start, "chile"), "france");
    state = applyAction(state, world, { type: "setLeagueOrder", order: "cheapest" });
    state = stepBudget(funded(state, carryPrice(world, at("chile"))), world, none);
    expect(state.budget.unpaid).toEqual([{ countryId: "france", quarters: 1 }]);
    const cuts = state.landmarks.filter((l) => l.kind === "supportCut");
    expect(cuts).toHaveLength(1);
    const told = offerEvents(state, world, 1).events.pending.filter(
      (e) => e.templateId === "support-cut",
    );
    expect(told.map((e) => e.countryId)).toEqual(["france"]);
    expect(budgetSnapshot(state, world).carried.find((l) => l.countryId === "france")?.unpaid).toBe(
      1,
    );
    const judged = (quarters: number) => {
      const end = {
        ...state,
        budget: { ...state.budget, unpaid: [{ countryId: "france", quarters }] },
      };
      return evaluateLeagues(state, end, world, 1).countries[at("france")]?.league?.health;
    };
    expect(judged(federation.support.rungQuarters - 1)).toBe("healthy");
    expect(judged(federation.support.rungQuarters)).toBe("struggling");
  });

  it("sets aside no more than the waiting leagues cost", () => {
    const state = funded(start, 1e9);
    const ready = {
      ...state,
      countries: state.countries.map((country) =>
        country.countryId === "germany"
          ? {
              ...country,
              fans: country.fans.map((fans, sport) =>
                sport === PLAYER_INDEX ? { ...fans, casual: 5e6, hardcore: 5e6 } : fans,
              ),
            }
          : country,
      ),
    };
    const price = leagueFoundingPrice(
      world,
      world.countries.findIndex((country) => country.id === "germany"),
    );
    const view = budgetSnapshot(ready, world);
    expect(view.leagues.aside).toBeLessThanOrEqual(price);
    const after = stepBudget(ready, world, dues(1e9));
    // Whether or not it formed at once, the rest stayed the player's to spend.
    expect(after.federation.cash + after.budget.leagueCash).toBeGreaterThanOrEqual(1e9 - price);
    expect(after.budget.leagueCash).toBeLessThanOrEqual(price);
  });

  it("the world program costs a share of income from its tier, and drops a level when short", () => {
    const { program } = federation;
    const late: GameState = { ...funded(start, 0), ppTier: program.fromTier };
    const generous = { ...late, budget: { ...late.budget, program: "generous" as const } };
    const income = 1000;
    // The quarter's dues are already in the fund.
    const paid = stepBudget(funded(generous, income), world, dues(income));
    expect(paid.budget.programPaid).toBe("generous");
    expect(paid.budget.programShort).toBe(false);
    expect(paid.federation.cash).toBeCloseTo(income * (1 - program.levels.generous.incomeShare));
    const short = income * program.levels.standard.incomeShare;
    expect(stepBudget(funded(generous, short), world, dues(income)).budget.programPaid).toBe(
      "standard",
    );
    expect(stepBudget(funded(start, income), world, dues(income)).budget.programPaid).toBeNull();
    expect(stepBudget(funded(generous, short), world, dues(income)).budget.programShort).toBe(true);
    const set = { type: "setWorldProgram", level: "bare" } as const;
    expect(checkAction(start, world, set)).toMatch(/has not started/);
    expect(checkAction(late, world, set)).toMatch(/offseason/);
    const open = { ...late, flagship: { ...late.flagship, offseason: true } };
    expect(applyAction(open, world, set).budget.program).toBe("bare");
  });

  it("savings above two years' income go back to the leagues that paid", () => {
    const late: GameState = { ...funded(start, 1e6), ppTier: federation.program.fromTier };
    const income = 1000;
    const next = stepBudget(late, world, dues(income));
    const limit = 4 * federation.savingsYears * income;
    expect(next.federation.cash).toBeCloseTo(limit);
    expect(next.budget.returned).toBeGreaterThan(0);
    expect(
      (leagueIn(next, "brazil")?.cash ?? 0) - (leagueIn(late, "brazil")?.cash ?? 0),
    ).toBeCloseTo(next.budget.returned);
    // No limit before the program's tier.
    expect(stepBudget(funded(start, 1e6), world, dues(income)).federation.cash).toBe(1e6);
  });
});
