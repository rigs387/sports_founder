import type { BookEventKind } from "../../../content";

// The book's drawings (GDD v1.63): objects, never people. Each stands on the ground line at 0,0,
// at most 92 high and 108 wide, as [path, fill] with null for a line.

const RED = "#a8382e";
const BLUE = "#2c5f93";
const GOLD = "#c8952b";
const PAPER = "#f3e8cf";
const STONE = "#c9b78c";
const GREEN = "#4d7a4f";
const SLATE = "#5a6672";
const WOOD = "#7c5a22";
const INK = "#3a2f28";

export type Stroke = readonly [path: string, fill: string | null];

const DRAWINGS = {
  factory: [
    ["M-44 0V-46L-22-60V-46L0-60V-46L22-60V0Z", RED],
    ["M26 0V-84H40V0Z", BLUE],
    ["M33-86q10-10 20-4t18-8", null],
    ["M-34-30h12v12h-12zM-12-30h12v12h-12z", PAPER],
    ["M-4 0v-16h14v16", INK],
  ],
  schoolyard: [
    ["M-46 0V-40H46V0Z", RED],
    ["M-52-40L0-68L52-40Z", BLUE],
    ["M-8 0V-22H8V0Z", INK],
    ["M-36-28h14v14h-14zM22-28h14v14h-14z", PAPER],
    ["M0-68V-92", null],
    ["M0-92h20l-6 6 6 6H0Z", GOLD],
  ],
  beach: [
    ["M-52 0q24-12 52-8t52 8Z", STONE],
    ["M4-6L-12-82", null],
    ["M-50-54Q-44-90-12-84Q22-92 30-66Q8-74-10-62Q-30-70-50-54Z", RED],
    ["M-31-62Q-26-80-12-84Q0-78-10-62Q-20-68-31-62Z", PAPER],
    ["M22-16a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z", GOLD],
  ],
  barracks: [
    ["M-50 0V-34H50V0Z", STONE],
    ["M-54-34L-44-50H44L54-34Z", SLATE],
    ["M-40-24h12v10h-12zM-20-24h12v10h-12zM20-24h12v10h-12z", PAPER],
    ["M0 0V-20H14V0Z", INK],
    ["M-34-50V-90", null],
    ["M-34-90h28v16h-28Z", GREEN],
  ],
  green: [
    ["M-4 0V-34H6V0Z", WOOD],
    ["M0-90Q36-88 34-58Q34-34 2-34Q-32-34-32-60Q-32-88 0-90Z", GREEN],
    ["M-50 0V-14H-20V0M-50-9H-20", null],
    ["M24 0V-20H48V0ZM22-20L36-32L50-20Z", PAPER],
  ],
  docks: [
    ["M-52 0V-10H52V0Z", WOOD],
    ["M-40-10V-88H-32V-10Z", SLATE],
    ["M-46-88H34V-80H-46Z", GOLD],
    ["M26-80V-50", null],
    ["M12-50H40V-30H12Z", RED],
    ["M-18-10V-30H10V-10ZM14-10V-26H40V-10Z", BLUE],
  ],
  cup: [
    ["M-22-78H22Q22-38 0-36Q-22-38-22-78Z", GOLD],
    ["M-22-70q-18 2-14 18t18 10M22-70q18 2 14 18t-18 10", null],
    ["M-4-36h8v18h-8zM-18-18h36v18h-36z", BLUE],
  ],
  laurel: [
    ["M-8-4Q-46-26-30-78M8-4Q46-26 30-78", null],
    [
      "M-30-66q-16-4-16-14q14 0 16 14zM-34-50q-16-4-16-14q14 0 16 14zM-34-34q-16-4-16-14q14 0 16 14zM-26-18q-16-4-16-14q14 0 16 14zM30-66q16-4 16-14q-14 0-16 14zM34-50q16-4 16-14q-14 0-16 14zM34-34q16-4 16-14q-14 0-16 14zM26-18q16-4 16-14q-14 0-16 14z",
      GREEN,
    ],
    ["M0-62L6-48L21-47L9-37L13-22L0-31L-13-22L-9-37L-21-47L-6-48Z", GOLD],
  ],
  boat: [
    ["M-46-18H46L32 0H-32Z", RED],
    ["M-3-18V-88H3V-18Z", INK],
    ["M6-84Q44-58 38-26H6Z", PAPER],
    ["M-6-76Q-36-54-32-26H-6Z", BLUE],
    ["M-50 2q10-8 20 0t20 0 20 0 20 0 20 0", null],
  ],
  bird: [
    ["M-6-34Q-34-30-38-52Q-14-64 4-50Q6-74 16-84L36-78L20-74Q18-44 4-32Z", SLATE],
    ["M-10-34V0M0-33V0M-18 0h10M-4 0h12M-50-82l8 8m0-8l-8 8M42-52l8 8m0-8l-8 8", null],
  ],
  world: [
    ["M-36-50a36 36 0 1 0 72 0a36 36 0 1 0-72 0Z", BLUE],
    ["M-28-66q14-14 26-4t-8 18q-14 6-18-14zM4-44q16-10 24 2t-12 24q-12-6-12-26z", GREEN],
    ["M-20 0h40l-8-15h-24z", GOLD],
  ],
  bars: [
    ["M-44 0V-22H-20V0ZM-14 0V-44H10V0Z", STONE],
    ["M16 0V-74H42V0Z", BLUE],
    ["M17-80l12-12 12 12-4 0-8-6-8 6z", GOLD],
  ],
  song: [
    ["M-24-12V-70L26-82V-24", null],
    ["M-24-70L26-82V-70L-24-58Z", RED],
    ["M-44-10a11 8 0 1 0 22 0a11 8 0 1 0-22 0ZM6-22a11 8 0 1 0 22 0a11 8 0 1 0-22 0Z", BLUE],
  ],
  storm: [
    ["M-44-50q-4-24 20-22q10-20 32-10q28-4 30 18q12 20-12 22H-32q-14 0-12-8z", SLATE],
    ["M-4-40L-20-16H-4L-12 2L16-24H0L10-40Z", GOLD],
  ],
  broken: [
    ["M-50 0V-34Q-48-44-38-44H-8L-14-28L-2-16L-10 0Z", STONE],
    ["M50 0V-34Q48-44 38-44H4L-2-30L10-16L2 0Z", STONE],
    ["M-44-28h28M-44-16h34M16-28h28M18-16h26M-44-44V-70h16v10h-16M40-44V-66", null],
  ],
  ground: [
    ["M-50 0V-34Q-48-46-36-46H36Q48-46 50-34V0Z", STONE],
    ["M-44-32H44M-44-20H44", null],
    ["M-12 0V-16H12V0Z", INK],
    ["M-42-46V-74M42-46V-74", null],
    ["M-42-74h20l-5 6 5 6h-20ZM42-74h-20l5 6-5 6h20Z", RED],
  ],
  torch: [
    ["M-7 0L-12-46H12L7 0Z", WOOD],
    ["M0-92Q26-66 12-48H-12Q-28-62-10-74Q-8-64-2-64Q-8-80 0-92Z", RED],
    ["M1-74Q12-60 5-50H-6Q-12-60 1-74Z", GOLD],
  ],
  star: [["M0-92L12-62L44-60L19-40L28-8L0-26L-28-8L-19-40L-44-60L-12-62Z", GOLD]],
  flags: [
    ["M-38 0V-70M-14 0V-86M10 0V-70M34 0V-86", null],
    ["M-38-70l20 7-20 9z", RED],
    ["M-14-86l20 7-20 9z", BLUE],
    ["M10-70l20 7-20 9z", GREEN],
    ["M34-86l18 7-18 9z", GOLD],
  ],
  crown: [
    ["M-38-20L-46-72L-22-48L0-84L22-48L46-72L38-20Z", GOLD],
    ["M-38-20H38V-6H-38Z", RED],
    ["M-5-34a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z", PAPER],
  ],
  fallen: [
    ["M-46-4L-36-56L-14-34L12-64L22-30L50-46L36 0Z", SLATE],
    ["M-46-4L36 0L35 9L-47 6Z", RED],
    ["M-30-80l8 10M0-88v12M30-80l-8 10", null],
  ],
  suitcase: [
    ["M-14-56V-70H14V-56", null],
    ["M-44 0V-56H44V0Z", WOOD],
    ["M-30 0V-56H-22V0ZM22 0V-56H30V0Z", GOLD],
    ["M-12-40H14V-20H-12Z", PAPER],
  ],
  whistle: [
    ["M-8-58H46V-40H24Q26-8-8-6Q-40-8-40-34Q-38-58-8-58Z", RED],
    ["M-20-32a11 11 0 1 0 22 0a11 11 0 1 0-22 0Z", PAPER],
    ["M-44-62q-8-14 4-24M-30-68q-2-10 6-16", null],
  ],
  shield: [
    ["M-34-84H34V-44Q32-14 0 0Q-32-14-34-44Z", BLUE],
    ["M-34-84H0V0Q-32-14-34-44Z", GOLD],
  ],
  cracked: [
    ["M-34-84H2L-8-62L8-44L-6-26L2-1L0 0Q-32-14-34-44Z", SLATE],
    ["M10-84H40V-44Q38-16 10-3L2-24L16-44L2-62Z", STONE],
  ],
  lock: [
    ["M-20-46V-62Q-18-84 0-84Q18-84 20-62V-46", null],
    ["M-34 0V-46H34V0Z", GOLD],
    ["M-6-28a6 6 0 1 1 12 0L3-12H-3Z", INK],
  ],
  mountain: [
    ["M-52 0L-10-66L8-38L20-52L52 0Z", SLATE],
    ["M-21-48L-10-66L2-47L-8-42Z", PAPER],
    ["M-10-66V-92", null],
    ["M-10-92l20 6-20 8z", RED],
  ],
  chair: [
    ["M-28-18V-76Q-26-88 0-88Q26-88 28-76V-18Z", RED],
    ["M-42-8V-44Q-36-52-28-44V-28H28V-44Q36-52 42-44V-8Z", WOOD],
    ["M-36-8V0M36-8V0", null],
  ],
} as const satisfies Record<string, readonly Stroke[]>;

