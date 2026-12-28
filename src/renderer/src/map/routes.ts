import type { Graphics } from "pixi.js";

export type Point = readonly [number, number];

/** The curve's rise as a share of its length, its samples, and a dash and its gap in pixels. */
const CURVE = { rise: 0.22, steps: 48, dash: 7, gap: 6 };

/** Points along a curve that bows upward from `from` to `to`. */
export function routePoints(from: Point, to: Point): Point[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const midX = (from[0] + to[0]) / 2;
  const midY = (from[1] + to[1]) / 2 - length * CURVE.rise;
  return Array.from({ length: CURVE.steps + 1 }, (_, i) => {
    const t = i / CURVE.steps;
    const u = 1 - t;
    return [
      u * u * from[0] + 2 * u * t * midX + t * t * to[0],
      u * u * from[1] + 2 * u * t * midY + t * t * to[1],
    ] as const;
  });
}

/** Splits a line into dashes; lengths in the points' own units. */
export function dashes(points: readonly Point[], dash: number, gap: number): Point[][] {
  const out: Point[][] = [];
  let on = true;
  let left = dash;
  let current: Point[] = points[0] ? [points[0]] : [];
  for (let i = 1; i < points.length; i += 1) {
    let a = points[i - 1] as Point;
    const b = points[i] as Point;
    let length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (length > left) {
      const t = left / length;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      length -= left;
      if (on) out.push([...current, a]);
      on = !on;
      left = on ? dash : gap;
      current = [a];
    }
    left -= length;
    current.push(b);
  }
  if (on && current.length > 1) out.push(current);
  return out;
}

/** One route of the spread lens (GDD v1.48): a white-edged curve with an arrowhead at its end. */
export function drawRoute(
  graphics: Graphics,
  from: Point,
  to: Point,
  color: string,
  width: number,
  unit: number,
  dashed: boolean,
) {
  const points = routePoints(from, to);
  const lines = dashed ? dashes(points, CURVE.dash * unit, CURVE.gap * unit) : [points];
  for (const stroke of [
    { color: "#ffffff", width: (width + 2.6) * unit },
    { color, width: width * unit },
  ]) {
    for (const line of lines) {
      const [first, ...rest] = line;
      if (!first) continue;
      graphics.moveTo(first[0], first[1]);
      for (const point of rest) graphics.lineTo(point[0], point[1]);
    }
    graphics.stroke(stroke);
  }
  const before = points.at(-3) ?? from;
  const angle = Math.atan2(to[1] - before[1], to[0] - before[0]);
  const size = (5 + width) * 1.5 * unit;
  const corner = (turn: number) => [
    to[0] - Math.cos(angle + turn) * size,
    to[1] - Math.sin(angle + turn) * size,
  ];
  graphics
    .poly([to[0], to[1], ...corner(0.42), ...corner(-0.42)])
    .fill(color)
    .stroke({ color: 0xffffff, width: unit });
}
