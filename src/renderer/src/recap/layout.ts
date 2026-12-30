// Where the turn recap's marks sit (GDD v1.51), in screen pixels: on the country where nothing else
// is drawn there, as designed; lifted off it on a short stem where a rival ring, a pennant, a reversal
// or another mark would be covered. A country's marks stand side by side.

export interface MarkRow {
  countryId: string;
  /** The country's center on screen. */
  x: number;
  y: number;
  /** How many marks it holds. */
  count: number;
  /** Something else is drawn at its center. */
  busy: boolean;
  /** A bubble rises from it: its marks go below. */
  below: boolean;
}

/** `small` is the size on a map narrower than `narrow`. */
export const MARK = { size: 22, small: 17, narrow: 600, gap: 6, lift: 30 };

/** Room between two countries' marks: each may have a gold edge around it. */
const CLEAR = 5;

/** Each row's offset from its country's center; earlier rows get the better places. */
export function placeRows(
  rows: readonly MarkRow[],
  size: number,
): Map<string, { dx: number; dy: number }> {
  const { gap, lift } = MARK;
  const side = size + gap;
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  const result = new Map<string, { dx: number; dy: number }>();
  for (const row of rows) {
    const half = (row.count * size + (row.count - 1) * gap) / 2;
    const up = row.below ? 1 : -1;
    const spots = row.busy ? [] : [{ dx: 0, dy: 0 }];
    // Straight off the country, then to its sides, then the other way, then further out.
    for (const reach of [1, 1.8, 2.6])
      for (const way of [up, -up])
        for (const across of [0, 1, -1, 2, -2])
          spots.push({ dx: across * side, dy: way * lift * reach });
    let best = { dx: 0, dy: up * lift };
    let least = Number.POSITIVE_INFINITY;
    for (const spot of spots) {
      const box = {
        left: row.x + spot.dx - half,
        right: row.x + spot.dx + half,
        top: row.y + spot.dy - size / 2,
        bottom: row.y + spot.dy + size / 2,
      };
      const covered = placed.reduce((sum, other) => {
        const wide = Math.min(box.right, other.right) - Math.max(box.left, other.left) + CLEAR;
        const tall = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) + CLEAR;
        return sum + Math.max(0, wide) * Math.max(0, tall);
      }, 0);
      if (covered >= least) continue;
      least = covered;
      best = spot;
      if (covered === 0) break;
    }
    placed.push({
      left: row.x + best.dx - half,
      right: row.x + best.dx + half,
      top: row.y + best.dy - size / 2,
      bottom: row.y + best.dy + size / 2,
    });
    result.set(row.countryId, best);
  }
  return result;
}
