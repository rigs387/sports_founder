import type { CountrySnapshot, LeagueSnapshot, SpreadRoute, TurnSnapshot } from "../../../sim";
import { mapSettings } from "../map/model";

// The map lenses (GDD v1.48): what each colors, marks and names. Pure functions of the snapshot;
// WorldMap draws a LensView and LensKey lists it. The colors are --lens-* in styles.css, checked
// with the dataviz validator (2026-12-28) against the ocean and each other; a badge, a pattern or
// the key always says the same thing as the color.

export const LENS_IDS = ["fandom", "topSport", "health", "finances", "spread", "affinity"] as const;
export type LensId = (typeof LENS_IDS)[number];
/** The lenses with a key of their own; fandom and the #1 sport keep their earlier legends. */
export type KeyLensId = Exclude<LensId, "fandom" | "topSport">;

export const isKeyLens = (lens: LensId): lens is KeyLensId =>
  lens !== "fandom" && lens !== "topSport";

export const KEY_LENS_IDS: readonly KeyLensId[] = LENS_IDS.filter(isKeyLens);

/** One row of a lens's key. */
export interface LensClass {
  id: string;
  /** The fill's CSS variable. */
  color: string;
  /** The map pattern with patterns on (`patternTexture`), 0 for none. */
  pattern: number;
}

export interface LensBadge {
  glyph: string;
  color: string;
}

export interface LensView {
  id: KeyLensId;
  /** Whose leagues the health lens shows (GDD v1.50): "player", or a rival. */
  sportId: string;
  /** The key's rows, in order. */
  classes: LensClass[];
  /** Each country's fill, by class id. */
  fills: Map<string, string>;
  /** Countries in each row. A watched league counts under "watch" and keeps its tier's fill. */
  counts: Map<string, number>;
  badges: Map<string, LensBadge>;
  /** Countries ringed without a badge: Healthy leagues to watch. */
  rings: Set<string>;
  /** The countries the lens names, first the most pressing. */
  listed: string[];
}

const TROUBLE_GLYPHS = { money: "$", fans: "♥", resentment: "⌂", recovering: "↑" } as const;
export const FOCUS_GLYPH = "★";

const band = (value: number, bands: readonly number[]) =>
  bands.filter((threshold) => value >= threshold).length;

const HEALTH: LensClass[] = [
  { id: "near-collapse", color: "--lens-collapse", pattern: 6 },
  { id: "struggling", color: "--lens-struggling", pattern: 5 },
  { id: "watch", color: "--lens-struggling", pattern: 0 },
  { id: "elite", color: "--lens-tier-3", pattern: 4 },
  { id: "professional", color: "--lens-tier-2", pattern: 3 },
  { id: "semi-pro", color: "--lens-tier-1", pattern: 2 },
  { id: "amateur", color: "--lens-tier-0", pattern: 1 },
  { id: "none", color: "--lens-none", pattern: 0 },
];
const FINANCES: LensClass[] = [
  ...[4, 3, 2, 1, 0].map((i) => ({ id: `band-${i}`, color: `--lens-fund-${i}`, pattern: i + 1 })),
  { id: "loss", color: "--lens-collapse", pattern: 6 },
  { id: "none", color: "--lens-none", pattern: 0 },
];
const SPREAD: LensClass[] = [
  { id: "proximity", color: "--lens-proximity", pattern: 3 },
  { id: "language", color: "--lens-language", pattern: 2 },
  { id: "media", color: "--lens-media", pattern: 4 },
  { id: "local", color: "--lens-local", pattern: 5 },
  { id: "full", color: "--lens-full", pattern: 1 },
  { id: "barely", color: "--lens-none", pattern: 0 },
];
const AFFINITY: LensClass[] = [
  ...[4, 3, 2, 1, 0].map((i) => ({ id: `fit-${i}`, color: `--lens-fit-${i}`, pattern: i + 1 })),
  { id: "undiscovered", color: "--lens-fog", pattern: 0 },
];
export const LENS_CLASSES: Record<KeyLensId, LensClass[]> = {
  health: HEALTH,
  finances: FINANCES,
  spread: SPREAD,
  affinity: AFFINITY,
};
export const routeColor = (route: SpreadRoute | "local") => `--lens-${route}`;

