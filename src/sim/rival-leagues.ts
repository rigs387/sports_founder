import { leagueTierIndex, revenuePerQuarter, stepHealth } from "./leagues";
import { landmarks } from "./records";
import {
  type Config,
  type CountryState,
  type GameState,
  HEALTH_LEVELS,
  type Landmark,
  LEAGUE_TIERS,
  type LeagueTierId,
  type RivalLeague,
  type SportFans,
  type SportState,
  type World,
} from "./types";

// Rival leagues (GDD v1.50, build plan 2.41). Every rival runs one league in each country where its
// hardcore fans meet the player's own thresholds and market size ceilings. Money, in the sim's cash
// unit, at one scale whatever the tier (a tier is standing, not money: a league that drops a tier
// has not lost its fans' spending twice):
//   income  what its fans there would pay an Elite league by the player's revenue formula, at the
//           first PP tier's media rate: rivals have no PP tier
//   target  income × (1 − margin)
//   cost    moves toward the target: up within about riseQuarters, down over fallQuarters (wages
//           signed in the good times), so a fast decline is what breaks a league
//   cash    a reserve of at most reserveQuarters of cost, full in 2026
// Health reads only the runway (cash ÷ the quarter's loss) against leagues.health, one rung a
// quarter, and improves a rung after calmQuarters below it. A league that collapses drops one tier
// with costs at collapseCost × its target and a fresh reserve; it never folds. A Healthy league
// climbs a tier after climbQuarters when its fans qualify, a fallen one included. Every number is config `rivalLeagues`; there is no randomness.
// Step 1: nothing reads these leagues yet.

/** What a rival's fans in a country would pay a full-size league there, per quarter. */
export function rivalLeagueIncome(world: World, countryIndex: number, fans: SportFans): number {
  return revenuePerQuarter(world, countryIndex, "elite", fans, 1).total;
}

/** The highest tier `hardcore` fans qualify for in a country, or null below the first. */
export function qualifiedTier(
  world: World,
  countryIndex: number,
  hardcore: number,
): LeagueTierId | null {
  const { formation, tiers } = world.config.leagues;
  const population = world.countries[countryIndex]?.population ?? 0;
  const ceiling = world.derived[countryIndex]?.maxTier ?? "amateur";
  if (hardcore < Math.max(formation.minHardcore, formation.hardcoreShare * population)) return null;
  let best: LeagueTierId = "amateur";
  for (const tier of LEAGUE_TIERS) {
    const needs = tiers[tier].promotion;
    if (!needs) continue;
    if (leagueTierIndex(tier) > leagueTierIndex(ceiling)) break;
    if (hardcore < Math.max(needs.minHardcore, needs.hardcoreShare * population)) break;
    best = tier;
  }
  return best;
}

function newRivalLeague(
  world: World,
  countryIndex: number,
  fans: SportFans,
  tier: LeagueTierId,
  quarter: number,
): RivalLeague {
  const { margin, reserveQuarters } = world.config.rivalLeagues;
  const income = rivalLeagueIncome(world, countryIndex, fans);
  const cost = income * (1 - margin);
  return {
    countryId: world.countries[countryIndex]?.id ?? "",
    sportId: fans.sportId,
    tier,
    health: "healthy",
    cost,
    cash: cost * reserveQuarters,
    calmQuarters: 0,
    healthySince: quarter,
    peakIncome: income,
    peakQuarter: quarter,
    fell: null,
  };
}

/** Every rival's leagues at rest at the fans they have now: 2026, or an older save's present. */
export function newRivalLeagues(
  world: World,
  countries: readonly CountryState[],
  sports: readonly SportState[],
  quarter: number,
): RivalLeague[] {
  return countries.flatMap((country, index) =>
    country.fans.flatMap((fans, s) => {
      if (sports[s]?.kind !== "rival") return [];
      const tier = qualifiedTier(world, index, fans.hardcore);
      return tier ? [newRivalLeague(world, index, fans, tier, quarter)] : [];
    }),
  );
}

/** How bad a league's money is: 0 Healthy, 1 Struggling, 2 Near-Collapse, 3 collapse. */
function moneySeverity(cash: number, net: number, config: Config): number {
  if (cash < 0) return 3;
  if (net >= 0) return 0;
  const { nearCollapseRunwayQuarters, strugglingRunwayQuarters } = config.leagues.health;
  const runway = cash / -net;
  if (runway < nearCollapseRunwayQuarters) return 2;
  return runway < strugglingRunwayQuarters ? 1 : 0;
}

