import type { TurnSnapshot } from "../../../sim";
import { SPORT_ORDER } from "./palette";

/** The sports leading somewhere now and how many countries each leads, most first. */
export function leadingSports(
  snapshot: Pick<TurnSnapshot, "countries">,
): { sportId: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const country of snapshot.countries)
    if (country.leaderSportId)
      counts.set(country.leaderSportId, (counts.get(country.leaderSportId) ?? 0) + 1);
  const order = (id: string) => {
    const index = (SPORT_ORDER as readonly string[]).indexOf(id);
    return index < 0 ? SPORT_ORDER.length : index;
  };
  return [...counts]
    .map(([sportId, count]) => ({ sportId, count }))
    .sort((a, b) => b.count - a.count || order(a.sportId) - order(b.sportId));
}
