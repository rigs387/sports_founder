import { tierEntry } from "./calendar";
import { growthFactorsAt, type Holdings } from "./growth";
import { landmarks } from "./records";
import { draggedSeverity } from "./resentment";
import { shapeFactors } from "./shape";
import {
  type Config,
  type CountryState,
  type GameOutcome,
  type GameState,
  HEALTH_LEVELS,
  type HealthLevel,
  type Landmark,
  LEAGUE_TIERS,
  type LeagueState,
  type LeagueTierId,
  PLAYER_INDEX,
  type SportFans,
  type World,
} from "./types";
import { newVenue } from "./venues";
import { newYouth } from "./youth";

// Abstract leagues (GDD League tiers, Business Layer Phase 0 subset, League Health Ladder).
// One top league per country. Cash is per country, accrues per quarter, and never produces PP.
// Health is evaluated once per turn and moves at most one rung; a league must spend a full turn
// at Near-Collapse before it can collapse. Every number is config. Growth tree nodes (`owned`) cut
// running costs and formation thresholds, and resist sponsor lockouts (src/sim/growth.ts).

export function leagueTierIndex(tier: LeagueTierId): number {
  return LEAGUE_TIERS.indexOf(tier);
}

function countryAt(world: World, countryIndex: number) {
  const country = world.countries[countryIndex];
  const derived = world.derived[countryIndex];
  if (!country || !derived) throw new Error(`No country #${countryIndex} in content`);
  return { country, derived };
}

/** Running cost per quarter of a league at `tier` in a country, with the growth nodes `owned`. */
export function runningCostPerQuarter(
  world: World,
  countryIndex: number,
  tier: LeagueTierId,
  owned: Holdings,
): number {
  const { costs, tiers } = world.config.leagues;
  const { country, derived } = countryAt(world, countryIndex);
  const wealthFactor = costs.wealthFloor + (1 - costs.wealthFloor) * derived.wealth;
  const size = (country.population / costs.referencePopulation) ** costs.populationExponent;
  const factor = growthFactorsAt(world, owned, countryIndex).runningCost;
  const base = Math.max(tiers[tier].minRunningCost, tiers[tier].runningCost * wealthFactor * size);
  return base * factor;
}

/**
 * The running cost a venue level is priced against (GDD v1.30): that of the tier the level serves
 * (the lowest whose promotion needs it, else the top), or the league's own when higher, so a
 * league cannot build its big venue cheaply while it is small.
 */
export function venueCostBasis(
  world: World,
  countryIndex: number,
  tier: LeagueTierId,
  level: number,
  owned: Holdings,
): number {
  const needs = world.config.leagues.venue.promotionLevel;
  const served =
    LEAGUE_TIERS.find((t) => t !== "amateur" && needs[t] >= level) ??
    LEAGUE_TIERS[LEAGUE_TIERS.length - 1] ??
    tier;
  const basis = leagueTierIndex(served) > leagueTierIndex(tier) ? served : tier;
  return runningCostPerQuarter(world, countryIndex, basis, owned);
}

/** The price of a league's next venue level (GDD v1.30), or null at the top. */
export function nextVenuePrice(
  world: World,
  countryIndex: number,
  tier: LeagueTierId,
  level: number,
  owned: Holdings,
): number | null {
  const priceQuarters = world.config.leagues.venue.priceQuarters[level - 1];
  if (priceQuarters === undefined) return null;
  // Institutions' efficiency makes venues cheaper (GDD v1.44).
  return (
    priceQuarters *
    venueCostBasis(world, countryIndex, tier, level + 1, owned) *
    shapeFactors(world, owned).venueCost
  );
}

/** Upkeep a quarter on every venue level above 1 (GDD v1.30), each at its own cost basis. */
export function venueUpkeep(
  world: World,
  countryIndex: number,
  tier: LeagueTierId,
  level: number,
  owned: Holdings,
): number {
  let upkeep = 0;
  for (let built = 2; built <= level; built += 1)
    upkeep +=
      world.config.leagues.venue.upkeepShare *
      venueCostBasis(world, countryIndex, tier, built, owned);
  return upkeep;
}

export interface Revenue {
  gate: number;
  media: number;
  total: number;
}

/**
 * League revenue per quarter from the player's fans in that country. `mediaFactor` scales the
 * media and sponsor line (a rival's sponsor lockout; see mediaRevenueFactor).
 */
