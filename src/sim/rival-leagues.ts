import { yearOfQuarter } from "./calendar";
import { demoteHardcore, leagueTierIndex, revenuePerQuarter, stepHealth } from "./leagues";
import { landmarks } from "./records";
import {
  type Config,
  type CountryState,
  type GameState,
  HEALTH_LEVELS,
  type HealthLevel,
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
//   income  what its fans there would pay a Professional league by the player's revenue formula, at the
//           first PP tier's media rate: rivals have no PP tier
//   target  income × (1 − margin)
//   cost    moves toward the target: up within about riseQuarters, down over fallQuarters (wages
//           signed in the good times), so a fast decline is what breaks a league
//   cash    a reserve of at most reserveQuarters of cost, full in 2026
// Health reads only the runway (cash ÷ the quarter's loss) against leagues.health, one rung a
// quarter, and improves a rung after calmQuarters below it. A league that collapses drops one tier
// with costs at collapseCost × its target and a fresh reserve; it never folds. A Healthy league
// climbs a tier after climbQuarters when its fans qualify, a fallen one included. Every number is config `rivalLeagues`; there is no randomness.
// What trouble does (step 2): each rung down, and a collapse, turns the player's own shares of the
// rival's hardcore fans there casual (leagues.health.demotionShare; no sport is handed them,
// and never below turnover.floorShare of the population); a
// cornered league's country comes first among the rival's fronts, and a fallen one buys no
// broadcast deals or sponsor lockouts there until it is back (src/sim/rivals.ts).

/** What a rival's fans in a country would pay a full-size league there, per quarter. */
export function rivalLeagueIncome(world: World, countryIndex: number, fans: SportFans): number {
  return revenuePerQuarter(world, countryIndex, "professional", fans, 1).total;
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

/** Struggling or Near-Collapse: the rival defends that country before any other. */
export function isCornered(league: RivalLeague | undefined): boolean {
  return league !== undefined && league.health !== "healthy";
}

/** After a collapse, until the league is back at its old tier: no business countermoves there. */
export function isRebuilding(league: RivalLeague | undefined): boolean {
  return league !== undefined && league.fell !== null;
}

/** Trouble's demotion, never below the floor that holds for aging and poaching. */
function troubledFans(
  world: World,
  countryIndex: number,
  fans: SportFans,
  share: number,
): SportFans {
  const population = world.countries[countryIndex]?.population ?? 0;
  const floor = Math.ceil(world.config.turnover.floorShare * population);
  const kept = Math.min(fans.hardcore, floor);
  const after = demoteHardcore(fans, share);
  return after.hardcore >= kept
    ? after
    : { ...fans, hardcore: kept, casual: fans.casual + fans.hardcore - kept };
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

/**
 * One league's quarter on `income`; `qualified` is the tier its fans there would support now, and
 * `demoted` the share of the rival's hardcore fans there its trouble turns casual.
 */
export function stepRivalLeague(
  league: RivalLeague,
  income: number,
  qualified: LeagueTierId | null,
  world: World,
  turn: number,
  quarter: number,
): { league: RivalLeague; landmark: Landmark | null; demoted: number } {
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

  const shares = world.config.leagues.health.demotionShare;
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
        // Falling again before it is back keeps the higher standing it once had. An Amateur
        // league has nowhere lower to go, so it is never away from its old tier.
        fell:
          league.fell !== null || tier !== league.tier
            ? { tier: league.fell?.tier ?? league.tier, quarter }
            : null,
      },
      demoted: shares.collapsed,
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
      demoted: shares[step.health],
      landmark:
        league.health === "healthy"
          ? landmarks.rivalLeagueTroubled(turn, quarter, countryId, sportId, league.tier)
          : null,
    };
  if (step.kind === "better") {
    if (calmQuarters < settings.calmQuarters) return { league: moved, landmark: null, demoted: 0 };
    return {
      league: {
        ...moved,
        health: step.health,
        calmQuarters: 0,
        healthySince: step.health === "healthy" ? quarter : league.healthySince,
      },
      demoted: 0,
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
    return { league: moved, landmark: null, demoted: 0 };
  const back = league.fell?.tier === next;
  return {
    league: { ...moved, tier: next, healthySince: quarter, fell: back ? null : league.fell },
    demoted: 0,
    landmark: back ? landmarks.rivalLeagueReturned(turn, quarter, countryId, sportId, next) : null,
  };
}

/**
 * Every rival league's quarter, on the fans at its end, and the countries with trouble's demotions
 * applied; leagues form where a rival has grown.
 */
export function stepRivalLeagues(
  state: Pick<GameState, "rivalLeagues" | "sports" | "turn">,
  countries: readonly CountryState[],
  world: World,
  quarter: number,
): { leagues: RivalLeague[]; countries: CountryState[]; landmarks: Landmark[] } {
  const found: Landmark[] = [];
  const leagues: RivalLeague[] = [];
  // The list keeps the countries' and sports' order and never loses a league (rivalLeagueProblems),
  // so one pass meets each in turn.
  let next = 0;
  const moved = countries.map((country, index) => {
    let changed = false;
    const after = country.fans.map((fans, s) => {
      if (state.sports[s]?.kind !== "rival") return fans;
      const waiting = state.rivalLeagues[next];
      const league =
        waiting?.countryId === country.countryId && waiting.sportId === fans.sportId
          ? waiting
          : undefined;
      if (league) next += 1;
      const qualified = qualifiedTier(world, index, fans.hardcore);
      if (!league) {
        if (qualified) leagues.push(newRivalLeague(world, index, fans, "amateur", quarter));
        return fans;
      }
      const income = rivalLeagueIncome(world, index, fans);
      const stepped = stepRivalLeague(league, income, qualified, world, state.turn, quarter);
      if (stepped.landmark) found.push(stepped.landmark);
      leagues.push(stepped.league);
      if (stepped.demoted <= 0) return fans;
      changed = true;
      return troubledFans(world, index, fans, stepped.demoted);
    });
    return changed ? { ...country, fans: after } : country;
  });
  return { leagues, countries: moved, landmarks: found };
}

/** A rival's league as the player sees it (GDD v1.50 topic 2): no money figures, budgets stay hidden. */
export interface RivalLeagueSnapshot {
  sportId: string;
  tier: LeagueTierId;
  health: HealthLevel;
  /** Whether it holds an Elite place in its sport, and is on a year's notice (GDD v1.56). */
  elite: boolean;
  notice: boolean;
  /** Its income now against its best quarter's: -0.42 is 42% down; 0 at its peak. */
  incomeChange: number;
  peakYear: number;
  /** The tier it is climbing back to since a collapse, and that collapse's year; null for none. */
  rebuilding: { tier: LeagueTierId; year: number } | null;
}

/** Each country's rival leagues, in the countries' order. */
export function rivalLeagueSnapshots(
  state: Pick<GameState, "rivalLeagues" | "countries" | "elite">,
  world: World,
): RivalLeagueSnapshot[][] {
  const places = new Map(state.elite.places.map((p) => [`${p.countryId}/${p.sportId}`, p]));
  // A quarter's number is its end, so its year is that of the quarter before.
  const year = (quarter: number) => yearOfQuarter(Math.max(0, quarter - 1), world.config);
  const byCountry = new Map<string, RivalLeague[]>();
  for (const league of state.rivalLeagues) {
    const here = byCountry.get(league.countryId);
    if (here) here.push(league);
    else byCountry.set(league.countryId, [league]);
  }
  return state.countries.map((country, index) =>
    (byCountry.get(country.countryId) ?? []).map((league) => {
      const fans = country.fans.find((f) => f.sportId === league.sportId);
      const income = fans ? rivalLeagueIncome(world, index, fans) : 0;
      return {
        sportId: league.sportId,
        tier: league.tier,
        health: league.health,
        elite: places.has(`${league.countryId}/${league.sportId}`),
        notice: places.get(`${league.countryId}/${league.sportId}`)?.notice ?? false,
        incomeChange: league.peakIncome > 0 ? Math.min(0, income / league.peakIncome - 1) : 0,
        peakYear: year(league.peakQuarter),
        rebuilding: league.fell && { tier: league.fell.tier, year: year(league.fell.quarter) },
      };
    }),
  );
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
    if (league.fell && leagueTierIndex(league.fell.tier) <= leagueTierIndex(league.tier))
      problems.push(`rival league ${key}: not below the tier it fell from`);
    if (
      Math.max(league.healthySince, league.peakQuarter, league.fell?.quarter ?? 0) > state.quarter
    )
      problems.push(`rival league ${key}: dated in the future`);
  }
  return problems;
}
