import { offseasonOpen } from "./calendar";
import { leagueIncomePerQuarter } from "./deals";
import { holdingMoney } from "./directors";
import { seatLeaveShare } from "./flagship";
import { leagueCosts } from "./league-costs";
import { bailoutTerms, leagueTierIndex, promotionTerms } from "./leagues";
import {
  type GameState,
  type HealthLevel,
  LEAGUE_TIERS,
  type LeagueTierId,
  PLAYER_INDEX,
  type World,
} from "./types";

export type LeagueActionKind = "promoteLeague" | "stepDownLeague" | "bailoutLeague";
export type LeagueActionBlocker =
  | { kind: "ended" }
  | { kind: "window" }
  | { kind: "topTier"; tier: LeagueTierId }
  | { kind: "marketTooSmall"; to: LeagueTierId; maxTier: LeagueTierId }
  | { kind: "hardcore"; to: LeagueTierId; needed: number; current: number }
  | { kind: "venue"; to: LeagueTierId; needed: number; current: number }
  | { kind: "unhealthy"; health: HealthLevel }
  | { kind: "notNearCollapse"; health: HealthLevel }
  | { kind: "bottomTier" }
  | { kind: "healthy" }
  | { kind: "cooldown"; readyQuarter: number; remainingQuarters: number }
  /** The federation fund cannot pay (GDD v1.44). */
  | { kind: "fund"; cost: number; current: number }
  /** The league's director is holding its money (GDD v1.41): no promotion until then. */
  | { kind: "held"; readyQuarter: number };

export interface LeagueActions {
  promoteLeague: {
    blocker: LeagueActionBlocker | null;
    terms: {
      to: LeagueTierId;
      hardcoreNeeded: number;
      /** Cash investors put in when the league steps up (GDD v1.34). */
      investment: number;
      runningCostPerQuarter: number;
      /** Income a quarter at the new tier with today's fans and venue (GDD v1.30). */
      revenuePerQuarter: number;
      /** Income less running costs a quarter at the new tier with today's fans (GDD v1.35). */
      flowPerQuarter: number;
    } | null;
  };
  stepDownLeague: {
    blocker: LeagueActionBlocker | null;
    terms: {
      to: LeagueTierId;
      hardcoreDemotionShare: number;
      hardcoreDemoted: number;
      runningCostPerQuarter: number;
      /**
       * A seat league abroad stepping below Professional loses the seat (GDD v1.40): where it
       * goes when the offseason closes, and the hardcore fans then turning casual. Null otherwise.
       */
      seatLoss: { home: string; purists: number } | null;
    } | null;
  };
  bailoutLeague: {
    blocker: LeagueActionBlocker | null;
    terms: {
      cash: number;
      cooldownQuarters: number;
      remainingCooldownQuarters: number;
    };
  };
}

/**
 * Every league that can be promoted into `to` right now (GDD v1.34, bulk promotion), in content
 * order. The flagship's league is never included: its promotion needs a venue and is the seat's
 * own decision.
 */
export function bulkPromotable(state: GameState, world: World, to: LeagueTierId): string[] {
  const ids: string[] = [];
  state.countries.forEach((country, index) => {
    if (!country.league || country.countryId === state.flagship.countryId) return;
    const options = leagueActions(state, world, index);
    if (options?.promoteLeague.blocker === null && options.promoteLeague.terms?.to === to)
      ids.push(country.countryId);
  });
  return ids;
}

