// Club crests (GDD v1.55), drawn from a club's id and name: nothing is saved. Clubs whose ids are close
// (a league's first clubs) never share both colors and shape. Every first color carries white text.

export const CREST_COLORS: readonly (readonly [string, string])[] = [
  ["#14665a", "#0b3f4c"],
  ["#8c2f39", "#3b2530"],
  ["#244c8f", "#16305e"],
  ["#7a4a12", "#4a2c0a"],
  ["#4f3a7a", "#2b2450"],
  ["#1f5d2e", "#123a1c"],
  ["#7b2560", "#47143a"],
  ["#0f5873", "#083646"],
  ["#33424f", "#1a242d"],
  ["#8a3d1c", "#52220d"],
];
export const CREST_SHAPES: readonly string[] = [
  "M50 5 90 18V50C90 74 72 89 50 96 28 89 10 74 10 50V18Z",
  "M50 5A45 45 0 1 1 49.9 5Z",
  "M50 4 96 50 50 96 4 50Z",
  "M12 8H88V60L50 95 12 60Z",
];

export interface Crest {
  colors: readonly [string, string];
  shape: string;
  initials: string;
}

const first = (word: string) => [...word][0]?.toLocaleUpperCase() ?? "";

export function crestOf(club: { id: number; place: string; nickname: string }): Crest {
  const colors = CREST_COLORS[club.id % CREST_COLORS.length] ?? ["#244c8f", "#16305e"];
  const turn = club.id + Math.floor(club.id / CREST_COLORS.length);
  return {
    colors,
    shape: CREST_SHAPES[turn % CREST_SHAPES.length] ?? "",
    initials: first(club.place) + first(club.nickname),
  };
}

/** A country's shield: colors from its name, never a real federation's. */
export function countryCrest(name: string): Crest {
  const key = [...name].reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0);
  return {
    colors: CREST_COLORS[key % CREST_COLORS.length] ?? ["#244c8f", "#16305e"],
    shape: CREST_SHAPES[1] ?? "",
    initials: [...name].slice(0, 2).join("").toLocaleUpperCase(),
  };
}

/** The colors two sides wear; of one color, the second wears its dark half. */
export const sideColors = (
  a: Pick<Crest, "colors">,
  b: Pick<Crest, "colors">,
): [string, string] => [a.colors[0], a.colors[0] === b.colors[0] ? b.colors[1] : b.colors[0]];
