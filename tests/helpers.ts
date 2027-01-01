import {
  type Config,
  deriveWorld,
  type Genome,
  type World,
  type WorldContent,
} from "../src/content";
import { loadWorldFromDisk } from "../src/runner/content-from-disk";
import { type CampaignSetup, defaultGenome, type GameState, priceIncome } from "../src/sim";

export const world = loadWorldFromDisk();

export const firstAnchor = world.countries[0]?.id ?? "missing-country";

export const baseGenome: Genome = defaultGenome(world);

// Anchors spanning the world's extremes: tiny and huge, rich and poor, cold and hot, dense and
// sparse. Per-anchor sweeps use only these; never sweep campaigns over all 213 markets.
export const sweepAnchors: string[] = [
  "tuvalu",
  "china",
  "india",
  "united-states",
  "brazil",
  "ecuador",
  "iceland",
  "chad",
  "singapore",
  "qatar",
  "mongolia",
];

export function setupFor(seed: number, anchorCountryId = firstAnchor, genome = baseGenome) {
  return { seed, anchorCountryId, genome } satisfies CampaignSetup;
}

export function presetGenome(id: string): Genome {
  const preset = world.genome.presets.find((candidate) => candidate.id === id);
  if (!preset) throw new Error(`No preset "${id}" in content`);
  return preset.genome;
}

/** A copy of `base` with one edit to its content, re-derived. The original is untouched. */
export function withWorld(base: World, edit: (content: WorldContent) => void): World {
  const copy: WorldContent = structuredClone({
    countries: base.countries,
    rivals: base.rivals,
    otherSports: base.otherSports,
    genome: base.genome,
    growthTree: base.growthTree,
    events: base.events,
    identity: base.identity,
    names: base.names,
    places: base.places,
    sources: base.sources,
    config: base.config,
  });
  edit(copy);
  return deriveWorld(copy);
}

/** A copy of `base` with one config change applied. The original is untouched. */
export function withConfig(base: World, change: (config: Config) => void): World {
  return withWorld(base, (content) => change(content.config));
}

export function countryIndex(w: World, id: string): number {
  const index = w.countries.findIndex((country) => country.id === id);
  if (index < 0) throw new Error(`No country "${id}" in content`);
  return index;
}

/**
 * The world without the flagship's ways of reaching fans: no season, star or tradition cards, no
 * tradition effects, no broadcast, no star wages and no growth from investment (GDD v1.15, v1.16,
 * v1.22, v1.23, v1.30, v1.44). Its matches alone must
 * leave the world as it was.
 */
export function cardless(base: World): World {
  const { culture, flagship } = base.config;
  const silent = { amateur: 0, "semi-pro": 0, "minor-pro": 0, professional: 0 };
  return {
    ...base,
    config: {
      ...base.config,
      culture: {
        ...culture,
        turnoverCut: 0,
        poachCut: 0,
        // No tradition with a story is born (GDD v1.60).
        places: silent,
        seatWeight: 0,
        // Curses raise turnover where they are held (GDD v1.35).
        curse: { ...culture.curse, turnoverPenalty: 0 },
      },
      hallOfFame: { ...base.config.hallOfFame, shrineWeight: 0 },
      flagship: {
        ...flagship,
        broadcast: { ...flagship.broadcast, ceiling: silent },
        payroll: { ...flagship.payroll, wageShare: 0, incomeShare: 0 },
      },
    },
    // Card Prestige is invested (GDD v1.44), and the flagship decides which cards come: with no
    // efficiency and no level ever reached, investment leaves the world alone.
    growthTree: {
      ...base.growthTree,
      efficiency: {
        ...base.growthTree.efficiency,
        tracks: { grassroots: [], media: [], institutions: [], culture: [] },
      },
      nodes: base.growthTree.nodes.map((node) => ({ ...node, quarters: 1e9 })),
    },
    events: {
      ...base.events,
      cards: base.events.cards.filter(
        // A club relocation (GDD v1.41) is asked from the table and moves fans.
        (card) =>
          ![
            "seasonEnd",
            "star",
            "tradition",
            "award",
            "relocation",
            // Told from the table, or in turns the season leaves quiet (GDD v1.54).
            "race",
            "founder",
            "founderReturn",
          ].includes(card.trigger),
      ),
    },
  };
}

/** The world with every rival's trend at 0 (GDD v1.47 topic 3.3): the 2026 world rests. */
export function noTrends(base: World): World {
  return withWorld(base, (content) => {
    for (const rival of content.rivals) {
      rival.trends = {
        continents: Object.fromEntries(
          Object.keys(rival.trends.continents).map((key) => [key, 0]),
        ) as typeof rival.trends.continents,
        countries: {},
      };
    }
  });
}

/**
 * The campaign with the player's sport removed: no fans, no focus slot, no league (the drift
 * check's world, GDD v1.47). Rivals convert on the player's base rates, so zeroing those rates
 * would freeze the rivals too; remove the player instead.
 */
export function withoutPlayer(state: GameState): GameState {
  return {
    ...state,
    focus: state.focus.map(() => null),
    countries: state.countries.map((country) => ({
      ...country,
      league: null,
      fans: country.fans.map((fans, s) => (s === 0 ? { ...fans, casual: 0, hardcore: 0 } : fans)),
    })),
  };
}

/** The state with the federation fund holding `cash` (GDD v1.44): money for focus and fund cards. */
export function funded(state: GameState, cash = 1e9): GameState {
  return { ...state, federation: { ...state.federation, cash } };
}

/** The state with the seat league holding `cash` (GDD v1.44): money for backing and seat cards. */
export function seatFunded(state: GameState, cash = 1e9): GameState {
  return {
    ...state,
    countries: state.countries.map((country) =>
      country.countryId === state.flagship.countryId && country.league
        ? { ...country, league: { ...country.league, cash } }
        : country,
    ),
  };
}

/** Units invested in all growth tracks (GDD v1.44), from a state or a snapshot. */
export function invested(state: { growth: GameState["growth"] | { units: number }[] }): number {
  const tracks = Array.isArray(state.growth) ? state.growth : Object.values(state.growth);
  return tracks.reduce((sum, track) => sum + track.units, 0);
}

/** The Prestige invested between two states, at the earlier state's base income (GDD v1.44). */
export function ppInvested(before: GameState, after: GameState, at: World = world): number {
  return (invested(after) - invested(before)) * priceIncome(before, at);
}
