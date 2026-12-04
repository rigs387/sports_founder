// The sports' colors, hatches and glyphs (GDD v1.45 topic 9). Colors live in styles.css as
// --sport-<id> and --sport-<id>-ink; this file holds their fixed order and what draws each glyph.
//
// The palette was built with the dataviz validator (2026-12-04): the nine colors below, in
// SPORT_ORDER, pass every categorical check on the white card (worst adjacent CVD ΔE 12.3,
// normal-vision 19.3); every pair of sports that lead neighboring countries in played campaigns
// clears CVD ΔE 8.3; the US's leader (American football, plum) and Canada's (ice hockey, olive)
// sit at ΔE 21.4; the player, soccer, cricket and basketball (the chart's usual colored lines)
// pass all-pairs. Gold (soccer) and pink (basketball) are under 3:1 on white, so every place
// they mark also names the sport (labels, the table, the legend). The two reds, baseball and
// combat sports, are the only close pair: those sports never lead neighboring countries.

/** Every modeled sport in the palette's validated order: the player first, then the rivals. */
export const SPORT_ORDER = [
  "player",
  "cricket",
  "soccer",
  "baseball",
  "american-football",
  "ice-hockey",
  "combat-sports",
  "basketball",
  "rugby",
] as const;

/** A sport's fill color as a CSS value. */
export const sportColor = (sportId: string) => `var(--sport-${sportId})`;
/** The ink a glyph is drawn in on the sport's fill: dark on the light fills, white elsewhere. */
export const sportInk = (sportId: string) => `var(--sport-${sportId}-ink, #fff)`;

/** The hatch each sport wears on the "#1 sport" map with patterns on. */
export type HatchKind =
  | "dots"
  | "diagonal"
  | "antidiagonal"
  | "horizontal"
  | "vertical"
  | "crosshatch"
  | "grid"
  | "plus"
  | "rings";
export const SPORT_HATCH: Record<string, HatchKind> = {
  player: "dots",
  soccer: "diagonal",
  cricket: "antidiagonal",
  basketball: "horizontal",
  "ice-hockey": "vertical",
  "american-football": "crosshatch",
  baseball: "grid",
  rugby: "plus",
  "combat-sports": "rings",
};

/**
 * One stroke of a glyph on a 24 × 24 grid: outlined in the ink, filled with it where `fill` is
 * set, or cut back out in the sport's color where `cut` is set (details on a filled shape).
 */
export interface GlyphPart {
  d: string;
  fill?: boolean;
  cut?: boolean;
}

/**
 * Each rival's glyph: what the sport is played with. The player's glyph is its emblem's icon
 * (`EMBLEM_ICONS`), drawn by the same chip.
 */
export const SPORT_GLYPHS: Record<string, GlyphPart[]> = {
  // A ball with a pentagon at its heart.
  soccer: [
    { d: "M12 4 A8 8 0 1 1 11.99 4 Z" },
    { d: "M12 8.6 L15.2 10.9 L14 14.6 L10 14.6 L8.8 10.9 Z", fill: true },
  ],
  // A flat bat and its ball.
  cricket: [
    { d: "M4 20 L7.6 16.4" },
    {
      d: "M6.6 14.6 L14.6 6.6 Q15.6 5.6 16.6 6.6 L17.4 7.4 Q18.4 8.4 17.4 9.4 L9.4 17.4 Z",
      fill: true,
    },
    { d: "M18.4 16 A2.2 2.2 0 1 1 18.39 16 Z", fill: true },
  ],
  // A ball with its seams.
  basketball: [
    { d: "M12 4 A8 8 0 1 1 11.99 4 Z" },
    { d: "M12 4 V20 M4 12 H20" },
    { d: "M6.4 6.4 Q10 12 6.4 17.6 M17.6 6.4 Q14 12 17.6 17.6" },
  ],
  // A stick and a puck.
  "ice-hockey": [
    { d: "M9 3.5 L13.4 16.6 Q13.8 18 15.4 18 H20" },
    { d: "M3 17.4 A4 1.8 0 1 0 11 17.4 A4 1.8 0 1 0 3 17.4 Z", fill: true },
  ],
  // A pointed ball and its laces.
  "american-football": [
    { d: "M3.5 12 Q12 2.5 20.5 12 Q12 21.5 3.5 12 Z" },
    { d: "M8.5 12 H15.5 M10 10.4 V13.6 M12 10.4 V13.6 M14 10.4 V13.6" },
  ],
  // The diamond and a ball on the mound.
  baseball: [
    { d: "M12 3.5 L20.5 12 L12 20.5 L3.5 12 Z" },
    { d: "M12 9.6 A2.4 2.4 0 1 1 11.99 9.6 Z", fill: true },
  ],
  // The H of the posts.
  rugby: [{ d: "M7.5 3.5 V20.5 M16.5 3.5 V20.5 M7.5 13.5 H16.5" }],
  // A boxing glove.
  "combat-sports": [
    {
      d: "M7.5 20.5 V15.6 Q5 14.6 5 11.2 Q5 4.5 11.2 4.5 H13.6 Q19 4.5 19 10 V14 Q19 16.6 16.4 17 V20.5 Z",
      fill: true,
    },
    { d: "M7.5 17.6 H16.4 M8.8 12.6 Q11.8 13.4 12.8 10.4", cut: true },
  ],
};