export type DrawingId = keyof typeof DRAWINGS;
export const drawing = (id: DrawingId): readonly Stroke[] => DRAWINGS[id];

const BIRTHPLACES: Readonly<Record<string, DrawingId>> = {
  schoolyard: "schoolyard",
  factory: "factory",
  beach: "beach",
  barracks: "barracks",
  "village-green": "green",
  docks: "docks",
};

const KINDS: Readonly<Record<Exclude<BookEventKind, "founded">, DrawingId>> = {
  firstChampion: "cup",
  firstAbroad: "boat",
  firstProfessional: "ground",
  firstStar: "star",
  titleRun: "laurel",
  unbeaten: "laurel",
  curse: "bird",
  chant: "song",
  hallOfFame: "star",
  championshipFounded: "world",
  firstWorldChampions: "world",
  homeChampions: "world",
  calledOff: "lock",
  passed: "bars",
  rankOneTaken: "crown",
  rankOneLost: "fallen",
  won: "crown",
  familyHandoff: "torch",
  seatMoved: "suitcase",
  ruleChanged: "whistle",
  reversal: "storm",
  groundsLost: "broken",
  eliteWon: "shield",
  eliteLost: "cracked",
  seasonLost: "lock",
  personReturned: "suitcase",
  everyCountry: "flags",
  legacyGoal: "mountain",
  birthplaceOutlived: "broken",
  anchorCollapse: "broken",
  retired: "chair",
};