export const leagueProfit = (league: LeagueSnapshot) =>
  league.revenuePerQuarter - league.runningCostPerQuarter;
export const fundIncome = (league: LeagueSnapshot) => league.fund.dues + league.fund.levy;
export const savingsFull = (league: LeagueSnapshot) =>
  league.cash >= mapSettings.lenses.finances.fullShare * league.reserve;
/** Quarters until the league's savings fill at today's profit, or null if they are full or not filling. */
export function quartersToFull(league: LeagueSnapshot): number | null {
  const profit = leagueProfit(league);
  if (savingsFull(league) || profit <= 0) return null;
  return Math.ceil((league.reserve - league.cash) / profit);
}
/** What every league pays the fund a quarter, by source. */
export function fundTotals(snapshot: TurnSnapshot): { dues: number; levy: number; total: number } {
  let dues = 0;
  let levy = 0;
  for (const { league } of snapshot.countries)
    if (league) {
      dues += league.fund.dues;
      levy += league.fund.levy;
    }
  return { dues, levy, total: dues + levy };
}

export const barelyReached = (country: CountrySnapshot) =>
  country.spread.level < mapSettings.lenses.spread.barely;
export const reachFull = (country: CountrySnapshot) =>
  country.spread.level >= mapSettings.lenses.spread.full;
export function strongestRoute(country: CountrySnapshot): SpreadRoute | "local" {
  const { routes } = country.spread;
  return (["local", "proximity", "language", "media"] as const).reduce((best, route) =>
    routes[route] > routes[best] ? route : best,
  );
}
export const namedSources = (country: CountrySnapshot) =>
  country.spread.sources.filter(
    (source) => source.share >= mapSettings.lenses.spread.minSourceShare,
  );

export const fitBand = (country: CountrySnapshot) =>
  band(country.affinity, mapSettings.lenses.affinity.fitBands);
export const fitDiscovered = (country: CountrySnapshot) =>
  country.share >= mapSettings.lenses.affinity.discoveredShare;
/** The average fandom strength of the discovered countries in each fit band. */
export function fitAverages(snapshot: TurnSnapshot): number[] {
  const sums = [0, 0, 0, 0, 0].map(() => ({ share: 0, count: 0 }));
  for (const country of snapshot.countries) {
    const sum = sums[fitBand(country)];
    if (!sum || !fitDiscovered(country)) continue;
    sum.share += country.share;
    sum.count += 1;
  }
  return sums.map(({ share, count }) => (count > 0 ? share / count : 0));
}

export const rivalLeagueIn = (country: CountrySnapshot, sportId: string) =>
  country.rivalLeagues.find((league) => league.sportId === sportId);

interface Placed {
  fill: string;
  /** The key row, when it is not the fill's. */
  row?: string;
  badge?: LensBadge;
}

function placeHealth({ league }: CountrySnapshot): Placed {
  if (!league) return { fill: "none" };
  const { reason, watch } = league.trouble;
  if (league.health === "healthy") return { fill: league.tier, row: watch ? "watch" : undefined };
  return {
    fill: league.health,
    badge: {
      glyph: TROUBLE_GLYPHS[reason ?? "recovering"],
      color: league.health === "struggling" ? "--lens-struggling" : "--lens-collapse",
    },
  };
}

/** A rival's leagues in the same colors (GDD v1.50): only money troubles them. */
function placeRivalHealth(country: CountrySnapshot, sportId: string): Placed {
  const league = rivalLeagueIn(country, sportId);
  if (!league) return { fill: "none" };
  if (league.health === "healthy") return { fill: league.tier };
  return {
    fill: league.health,
    badge: {
      glyph: TROUBLE_GLYPHS.money,
      color: league.health === "struggling" ? "--lens-struggling" : "--lens-collapse",
    },
  };
}

function placeFinances({ league }: CountrySnapshot, total: number): Placed {
  if (!league) return { fill: "none" };
  if (leagueProfit(league) < 0)
    return { fill: "loss", badge: { glyph: TROUBLE_GLYPHS.money, color: "--lens-collapse" } };
  const share = total > 0 ? fundIncome(league) / total : 0;
  return { fill: `band-${band(share, mapSettings.lenses.finances.shareBands)}` };
}

