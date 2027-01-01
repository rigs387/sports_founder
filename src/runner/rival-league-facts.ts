import {
  type GameState,
  HEALTH_LEVELS,
  type HealthLevel,
  LEAGUE_TIERS,
  type LeagueTierId,
  type World,
  yearOfQuarter,
} from "../sim";

// Rival leagues in one campaign (GDD v1.50, build plan 2.41): recorded on
// CampaignResult.rivalLeagues, read by the runner's line and the drift check.

export interface RivalLeagueTally {
  tiers: Record<LeagueTierId, number>;
  health: Record<HealthLevel, number>;
  /** Falls from Healthy, collapses and returns, by the tier the league stood at (or came back to). */
  events: {
    kind: "trouble" | "collapse" | "return";
    tier: LeagueTierId;
    sportId: string;
    countryId: string;
    year: number;
  }[];
}

export function rivalLeagueTally(state: GameState, world: World): RivalLeagueTally {
  const tiers = Object.fromEntries(LEAGUE_TIERS.map((t) => [t, 0])) as RivalLeagueTally["tiers"];
  const health = Object.fromEntries(HEALTH_LEVELS.map((h) => [h, 0])) as RivalLeagueTally["health"];
  for (const league of state.rivalLeagues) {
    tiers[league.tier] += 1;
    health[league.health] += 1;
  }
  const events: RivalLeagueTally["events"] = [];
  for (const l of state.landmarks) {
    if (
      l.kind !== "rivalLeagueTroubled" &&
      l.kind !== "rivalLeagueCollapsed" &&
      l.kind !== "rivalLeagueReturned"
    )
      continue;
    const at = {
      sportId: l.sportId,
      countryId: l.countryId,
      year: yearOfQuarter(l.quarter - 1, world.config),
    };
    if (l.kind === "rivalLeagueCollapsed") events.push({ kind: "collapse", tier: l.from, ...at });
    else
      events.push({
        kind: l.kind === "rivalLeagueTroubled" ? "trouble" : "return",
        tier: l.tier,
        ...at,
      });
  }
  return { tiers, health, events };
}

const mid = (values: number[]): number | null => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? null : (sorted[Math.floor((sorted.length - 1) / 2)] ?? null);
};

/** One printed line (and the median counts) for a set of campaigns. */
export function rivalLeaguesLine(tallies: RivalLeagueTally[]): string {
  const big = (t: RivalLeagueTally, kind: RivalLeagueTally["events"][number]["kind"]) =>
    t.events.filter(
      (e) => e.kind === kind && (e.tier === "minor-pro" || e.tier === "professional"),
    );
  const spread = (values: number[]) =>
    `${mid(values) ?? 0} (${Math.min(...values)}-${Math.max(...values)})`;
  const collapses = tallies.map((t) => big(t, "collapse").length);
  const top = (read: (e: RivalLeagueTally["events"][number]) => string, most: number) => {
    const counts = new Map<string, number>();
    for (const t of tallies)
      for (const e of big(t, "collapse")) counts.set(read(e), (counts.get(read(e)) ?? 0) + 1);
    return (
      [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, most)
        .map(([key, n]) => `${key} ${n}`)
        .join(", ") || "none"
    );
  };
  const first = mid(
    tallies.flatMap((t) => {
      const years = big(t, "collapse").map((e) => e.year);
      return years.length > 0 ? [Math.min(...years)] : [];
    }),
  );
  const all = tallies.map((t) => t.events.filter((e) => e.kind === "collapse").length);
  const tiers = LEAGUE_TIERS.map((t) => `${t} ${mid(tallies.map((x) => x.tiers[t]))}`).join(", ");
  const ailing = tallies.map((t) => t.health.struggling + t.health["near-collapse"]);
  return `Rival leagues (median, range): Minor Pro and Professional troubles ${spread(tallies.map((t) => big(t, "trouble").length))}, collapses ${spread(collapses)}, back at their old tier ${spread(tallies.map((t) => big(t, "return").length))}; first collapse in year ${first ?? "-"}; every tier's collapses ${spread(all)}; by sport ${top((e) => e.sportId, 9)}; most often in ${top((e) => e.countryId, 8)}; at the end ${tiers}, ${mid(ailing) ?? 0} not Healthy`;
}