/** What an event is drawn as; the founding is drawn as the sport's birthplace. */
export function drawingOf(kind: BookEventKind, birthplace: string): DrawingId {
  return kind === "founded" ? (BIRTHPLACES[birthplace] ?? "green") : KINDS[kind];
}

export type Paper = "photo" | "ticket" | "postcard" | "cutting";
const PAPERS: Partial<Record<BookEventKind, Paper>> = {
  founded: "photo",
  familyHandoff: "photo",
  personReturned: "photo",
  chant: "photo",
  retired: "photo",
  firstChampion: "ticket",
  titleRun: "ticket",
  firstWorldChampions: "ticket",
  homeChampions: "ticket",
  firstAbroad: "postcard",
  seatMoved: "postcard",
  everyCountry: "postcard",
};
/** What was kept of an event: a cutting from the sport's own news site unless it left something. */
export const paperOf = (kind: BookEventKind): Paper => PAPERS[kind] ?? "cutting";

/** Where an event is told in full (GDD v1.63); none for what only the book remembers. */
export type BookLink =
  | { almanac: string }
  | { page: "championship" }
  | { tab: "rules" | "traditions" };
const LINKS: Partial<Record<BookEventKind, BookLink>> = {
  firstChampion: { almanac: "almanac-roll-heading" },
  titleRun: { almanac: "almanac-roll-heading" },
  unbeaten: { almanac: "almanac-facts-heading" },
  firstStar: { almanac: "almanac-history-heading" },
  firstProfessional: { almanac: "almanac-history-heading" },
  hallOfFame: { almanac: "almanac-players-heading" },
  familyHandoff: { almanac: "almanac-people-heading" },
  personReturned: { almanac: "almanac-people-heading" },
  everyCountry: { almanac: "almanac-legacy-heading" },
  legacyGoal: { almanac: "almanac-legacy-heading" },
  passed: { almanac: "almanac-rivals-heading" },
  firstWorldChampions: { page: "championship" },
  homeChampions: { page: "championship" },
  curse: { tab: "traditions" },
  chant: { tab: "traditions" },
  groundsLost: { tab: "traditions" },
  ruleChanged: { tab: "rules" },
};
export const linkOf = (kind: BookEventKind): BookLink | null => LINKS[kind] ?? null;

/** Notes written for each kind of event: a second chapter about the same thing gets another. */
export const NOTES_PER_KIND = 2;

/** The height of the land, 0 to 1: how much of the world follows, steep while there are few. */
export const landHeight = (fans: number, people: number) =>
  Math.min(1, (Math.max(0, fans) / Math.max(1, people / 2)) ** 0.3);
