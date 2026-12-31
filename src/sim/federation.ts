import { leagueCosts } from "./league-costs";
import { runningCostPerQuarter } from "./leagues";
import type { FederationFlows, FederationState, GameState, World } from "./types";

// The federation fund (GDD v1.44, tech plan 2.35): the sport's governing body's money, in the
// sim's cash unit. It pays for the world (step 2). Its income: every league's dues (a cost line
// in `leagueCosts`, collected in `stepQuarter`) and a share of a played World Championship
// (`playTournament`). How it spends is src/sim/budget.ts. Config `federation`.

/** A fund ledger with nothing in it yet. */
export const NO_FLOWS: Readonly<FederationFlows> = Object.freeze({
  dues: 0,
  championship: 0,
});

/** A new campaign's fund: `seedQuarters` of the anchor's Amateur running cost. */
export function newFederation(world: World, anchorIndex: number): FederationState {
  const seed =
    world.config.federation.seedQuarters * runningCostPerQuarter(world, anchorIndex, "amateur", []);
  return { cash: seed, last: { ...NO_FLOWS } };
}

/** Adds money to the fund, counted in this turn's ledger under `source`. */
export function payFederation(
  federation: FederationState,
  source: keyof FederationFlows,
  amount: number,
): FederationState {
  return {
    cash: federation.cash + amount,
    last: { ...federation.last, [source]: federation.last[source] + amount },
  };
}

// ---- Money prices (GDD v1.44 item 12, tech plan 2.35 step 2) ----------------------------------
// Every price but the growth levels is money. The fund pays for the world, priced by the league it
// finds there (GDD v1.53): quarters of that country's running cost at its league's own tier,
// Amateur where there is none (without the growth tree, so running cost levels never cheapen
// prices). The seat league pays for the flagship: quarters of its own
// running cost. Founding the World Championship is the fund's one project priced in quarters of
// its own income.

/** Who pays a money price: the federation fund or the seat league's cash. */
export type Payer = "fund" | "seat";

/** `quarters` of the running cost of a country's league at its tier: what the fund pays there. */
export function marketPrice(
  state: Pick<GameState, "countries">,
  world: World,
  countryIndex: number,
  quarters: number,
): number {
  const tier = state.countries[countryIndex]?.league?.tier ?? "amateur";
  return quarters * runningCostPerQuarter(world, countryIndex, tier, []);
}

/** `quarters` of a Semi-Pro league's running cost: founding and carrying leagues (GDD v1.53). */
export function supportPrice(world: World, countryIndex: number, quarters: number): number {
  return quarters * runningCostPerQuarter(world, countryIndex, "semi-pro", []);
}

function seatIndex(state: Pick<GameState, "flagship">, world: World): number {
  return world.countries.findIndex((country) => country.id === state.flagship.countryId);
}

/** `quarters` of the seat league's running cost at its tier (Amateur if it has none). */
export function seatPrice(
  state: Pick<GameState, "flagship" | "countries" | "growthNodes" | "growth">,
  world: World,
  quarters: number,
): number {
  const index = seatIndex(state, world);
  const tier = state.countries[index]?.league?.tier ?? "amateur";
  return quarters * runningCostPerQuarter(world, index, tier, state);
}

/**
 * The fund's income a quarter at today's leagues: every league's dues. Never below
 * `minIncomeQuarters` of the anchor's Amateur running cost.
 */
export function fundIncomePerQuarter(state: GameState, world: World): number {
  let income = 0;
  state.countries.forEach((country, index) => {
    if (country.league) income += leagueCosts(state, world, index, country).dues;
  });
  const anchor = world.countries.findIndex((country) => country.id === state.anchorCountryId);
  const floor =
    world.config.federation.minIncomeQuarters * runningCostPerQuarter(world, anchor, "amateur", []);
  return Math.max(floor, income);
}

/** `quarters` of the fund's income: founding the World Championship. */
export function fundPrice(state: GameState, world: World, quarters: number): number {
  return quarters * fundIncomePerQuarter(state, world);
}

/** The cash a payer holds now. */
export function purseCash(
  state: Pick<GameState, "federation" | "flagship" | "countries">,
  payer: Payer,
): number {
  if (payer === "fund") return state.federation.cash;
  return (
    state.countries.find((country) => country.countryId === state.flagship.countryId)?.league
      ?.cash ?? 0
  );
}

/** Takes `amount` from a payer (validated before: never more than it holds). */
export function pay<S extends Pick<GameState, "federation" | "flagship" | "countries">>(
  state: S,
  payer: Payer,
  amount: number,
): S {
  if (amount <= 0) return state;
  if (payer === "fund")
    return { ...state, federation: { ...state.federation, cash: state.federation.cash - amount } };
  return {
    ...state,
    countries: state.countries.map((country) =>
      country.countryId === state.flagship.countryId && country.league
        ? { ...country, league: { ...country.league, cash: country.league.cash - amount } }
        : country,
    ),
  };
}
