import { seasonStopped } from "./calendar";
import { leagueIncomePerQuarter } from "./deals";
import { directorFactors, directorSalary } from "./directors";
import { capInForce, newStarWage, seatStars, starWage } from "./flagship";
import { leagueTierIndex, nextVenuePrice, runningCostPerQuarter, venueUpkeep } from "./leagues";
import { keptOnSalary } from "./life-stories";
import { shapeFactors } from "./shape";
import type { AgreementTerms, CountryState, GameState, LeagueTierId, World } from "./types";
import { youthUpkeep } from "./youth";

// A league's costs a quarter (GDD v1.30). Every league pays its running cost (tier × wealth ×
// size, cut by growth nodes) and upkeep on venue levels above 1. At the seat the running cost is
// split into operations and the payroll baseline, and each star playing there adds a wage that
// is the pay in their contract (GDD v1.59). Never from skill.
// From Minor Pro up (GDD v1.39) the players are paid a share of the league's income instead
// of the baseline: the flagship's agreement at the seat (its share and minimum wage), the fixed
// share everywhere else.
// A league director (GDD v1.40, never at the seat) is paid a salary and their trait scales the
// running cost. A youth program (GDD v1.40) pays upkeep on every open level, seat or not.
// Every league pays the federation dues (GDD v1.44): `federation.duesShare` of its income.

export interface LeagueCosts {
  /** The running cost less the payroll baseline (all of it away from the seat below Minor Pro). */
  operations: number;
  /** The players: the baseline at the seat, or the players' share of income from Minor Pro up. */
  payroll: number;
  /** Star wages at the seat. */
  wages: number;
  upkeep: number;
  /** Youth program upkeep (GDD v1.40), paid in a lost season too. */
  youth: number;
  /** A league director's salary (GDD v1.40); never at the seat. */
  director: number;
  /** Dues to the federation fund (GDD v1.44): a share of the league's income. */
  dues: number;
  total: number;
}

const NO_COSTS: LeagueCosts = {
  operations: 0,
  payroll: 0,
  wages: 0,
  upkeep: 0,
  youth: 0,
  director: 0,
  dues: 0,
  total: 0,
};

type CostState = Pick<
  GameState,
  | "countries"
  | "flagship"
  | "growthNodes"
  | "growth"
  | "ppTier"
  | "agreement"
  | "directors"
  | "reversals"
  | "lifeStories"
  | "culture"
>;

/** The flagship's agreement in force (GDD v1.39), or the default before the first. */
export function termsInForce(state: Pick<GameState, "agreement">, world: World): AgreementTerms {
  const current = state.agreement.current;
  if (!current) return world.config.flagship.agreement.default;
  const { share, term, cap, minWage } = current;
  return { share, term, cap, minWage };
}

/** What an agreement pays the players, as a share of income: its share and minimum wage. */
export function agreementPayShare(terms: AgreementTerms, world: World): number {
  return (terms.share + world.config.flagship.agreement.minWages[terms.minWage]) / 100;
}

/** The players' share of income at this tier, or null below `leagues.players.fromTier`. */
export function playersShare(
  state: Pick<GameState, "flagship" | "agreement">,
  world: World,
  index: number,
  tier: LeagueTierId,
): number | null {
  const { players } = world.config.leagues;
  if (leagueTierIndex(tier) < leagueTierIndex(players.fromTier)) return null;
  return world.countries[index]?.id === state.flagship.countryId
    ? agreementPayShare(termsInForce(state, world), world)
    : players.share;
}

/**
 * A league's costs a quarter. `country` and `tier` default to the state's (a promotion's terms
 * pass the next tier).
 */
export function leagueCosts(
  state: CostState,
  world: World,
  index: number,
  country: CountryState | undefined = state.countries[index],
  tier: LeagueTierId | undefined = country?.league?.tier,
): LeagueCosts {
  const league = country?.league;
  if (!league || tier === undefined) return NO_COSTS;
  const countryId = world.countries[index]?.id ?? "";
  const running =
    runningCostPerQuarter(world, index, tier, state) *
    directorFactors(state, world, countryId).runningCost;
  const upkeep = venueUpkeep(world, index, tier, league.venue.level, state.growthNodes);
  const youth = youthUpkeep(world, index, tier, league.youth.level, state);
  const atSeat = countryId === state.flagship.countryId;
  // A director kept on without the title (GDD v1.49) is paid too.
  const director =
    directorSalary(state, world, index, tier) + keptOnSalary(state, world, index, tier);
  const share = playersShare(state, world, index, tier);
  const income = leagueIncomePerQuarter(state, world, index, country, tier);
  const dues = world.config.federation.duesShare * income;
  if (!atSeat && share === null) {
    return {
      operations: running,
      payroll: 0,
      wages: 0,
      upkeep,
      youth,
      director,
      dues,
      total: running + upkeep + youth + director + dues,
    };
  }
  const baseline = world.config.flagship.payroll.baselineShare * running;
  const operations = running - baseline;
  const players = share === null ? baseline : share * income;
  if (!atSeat) {
    return {
      operations,
      payroll: players,
      wages: 0,
      upkeep,
      youth,
      director,
      dues,
      total: operations + players + upkeep + youth + director + dues,
    };
  }
  // Nobody is paid in a season lost to a stoppage (GDD v1.39).
  if (seasonStopped(state))
    return {
      operations,
      payroll: 0,
      wages: 0,
      upkeep,
      youth,
      director: 0,
      dues,
      total: operations + upkeep + youth + dues,
    };
  // The growth tree's salary cap or star pay scales star wages, and the payroll baseline below
  // Minor Pro (GDD v1.35); from Minor Pro up the agreement's share is what is paid
  // (GDD v1.39). The agreement's own cap limits each star's wage.
  const wage = shapeFactors(world, state).wageFactor;
  const payroll = share === null ? players * wage : players;
  const capped = capInForce(state, world);
  const fresh = newStarWage(running, income, world);
  const wages =
    wage *
    seatStars(state.flagship).reduce((sum, star) => sum + starWage(star, fresh, world, capped), 0);
  return {
    operations,
    payroll,
    wages,
    upkeep,
    youth,
    director: 0,
    dues,
    total: operations + payroll + wages + upkeep + youth + dues,
  };
}

/**
 * The cash a league keeps (GDD v1.39): the larger of `payout.reserveYears` of its costs and the
 * price of its next venue level. A quarter's profit above it is paid out to the clubs.
 */
export function leagueReserve(
  state: CostState,
  world: World,
  index: number,
  country: CountryState | undefined = state.countries[index],
): number {
  const league = country?.league;
  if (!league) return 0;
  const years = world.config.leagues.payout.reserveYears;
  const costs = 4 * years * leagueCosts(state, world, index, country).total;
  const venue =
    nextVenuePrice(world, index, league.tier, league.venue.level, state.growthNodes) ?? 0;
  return Math.max(costs, venue);
}