/** One league's quarter on `income`; `qualified` is the tier its fans there would support now. */
export function stepRivalLeague(
  league: RivalLeague,
  income: number,
  qualified: LeagueTierId | null,
  world: World,
  turn: number,
  quarter: number,
): { league: RivalLeague; landmark: Landmark | null } {
  const settings = world.config.rivalLeagues;
  const { countryId, sportId } = league;
  const target = income * (1 - settings.margin);
  const cost =
    league.cost +
    (target - league.cost) / (target > league.cost ? settings.riseQuarters : settings.fallQuarters);
  const net = income - cost;
  const cash = Math.min(league.cash + net, cost * settings.reserveQuarters);
  const peak =
    income > league.peakIncome
      ? { peakIncome: income, peakQuarter: quarter }
      : { peakIncome: league.peakIncome, peakQuarter: league.peakQuarter };
  const severity = moneySeverity(cash, net, world.config);
  const rung = HEALTH_LEVELS.indexOf(league.health);
  const calmQuarters = severity < rung ? league.calmQuarters + 1 : 0;
  const moved: RivalLeague = { ...league, cost, cash, calmQuarters, ...peak };

  const step = stepHealth(league.health, severity);
  if (step.kind === "collapse") {
    const tier = LEAGUE_TIERS[Math.max(0, leagueTierIndex(league.tier) - 1)] ?? league.tier;
    const fresh = target * settings.collapseCost;
    return {
      league: {
        ...moved,
        tier,
        health: "healthy",
        cost: fresh,
        cash: fresh * settings.reserveQuarters,
        calmQuarters: 0,
        healthySince: quarter,
        // Falling again before it is back keeps the higher standing it once had.
        fell: { tier: league.fell?.tier ?? league.tier, quarter },
      },
      landmark: landmarks.rivalLeagueCollapsed(
        turn,
        quarter,
        countryId,
        sportId,
        league.tier,
        tier,
      ),
    };
  }
  if (step.kind === "worse")
    return {
      league: { ...moved, health: step.health },
      landmark:
        league.health === "healthy"
          ? landmarks.rivalLeagueTroubled(turn, quarter, countryId, sportId, league.tier)
          : null,
    };
  if (step.kind === "better") {
    if (calmQuarters < settings.calmQuarters) return { league: moved, landmark: null };
    return {
      league: {
        ...moved,
        health: step.health,
        calmQuarters: 0,
        healthySince: step.health === "healthy" ? quarter : league.healthySince,
      },
      landmark: null,
    };
  }

  // Healthy for long enough, with the fans for more: a tier up.
  const next = LEAGUE_TIERS[leagueTierIndex(league.tier) + 1];
  if (
    next === undefined ||
    qualified === null ||
    leagueTierIndex(qualified) < leagueTierIndex(next) ||
    league.health !== "healthy" ||
    quarter - league.healthySince < settings.climbQuarters
  )
    return { league: moved, landmark: null };
  const back = league.fell?.tier === next;
  return {
    league: { ...moved, tier: next, healthySince: quarter, fell: back ? null : league.fell },
    landmark: back ? landmarks.rivalLeagueReturned(turn, quarter, countryId, sportId, next) : null,
  };
}

/** Every rival league's quarter, on the fans at its end; leagues form where a rival has grown. */
export function stepRivalLeagues(
  state: Pick<GameState, "rivalLeagues" | "sports" | "turn">,
  countries: readonly CountryState[],
  world: World,
  quarter: number,
): { leagues: RivalLeague[]; landmarks: Landmark[] } {
  const found: Landmark[] = [];
  // The list keeps the countries' and sports' order and never loses a league (rivalLeagueProblems),
  // so one pass meets each in turn.
  let next = 0;
  const leagues = countries.flatMap((country, index) =>
    country.fans.flatMap((fans, s) => {
      if (state.sports[s]?.kind !== "rival") return [];
      const waiting = state.rivalLeagues[next];
      const league =
        waiting?.countryId === country.countryId && waiting.sportId === fans.sportId
          ? waiting
          : undefined;
      if (league) next += 1;
      const qualified = qualifiedTier(world, index, fans.hardcore);
      if (!league) return qualified ? [newRivalLeague(world, index, fans, "amateur", quarter)] : [];
      const income = rivalLeagueIncome(world, index, fans);
      const stepped = stepRivalLeague(league, income, qualified, world, state.turn, quarter);
      if (stepped.landmark) found.push(stepped.landmark);
      return [stepped.league];
    }),
  );
  return { leagues, landmarks: found };
}

export function rivalLeagueProblems(
  state: Pick<GameState, "rivalLeagues" | "sports" | "quarter">,
  world: World,
): string[] {
  const problems: string[] = [];
  const rivals = new Set(state.sports.flatMap((s) => (s.kind === "rival" ? [s.id] : [])));
  const order = new Map(world.countries.map((country, i) => [country.id, i * state.sports.length]));
  const sportAt = new Map(state.sports.map((sport, s) => [sport.id, s]));
  let last = -1;
  for (const league of state.rivalLeagues) {
    const key = `${league.countryId}/${league.sportId}`;
    if (!rivals.has(league.sportId)) problems.push(`rival league ${key}: not a rival`);
    if (!order.has(league.countryId)) problems.push(`rival league ${key}: unknown country`);
    const at = (order.get(league.countryId) ?? 0) + (sportAt.get(league.sportId) ?? 0);
    if (at <= last) problems.push(`rival league ${key}: twice or out of order`);
    last = at;
    // Cash runs below zero for the quarters before a collapse.
    if (!Number.isFinite(league.cash) || !(league.cost >= 0) || !(league.peakIncome >= 0))
      problems.push(`rival league ${key}: invalid money`);
    if (league.fell && leagueTierIndex(league.fell.tier) < leagueTierIndex(league.tier))
      problems.push(`rival league ${key}: above the tier it fell from`);
    if (
      Math.max(league.healthySince, league.peakQuarter, league.fell?.quarter ?? 0) > state.quarter
    )
      problems.push(`rival league ${key}: dated in the future`);
  }
  return problems;
}
