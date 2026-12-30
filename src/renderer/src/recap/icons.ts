import type { RecapMarkKind } from "../../../sim";

// The turn recap's marks (GDD v1.51), on a 28 × 28 grid: a plus for a first following, a shield with
// an arrow for a league, a down triangle for lost ground. Drawn on the map (`map/recap-marks.ts`) and
// in the bottom bar's line from the same shapes; a new #1 is a sport's chip.

/** Sides of the grid the shapes are drawn on. */
export const ICON_GRID = 28;

/** The gold edge of a mark with a story to read, around its grid. */
export const STORY_EDGE = { color: "#e39b17", width: 3, out: 3.2, radius: 10 };

export interface IconPart {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
}

export const RECAP_ICONS: Record<Exclude<RecapMarkKind, "leader">, IconPart[]> = {
  following: [
    { d: "M14 2 A12 12 0 1 1 13.99 2 Z", fill: "#fff", stroke: "#167165", width: 3 },
    { d: "M14 8 V20 M8 14 H20", stroke: "#167165", width: 3.4 },
  ],
  league: [
    {
      d: "M3 3 H25 V15 C25 21 20 24 14 26 C8 24 3 21 3 15 Z",
      fill: "#213e6a",
      stroke: "#fff",
      width: 2,
    },
    { d: "M14 19 V9 M9 14 L14 9 L19 14", stroke: "#fff", width: 3 },
  ],
  // The color of a reversal: ground being lost.
  ground: [{ d: "M2 4 H26 L14 26 Z", fill: "#74154f", stroke: "#fff", width: 2.4 }],
};