export function revenuePerQuarter(
  world: World,
  countryIndex: number,
  tier: LeagueTierId,
  fans: SportFans,
  ppTier: number,
  mediaFactor = 1,
): Revenue {
  const { revenue, tiers } = world.config.leagues;
  const { derived } = countryAt(world, countryIndex);
  const multiplier = tiers[tier].revenueMultiplier;
  const wealthFactor = revenue.wealthFloor + (1 - revenue.wealthFloor) * derived.wealth;
  const marketFactor =
    revenue.mediaMarketFloor + (1 - revenue.mediaMarketFloor) * derived.mediaMarket;
  const gate = fans.hardcore * revenue.gatePerHardcore * wealthFactor * multiplier;
  const media =
    fans.casual *
    revenue.mediaPerCasual *
    marketFactor *
    multiplier *
    tierEntry(ppTier, world.config).mediaRevenueMultiplier *
    mediaFactor;
  return { gate, media, total: gate + media };
}

/** Player hardcore fans needed for a league to form in a country, with the growth nodes `owned`. */
export function formationThreshold(world: World, countryIndex: number, owned: Holdings): number {
  const { formation } = world.config.leagues;
  const { country } = countryAt(world, countryIndex);
  const base = Math.max(
    formation.minHardcore,
    Math.ceil(formation.hardcoreShare * country.population),
  );
  const factor = growthFactorsAt(world, owned, countryIndex).formationThreshold;
  return Math.max(1, Math.ceil(base * factor));
}

/** A newly formed Amateur league. */
export function newLeague(
  world: World,
  countryIndex: number,
  quarter: number,
  hardcore: number,
  owned: Holdings,
): LeagueState {
  const cash =
    world.config.leagues.formation.startingCashQuarters *
    runningCostPerQuarter(world, countryIndex, "amateur", owned);
  return {
    tier: "amateur",
    health: "healthy",
    cash,
    paidOut: 0,
    lastFlowPerQuarter: null,
    lastHardcoreRate: null,
    hardcoreAtLastEval: hardcore,
    formedQuarter: quarter,
    bailoutReadyQuarter: quarter,
    venue: newVenue(),
    youth: newYouth(),
  };
}

/** Moves `share` of hardcore fans down to casual (GDD: hardcore loss is demotion). */
export function demoteHardcore(fans: SportFans, share: number): SportFans {
  const moved = Math.floor(fans.hardcore * share);
  if (moved <= 0) return fans;
  return { sportId: fans.sportId, casual: fans.casual + moved, hardcore: fans.hardcore - moved };
}

/** Loses `share` of casual fans: they go back to not caring about the sport. */
export function demoteCasual(fans: SportFans, share: number): SportFans {
  const lost = Math.floor(fans.casual * share);
  return lost > 0 ? { ...fans, casual: fans.casual - lost } : fans;
}

export interface PromotionTerms {
  to: LeagueTierId;
  hardcoreNeeded: number;
  /** Cash investors put in on promotion (GDD v1.34). */
  investment: number;
}

/** What promoting a country's league one tier would require, or null at the top tier. */
export function promotionTerms(
  world: World,
  countryIndex: number,
  from: LeagueTierId,
  owned: Holdings,
): PromotionTerms | null {
  const to = LEAGUE_TIERS[leagueTierIndex(from) + 1];
  if (to === undefined) return null;
  const promotion = world.config.leagues.tiers[to].promotion;
  if (!promotion) return null;
  const { country } = countryAt(world, countryIndex);
  const cost = runningCostPerQuarter(world, countryIndex, to, owned);
  return {
    to,
    hardcoreNeeded: Math.max(
      promotion.minHardcore,
      Math.ceil(promotion.hardcoreShare * country.population),
    ),
    // The ownership fork and Institutions' efficiency move investors' money (GDD v1.43, v1.44).
    investment:
      promotion.investmentQuarters * cost * shapeFactors(world, owned).promotionInvestment,
  };
}

/** A bailout (GDD v1.44): the federation fund pays `cash` into the league. */
export interface BailoutTerms {
  cash: number;
}

export function bailoutTerms(state: GameState, world: World, countryIndex: number): BailoutTerms {
  const league = state.countries[countryIndex]?.league;
  const { bailout } = world.config.leagues;
  return {
    cash: league
      ? bailout.cashQuarters * runningCostPerQuarter(world, countryIndex, league.tier, state)
      : 0,
  };
}