function placeSpread(country: CountrySnapshot): Placed {
  const fill = barelyReached(country)
    ? "barely"
    : reachFull(country)
      ? "full"
      : strongestRoute(country);
  return country.focused ? { fill, badge: { glyph: FOCUS_GLYPH, color: "--ink" } } : { fill };
}

function listCountries(id: KeyLensId, snapshot: TurnSnapshot): CountrySnapshot[] {
  const { countries } = snapshot;
  switch (id) {
    case "health": {
      // Near-Collapse first, the recovering last, the biggest leagues first within each.
      const urgency = ({ league }: CountrySnapshot) =>
        league?.health === "near-collapse" ? 0 : league?.trouble.reason === "recovering" ? 2 : 1;
      return countries
        .filter(({ league }) => league && league.health !== "healthy")
        .sort(
          (a, b) =>
            urgency(a) - urgency(b) ||
            (b.league?.revenuePerQuarter ?? 0) - (a.league?.revenuePerQuarter ?? 0),
        );
    }
    case "finances": {
      const pays = ({ league }: CountrySnapshot) => (league ? fundIncome(league) : 0);
      return countries.filter((c) => pays(c) > 0).sort((a, b) => pays(b) - pays(a));
    }
    case "spread":
      return countries.filter((c) => !reachFull(c)).sort((a, b) => b.population - a.population);
    case "affinity": {
      const averages = fitAverages(snapshot);
      const missing = (c: CountrySnapshot) =>
        c.population * ((averages[fitBand(c)] ?? 0) - c.share);
      const good = mapSettings.lenses.affinity.fitBands[2] ?? 1;
      return countries
        .filter((c) => fitDiscovered(c) && c.affinity >= good && missing(c) > 0)
        .sort((a, b) => missing(b) - missing(a));
    }
  }
}

/** A rival's leagues in trouble, the nearest to collapse first, then the biggest. */
function listRivalHealth(snapshot: TurnSnapshot, sportId: string): CountrySnapshot[] {
  const rung = (c: CountrySnapshot) => Number(rivalLeagueIn(c, sportId)?.health === "struggling");
  const fans = (c: CountrySnapshot) => c.sports.find((s) => s.sportId === sportId)?.hardcore ?? 0;
  return snapshot.countries
    .filter((c) => (rivalLeagueIn(c, sportId)?.health ?? "healthy") !== "healthy")
    .sort((a, b) => rung(a) - rung(b) || fans(b) - fans(a));
}

/** `sportId` is whose leagues the health lens shows; the other lenses are always the player's. */
export function lensView(id: KeyLensId, snapshot: TurnSnapshot, sportId = "player"): LensView {
  const rival = id === "health" && sportId !== "player";
  const fills = new Map<string, string>();
  const counts = new Map<string, number>();
  const badges = new Map<string, LensBadge>();
  const rings = new Set<string>();
  const total = id === "finances" ? fundTotals(snapshot).total : 0;
  for (const country of snapshot.countries) {
    const placed: Placed =
      id === "health"
        ? rival
          ? placeRivalHealth(country, sportId)
          : placeHealth(country)
        : id === "finances"
          ? placeFinances(country, total)
          : id === "spread"
            ? placeSpread(country)
            : { fill: fitDiscovered(country) ? `fit-${fitBand(country)}` : "undiscovered" };
    fills.set(country.countryId, placed.fill);
    const row = placed.row ?? placed.fill;
    counts.set(row, (counts.get(row) ?? 0) + 1);
    if (placed.badge) badges.set(country.countryId, placed.badge);
    if (row === "watch") rings.add(country.countryId);
  }
  // Every troubled league is listed; the other lists stop where they stop being useful.
  const listed = (rival ? listRivalHealth(snapshot, sportId) : listCountries(id, snapshot)).map(
    (country) => country.countryId,
  );
  return {
    id,
    sportId: rival ? sportId : "player",
    // Watching is for the player's own leagues.
    classes: rival ? HEALTH.filter((row) => row.id !== "watch") : LENS_CLASSES[id],
    fills,
    counts,
    badges,
    rings,
    listed: id === "health" ? listed : listed.slice(0, mapSettings.lenses.listed),
  };
}
