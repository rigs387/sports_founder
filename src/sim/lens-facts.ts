import { AXIS_IDS, optionContributions, optionModifiers } from "../content";
import { countryAttributes, fitScale } from "./genome";
import { resentmentDrag } from "./resentment";
import type { CountryExposure } from "./spread";
import type { AxisId, GameState, LeagueState, World } from "./types";

// What the map lenses show (GDD v1.48): why a league is in trouble, how the sport reaches a
// country and whom it feeds, and why the rulebook suits it. Read-only facts for the snapshot;
// nothing here moves the simulation.

/** Why a league is in trouble or worth watching. */
export type TroubleReason = "unpaid" | "money" | "fans" | "resentment" | "recovering";

export interface LeagueTrouble {
  /** Null on a Healthy league with nothing to watch. */
  reason: TroubleReason | null;
  /** A Healthy league losing money, or hardcore fans at `watchShare` of the limit. */
  watch: boolean;
  /**
   * Its profit a quarter: today's on a Healthy league, so a loss shows before it is judged; the last
   * evaluation's on a troubled one, which is what its health was judged on.
   */
  flow: number;
  /** Relative change in hardcore fans a quarter at the last health evaluation. */
  hardcoreRate: number;
}

export function leagueTrouble(
  state: GameState,
  world: World,
  countryId: string,
  league: LeagueState,
  flowNow: number,
): LeagueTrouble {
  const { hardcoreFallingRate, watchShare } = world.config.leagues.health;
  const healthy = league.health === "healthy";
  const hardcoreRate = league.lastHardcoreRate ?? 0;
  const limit = hardcoreFallingRate * (healthy ? watchShare : 1);
  const flow = healthy ? flowNow : (league.lastFlowPerQuarter ?? flowNow);
  let reason: TroubleReason | null = null;
  // The fund stopped carrying it (GDD v1.53): nothing else it does can make it well.
  if (state.budget.unpaid.some((entry) => entry.countryId === countryId)) reason = "unpaid";
  else if (flow < 0) reason = "money";
  else if (hardcoreRate < -limit) reason = "fans";
  else if (countryId === state.anchorCountryId && resentmentDrag(state.resentment.value, world) > 0)
    reason = "resentment";
  else if (!healthy) reason = "recovering";
  return { reason, watch: healthy && reason !== null, flow, hardcoreRate };
}

export const SPREAD_ROUTES = ["proximity", "language", "media"] as const;
export type SpreadRoute = (typeof SPREAD_ROUTES)[number];

export interface RouteLink {
  countryId: string;
  /** The strongest route between the two. */
  route: SpreadRoute;
  /** For a source, its share of what arrives from abroad. */
  share: number;
}

export interface SpreadSnapshot {
  /** Exposure ÷ its cap: at 1 the country is full and more spread adds nothing. */
  level: number;
  /** Exposure by route; `local` is the country's own following. */
  routes: Record<SpreadRoute | "local", number>;
  /** The countries feeding this one, strongest first. */
  sources: RouteLink[];
  /** The countries this one feeds, by the most people reached. */
  targets: RouteLink[];
}

/** Links listed each way: what the map can draw at once and still be read. */
const LINKS_LISTED = 5;

/** `strengths` comes from outboundStrengths, `exposure` from computeExposure. */
export function spreadSnapshots(
  world: World,
  strengths: readonly number[],
  exposure: readonly CountryExposure[],
): SpreadSnapshot[] {
  const targets: { target: number; route: SpreadRoute; people: number; share: number }[][] =
    world.countries.map(() => []);
  const id = (index: number) => world.countries[index]?.id ?? "";
  const inbound = world.countries.map((country, index) => {
    const here = exposure[index];
    if (!here) throw new Error(`No exposure for country #${index}`);
    const links = world.inbound[index] ?? [];
    // Each route's links share out what the route delivers, after every factor on it.
    const raw = { proximity: 0, language: 0, media: 0 };
    for (const link of links)
      for (const route of SPREAD_ROUTES) raw[route] += link[route] * (strengths[link.source] ?? 0);
    const abroad = here.proximity + here.language + here.media;
    const sources: { source: number; route: SpreadRoute; share: number }[] = [];
    for (const link of links) {
      const strength = strengths[link.source] ?? 0;
      if (strength <= 0 || abroad <= 0) continue;
      let total = 0;
      let best = 0;
      let route: SpreadRoute = "proximity";
      for (const candidate of SPREAD_ROUTES) {
        if (raw[candidate] <= 0) continue;
        const part = (link[candidate] * strength * here[candidate]) / raw[candidate];
        total += part;
        if (part > best) {
          best = part;
          route = candidate;
        }
      }
      if (total <= 0) continue;
      const share = total / abroad;
      sources.push({ source: link.source, route, share });
      targets[link.source]?.push({
        target: index,
        route,
        people: total * country.population,
        share,
      });
    }
    return sources.sort((a, b) => b.share - a.share || a.source - b.source);
  });
  return world.countries.map((_, index) => {
    const here = exposure[index] as CountryExposure;
    return {
      level: here.total / world.config.exposure.cap,
      routes: {
        local: here.local,
        proximity: here.proximity,
        language: here.language,
        media: here.media,
      },
      sources: (inbound[index] ?? [])
        .slice(0, LINKS_LISTED)
        .map(({ source, route, share }) => ({ countryId: id(source), route, share })),
      targets: (targets[index] ?? [])
        .sort((a, b) => b.people - a.people || a.target - b.target)
        .slice(0, LINKS_LISTED)
        .map(({ target, route, share }) => ({ countryId: id(target), route, share })),
    };
  });
}

export interface FitReason {
  axis: AxisId;
  option: string;
  /** The country attribute it meets; every climate is "climate". */
  source: string;
  /** What it adds to affinity here. */
  delta: number;
}

/** Why affinity is what it is in a country: each rule's part, the largest first. */
export function fitReasons(
  state: GameState,
  world: World,
  countryIndex: number,
  climateWeight: number,
): FitReason[] {
  const attributes = countryAttributes(world, countryIndex);
  const scale = fitScale(world, countryIndex);
  const reasons: FitReason[] = [];
  for (const axis of AXIS_IDS) {
    const option = state.genome[axis];
    for (const part of optionContributions(
      optionModifiers(world.genome, axis, option),
      attributes,
    )) {
      if (part.lever !== "affinity") continue;
      const climate = part.source.startsWith("climate:");
      reasons.push({
        axis,
        option,
        source: climate ? "climate" : part.source,
        delta: part.delta * scale * (climate ? climateWeight : 1),
      });
    }
  }
  return reasons.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