/** Shared by action validation and snapshots: UI explanations cannot drift from legality. */
export function leagueActions(state: GameState, world: World, index: number): LeagueActions | null {
  const country = state.countries[index];
  const league = country?.league;
  if (!country || !league) return null;
  const hardcore = country.fans[PLAYER_INDEX]?.hardcore ?? 0;
  const promotion = promotionTerms(world, index, league.tier, state.growthNodes);
  const to = LEAGUE_TIERS[leagueTierIndex(league.tier) - 1];
  // At the seat, promotion needs the venue (GDD v1.30).
  const atSeat = world.countries[index]?.id === state.flagship.countryId;
  const levels: Partial<Record<LeagueTierId, number>> = world.config.leagues.venue.promotionLevel;
  const venueNeeded = atSeat && promotion ? (levels[promotion.to] ?? 1) : 1;
  // The market's size caps its league, except at the seat (GDD v1.35).
  const maxTier = world.derived[index]?.maxTier ?? "elite";
  const tooSmall =
    !atSeat && promotion !== null && leagueTierIndex(promotion.to) > leagueTierIndex(maxTier);
  const bailout = bailoutTerms(state, world, index);
  const remainingQuarters = Math.max(0, league.bailoutReadyQuarter - state.quarter);
  const ended: LeagueActionBlocker | null = state.outcome ? { kind: "ended" } : null;
  const promotionBlocker: LeagueActionBlocker | null =
    ended ??
    // A permanent reason comes before the season's window, so the panel says it all year.
    (promotion !== null && tooSmall
      ? { kind: "marketTooSmall", to: promotion.to, maxTier }
      : !offseasonOpen(state)
        ? { kind: "window" }
        : !promotion
          ? { kind: "topTier", tier: league.tier }
          : // A director holding the money (GDD v1.41) is a decision, said before what is short.
            holdingMoney(state, country.countryId)
            ? {
                kind: "held",
                readyQuarter: Math.max(
                  ...state.directors.holds
                    .filter((h) => h.countryId === country.countryId)
                    .map((h) => h.endQuarter),
                ),
              }
            : hardcore < promotion.hardcoreNeeded
              ? {
                  kind: "hardcore",
                  to: promotion.to,
                  needed: promotion.hardcoreNeeded,
                  current: hardcore,
                }
              : venueNeeded > league.venue.level
                ? {
                    kind: "venue",
                    to: promotion.to,
                    needed: venueNeeded,
                    current: league.venue.level,
                  }
                : league.health !== "healthy"
                  ? { kind: "unhealthy", health: league.health }
                  : null);
  const stepDownBlocker: LeagueActionBlocker | null =
    ended ??
    (league.health !== "near-collapse"
      ? { kind: "notNearCollapse", health: league.health }
      : !to
        ? { kind: "bottomTier" }
        : null);
  const bailoutBlocker: LeagueActionBlocker | null =
    ended ??
    (league.health === "healthy"
      ? { kind: "healthy" }
      : remainingQuarters > 0
        ? { kind: "cooldown", readyQuarter: league.bailoutReadyQuarter, remainingQuarters }
        : state.federation.cash < bailout.cash
          ? { kind: "fund", cost: bailout.cash, current: state.federation.cash }
          : null);
  const promotedCost = promotion
    ? leagueCosts(state, world, index, undefined, promotion.to).total
    : 0;
  const promotedIncome = promotion
    ? leagueIncomePerQuarter(state, world, index, undefined, promotion.to)
    : 0;
  return {
    promoteLeague: {
      blocker: promotionBlocker,
      terms: promotion
        ? {
            ...promotion,
            runningCostPerQuarter: promotedCost,
            revenuePerQuarter: promotedIncome,
            flowPerQuarter: promotedIncome - promotedCost,
          }
        : null,
    },
    stepDownLeague: {
      blocker: stepDownBlocker,
      terms: to
        ? {
            to,
            hardcoreDemotionShare: world.config.leagues.stepDown.hardcoreDemotionShare,
            hardcoreDemoted: Math.floor(
              hardcore * world.config.leagues.stepDown.hardcoreDemotionShare,
            ),
            runningCostPerQuarter: leagueCosts(state, world, index, undefined, to).total,
            seatLoss:
              country.countryId === state.flagship.countryId &&
              country.countryId !== state.anchorCountryId &&
              !world.config.flagship.seatEligibleTiers.includes(to)
                ? {
                    home: state.anchorCountryId,
                    purists: Math.floor(
                      hardcore *
                        (1 - world.config.leagues.stepDown.hardcoreDemotionShare) *
                        seatLeaveShare(state, world, country.countryId),
                    ),
                  }
                : null,
          }
        : null,
    },
    bailoutLeague: {
      blocker: bailoutBlocker,
      terms: {
        ...bailout,
        cooldownQuarters: world.config.leagues.bailout.cooldownQuarters,
        remainingCooldownQuarters: remainingQuarters,
      },
    },
  };
}

/** Existing engine diagnostics. Player-facing translations use the structured blocker instead. */
export function leagueActionReason(blocker: LeagueActionBlocker | null): string | null {
  if (!blocker) return null;
  switch (blocker.kind) {
    case "ended":
      return "the campaign has ended";
    case "window":
      return "leagues can only be promoted in the offseason";
    case "topTier":
      return `the league is already ${blocker.tier}, the top tier`;
    case "marketTooSmall":
      return `the market is too small for ${blocker.to}: its ceiling is ${blocker.maxTier}`;
    case "hardcore":
      return `not enough hardcore fans for ${blocker.to}: needs ${blocker.needed}, has ${blocker.current}`;
    case "venue":
      return `${blocker.to} at the seat needs venue level ${blocker.needed}, it is ${blocker.current}`;
    case "unhealthy":
      return `investors back only a healthy league (it is ${blocker.health})`;
    case "notNearCollapse":
      return `a league can only step down at near-collapse (it is ${blocker.health})`;
    case "bottomTier":
      return "an amateur league cannot step down further";
    case "healthy":
      return "bailouts are only for leagues in trouble";
    case "cooldown":
      return `bailout cooldown: available again at quarter ${blocker.readyQuarter}`;
    case "fund":
      return `the federation fund is short: a bailout costs ${blocker.cost.toFixed(2)}, it has ${blocker.current.toFixed(2)}`;
    case "held":
      return `the league's director is holding its money until quarter ${blocker.readyQuarter}`;
  }
}
