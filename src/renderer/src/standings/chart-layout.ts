import type { TurnSnapshot } from "../../../sim";

// The standings chart's layout (GDD v1.45 topic 9): which lines are colored and where the end
// labels go. Pure, so the tests read it without React.

/** Rivals drawn in color beside the player; the rest are grey. */
export const COLORED_RIVALS = 3;

/**
 * The chart's colored lines (GDD v1.45 topic 9): the player and the three rivals with the highest
 * world Fandom Score now. Every other sport is a thin grey line.
 */
export function coloredSports(snapshot: Pick<TurnSnapshot, "standings">): Set<string> {
  const rivals = snapshot.standings.sports
    .filter((sport) => sport.sportId !== "player")
    .slice(0, COLORED_RIVALS)
    .map((sport) => sport.sportId);
  return new Set(["player", ...rivals]);
}

/**
 * End labels moved apart so none overlap (GDD v1.45 topic 9): pushed down from the top, then
 * back up from the bottom if the last one ran past it. Input and output are in the same order.
 */
export function spreadLabels(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y);
  const placed = order.map((item) => Math.min(bottom, Math.max(top, item.y)));
  for (let i = 1; i < placed.length; i++)
    placed[i] = Math.max(placed[i] ?? 0, (placed[i - 1] ?? 0) + gap);
  if (placed.length > 0) placed[placed.length - 1] = Math.min(placed.at(-1) ?? 0, bottom);
  for (let i = placed.length - 2; i >= 0; i--)
    placed[i] = Math.min(placed[i] ?? 0, (placed[i + 1] ?? 0) - gap);
  const result = new Array<number>(ys.length);
  order.forEach((item, i) => {
    result[item.index] = placed[i] ?? item.y;
  });
  return result;
}