// ---- Per-quarter league business ----------------------------------------------------------

export interface QuarterLeagueResult {
  country: CountryState;
  landmark: Landmark | null;
  /** What the league paid out to its clubs this quarter (GDD v1.39). */
  paidOut: number;
}

/**
 * One quarter of league business in a country, after its fans have moved: an existing league earns
 * revenue and pays running costs; the anchor's league forms when hardcore fans cross the
 * threshold. Every other league is founded by the federation fund (GDD v1.53, src/sim/budget.ts).
 */
export function stepLeagueQuarter(
  country: CountryState,
  countryIndex: number,
  world: World,
  state: Pick<GameState, "turn" | "ppTier" | "growthNodes" | "growth" | "anchorCountryId">,
  quarter: number,
  /** The league's income this quarter (leagueIncomePerQuarter in src/sim/deals.ts). */
  income: number,
  /** The league's costs this quarter (leagueCosts in src/sim/league-costs.ts). */
  cost: number,
  /** The cash it keeps (leagueReserve): profit above it is paid out (GDD v1.39). */
  reserve: number,
): QuarterLeagueResult {
  const fans = country.fans[PLAYER_INDEX];
  if (!fans) throw new Error(`No player fans in "${country.countryId}"`);

  if (country.league === null) {
    if (country.countryId !== state.anchorCountryId || quarter < country.formationReadyQuarter)
      return { country, landmark: null, paidOut: 0 };
    if (fans.hardcore < formationThreshold(world, countryIndex, state)) {
      return { country, landmark: null, paidOut: 0 };
    }
    const league = newLeague(world, countryIndex, quarter, fans.hardcore, state.growthNodes);
    return {
      country: { ...country, league },
      landmark: landmarks.leagueFormed(
        state.turn,
        quarter,
        country.countryId,
        country.leaguesFolded > 0,
      ),
      paidOut: 0,
    };
  }

  const league = country.league;
  const cash = league.cash + income - cost;
  const paidOut = Math.max(0, Math.min(income - cost, cash - reserve));
  return {
    country: {
      ...country,
      league: { ...league, cash: cash - paidOut, paidOut: league.paidOut + paidOut },
    },
    landmark: null,
    paidOut,
  };
}

// ---- Per-turn health evaluation -----------------------------------------------------------

export interface HealthSignals {
  cash: number;
  /** Operating cash flow per quarter over this turn. */
  flowPerQuarter: number;
  /** Flow per quarter over the previous evaluated turn, or null. */
  previousFlowPerQuarter: number | null;
  /** Relative change in player hardcore per quarter since the last evaluation. */
  hardcoreRatePerQuarter: number;
}

/** Target severity: 0 Healthy, 1 Struggling, 2 Near-Collapse, 3 collapse. See config comments. */
export function targetSeverity(signals: HealthSignals, config: Config): number {
  const health = config.leagues.health;
  if (signals.cash < 0) return 3;
  let severity = 0;
  if (signals.flowPerQuarter < 0) {
    const runway = signals.cash / -signals.flowPerQuarter;
    if (runway < health.nearCollapseRunwayQuarters) severity = 2;
    else if (runway < health.strugglingRunwayQuarters) severity = 1;
    const previous = signals.previousFlowPerQuarter;
    if (previous !== null && signals.flowPerQuarter < previous) severity += 1;
  }
  if (signals.hardcoreRatePerQuarter < -health.hardcoreFallingRate) severity += 1;
  return Math.min(2, severity);
}

export type HealthStep =
  | { kind: "stay"; health: HealthLevel }
  | { kind: "worse"; health: Exclude<HealthLevel, "healthy"> }
  | { kind: "better"; health: HealthLevel }
  | { kind: "collapse" };

/**
 * One rung toward the target, never more. Collapse only from Near-Collapse held since the start
 * of the turn, so the player always had a full turn of warning.
 */
export function stepHealth(startOfTurn: HealthLevel, severity: number): HealthStep {
  const current = HEALTH_LEVELS.indexOf(startOfTurn);
  if (severity > current) {
    const worse = HEALTH_LEVELS[current + 1];
    if (worse === undefined) return { kind: "collapse" };
    return { kind: "worse", health: worse as Exclude<HealthLevel, "healthy"> };
  }
  if (severity < current) {
    const better = HEALTH_LEVELS[current - 1];
    if (better !== undefined) return { kind: "better", health: better };
  }
  return { kind: "stay", health: startOfTurn };
}

