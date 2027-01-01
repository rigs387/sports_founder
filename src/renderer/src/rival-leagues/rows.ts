import type { CountrySnapshot, RivalLeagueSnapshot, TurnSnapshot } from "../../../sim";
import { inTrouble } from "./words";

export interface RivalLeagueRow {
  country: CountrySnapshot;
  league: RivalLeagueSnapshot;
  hardcore: number;
}

const isBig = (tier: string) => tier === "minor-pro" || tier === "professional";

/** How pressing a league is: near collapse, struggling, rebuilding, then the rest. */
function urgency(league: RivalLeagueSnapshot): number {
  if (league.health === "near-collapse") return 0;
  if (league.health === "struggling") return 1;
  return inTrouble(league) ? 2 : 3;
}

/**
 * The Rivals view's rows (GDD v1.50 topic 2): Minor Pro and Professional leagues, and those climbing
 * back to one of those tiers; troubled first, then the Elite ones (GDD v1.56), then by hardcore fans.
 */
export function rivalLeagueRows(snapshot: TurnSnapshot): RivalLeagueRow[] {
  return snapshot.countries
    .flatMap((country) =>
      country.rivalLeagues
        .filter((league) => isBig(league.tier) || isBig(league.rebuilding?.tier ?? ""))
        .map((league) => ({
          country,
          league,
          hardcore: country.sports.find((s) => s.sportId === league.sportId)?.hardcore ?? 0,
        })),
    )
    .sort(
      (a, b) =>
        urgency(a.league) - urgency(b.league) ||
        Number(b.league.elite) - Number(a.league.elite) ||
        b.hardcore - a.hardcore,
    );
}