export interface LeagueEvaluation {
  countries: CountryState[];
  landmarks: Landmark[];
  outcome: GameOutcome | null;
}

/**
 * End-of-turn health evaluation for every league that existed for the whole turn. `start` is the
 * state after the player's actions, before the turn's quarters; `end` is after them.
 */
export function evaluateLeagues(
  start: GameState,
  end: GameState,
  world: World,
  quarters: number,
): LeagueEvaluation {
  const { health: healthConfig, formation } = world.config.leagues;
  const found: Landmark[] = [];
  let outcome: GameOutcome | null = null;

  const countries = end.countries.map((country, index): CountryState => {
    const league = country.league;
    const prior = start.countries[index]?.league ?? null;
    if (league === null || prior === null || prior.formedQuarter !== league.formedQuarter) {
      return country;
    }
    const fans = country.fans[PLAYER_INDEX];
    if (!fans) throw new Error(`No player fans in "${country.countryId}"`);

    // Operating flow: a payout to the clubs is profit, not a loss (GDD v1.39).
    const flowPerQuarter = (league.cash + league.paidOut - prior.cash - prior.paidOut) / quarters;
    const base = Math.max(1, league.hardcoreAtLastEval);
    const signals: HealthSignals = {
      cash: league.cash,
      flowPerQuarter,
      previousFlowPerQuarter: prior.lastFlowPerQuarter,
      hardcoreRatePerQuarter: (fans.hardcore - league.hardcoreAtLastEval) / base / quarters,
    };
    const severity = targetSeverity(signals, world.config);
    // A young league the fund stopped carrying never recovers unpaid, and falls a rung each
    // `rungQuarters` (GDD v1.53).
    const unpaid = end.budget.unpaid.find((entry) => entry.countryId === country.countryId);
    const rung = HEALTH_LEVELS.indexOf(prior.health);
    const { rungQuarters } = world.config.federation.support;
    // Anchor resentment drags the anchor league down the ladder (GDD v1.40).
    const step = stepHealth(
      prior.health,
      country.countryId === start.anchorCountryId
        ? draggedSeverity(severity, end.resentment.value, world)
        : unpaid
          ? Math.max(severity, unpaid.quarters % rungQuarters === 0 ? rung + 1 : rung)
          : severity,
    );
    const evaluated: LeagueState = {
      ...league,
      paidOut: 0,
      lastFlowPerQuarter: flowPerQuarter,
      lastHardcoreRate: signals.hardcoreRatePerQuarter,
      hardcoreAtLastEval: fans.hardcore,
    };
    const withFans = (share: number) =>
      country.fans.map((sport, sportIndex) =>
        sportIndex === PLAYER_INDEX ? demoteHardcore(sport, share) : sport,
      );

    if (step.kind === "collapse") {
      const isAnchor = country.countryId === start.anchorCountryId;
      if (isAnchor && start.win.won !== null) {
        // After the win the sport has outlived its birthplace: the league folds like any other.
        found.push(
          landmarks.birthplaceOutlived(start.turn, end.quarter, country.countryId, league.tier),
        );
      } else if (isAnchor) {
        outcome = {
          kind: "anchorCollapse",
          turn: start.turn,
          quarter: end.quarter,
          countryId: country.countryId,
        };
        found.push(
          landmarks.anchorCollapse(start.turn, end.quarter, country.countryId, league.tier),
        );
      } else {
        found.push(landmarks.leagueFolded(start.turn, end.quarter, country.countryId, league.tier));
      }
      return {
        countryId: country.countryId,
        fans: withFans(healthConfig.demotionShare.collapsed),
        league: null,
        leaguesFolded: country.leaguesFolded + 1,
        formationReadyQuarter: end.quarter + formation.reformCooldownQuarters,
        defense: country.defense,
        contests: country.contests,
        countermoves: country.countermoves,
      };
    }

    if (step.kind === "worse") {
      return {
        ...country,
        fans: withFans(healthConfig.demotionShare[step.health]),
        league: { ...evaluated, health: step.health },
      };
    }
    return { ...country, league: { ...evaluated, health: step.health } };
  });

  return { countries, landmarks: found, outcome };
}
