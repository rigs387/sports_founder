import {
  type Config,
  deriveWorld,
  type Genome,
  type World,
  type WorldContent,
} from "../src/content";
import { loadWorldFromDisk } from "../src/runner/content-from-disk";
import {
  type CampaignSetup,
  defaultGenome,
  type GameState,
  newCulture,
  newHallOfFame,
  newLegacy,
  newStandouts,
  newWorldChampionship,
  priceIncome,
} from "../src/sim";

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

/** The culture an older save gains on loading (format 18): none yet, facts counted from now. */
export function migratedCulture(state: GameState) {
  return newCulture(
    state.seed,
    state.flagship.season,
    state.landmarks.length,
    state.quarter,
    world,
  );
}

/** The Hall of Fame an older save gains on loading (format 23): empty, counting from now. */
export function migratedHall(state: GameState) {
  return newHallOfFame(state.flagship.season);
}

/** The standouts an older save gains on loading (format 27): none yet, aged from now. */
export function migratedStandouts(state: GameState) {
  return newStandouts(state.seed, state.flagship.season);
}

/** The legacy record an older save gains on loading (format 32): nothing met yet. */
export function migratedLegacy() {
  return newLegacy();
}

/** The World Championship an older save gains on loading (format 29): not founded. */
export function migratedChampionship(state: GameState) {
  return newWorldChampionship(state.seed);
}

/** Awards as an older save gains them on loading (format 24): no winners and no award facts. */
export function awardless(state: GameState): GameState {
  const told = (list: GameState["events"]["pending"]) =>
    list.map((event) =>
      event.facts.season
        ? {
            ...event,
            facts: { ...event.facts, season: { ...event.facts.season, playerOfSeasonId: null } },
          }
        : event,
    );
  return {
    ...state,
    events: {
      ...state.events,
      pending: told(state.events.pending),
      history: told(state.events.history),
    },
    flagship: {
      ...state.flagship,
      seasons: state.flagship.seasons.map((summary) => ({ ...summary, playerOfSeason: null })),
    },
    hallOfFame: {
      ...state.hallOfFame,
      inductees: state.hallOfFame.inductees.map((inductee) =>
        inductee.facts ? { ...inductee, facts: { ...inductee.facts, awards: 0 } } : inductee,
      ),
    },
  };
}

/** Leagues as an older save gains them on loading (format 22): level 1, nothing built, no record. */
export function venueless(state: GameState): GameState["countries"] {
  return state.countries.map((country) =>
    country.league
      ? {
          ...country,
          league: { ...country.league, venue: { level: 1, building: null, record: null } },
        }
      : country,
  );
}

/** Seasons as an older save gains them on loading (format 22): no crowd, no record. */
export function crowdless(seasons: GameState["flagship"]["seasons"]) {
  return seasons.map((season) => ({ ...season, crowd: null, recordCrowd: false }));
}

/**
 * The world without the flagship's ways of reaching fans: no season, star or tradition cards, no
 * tradition effects, no broadcast, no star wages and no growth from investment (GDD v1.15, v1.16,
 * v1.22, v1.23, v1.30, v1.44). Its matches alone must
 * leave the world as it was.
 */
export function cardless(base: World): World {
  const { culture, flagship } = base.config;
  const silent = { amateur: 0, "semi-pro": 0, professional: 0, elite: 0 };
  return {
    ...base,
    config: {
      ...base.config,
      culture: {
        ...culture,
        turnoverCut: 0,
        poachCut: 0,
        pilgrimage: 0,
        seatWeight: 0,
        // Curses raise turnover where they are held (GDD v1.35).
        curse: { ...culture.curse, turnoverPenalty: 0 },
      },
      hallOfFame: { ...base.config.hallOfFame, shrineWeight: 0 },
      flagship: {
        ...flagship,
        broadcast: { ...flagship.broadcast, ceiling: silent },
        payroll: { ...flagship.payroll, wageShare: 0 },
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
        (card) => !["seasonEnd", "star", "tradition", "award", "relocation"].includes(card.trigger),
      ),
    },
  };
}

/** The events without tradition cards: what a save older than format 18 could hold. */
/**
 * The events without Hall of Fame cards: what a save older than format 23 could hold (since GDD
 * v1.35 the first star, and so a Hall class with it, comes in the first season).
 */
export function withoutHallEvents(state: GameState): GameState {
  const keep = (list: GameState["events"]["pending"]) =>
    list.filter((event) => event.facts.hall === null);
  const { events } = state;
  return {
    ...state,
    events: { ...events, pending: keep(events.pending), history: keep(events.history) },
  };
}

/** The events without star cards: what a save older than format 15 could hold (GDD v1.35 makes
 * stars from the first season, so short campaigns now have them). */
export function withoutStarEvents(events: GameState["events"]): GameState["events"] {
  const keep = (list: GameState["events"]["pending"]) =>
    list.filter((event) => event.facts.star === null);
  return { ...events, pending: keep(events.pending), history: keep(events.history) };
}

export function withoutTraditionEvents(events: GameState["events"]): GameState["events"] {
  const keep = (list: GameState["events"]["pending"]) =>
    list.filter((event) => event.facts.tradition === null);
  return { ...events, pending: keep(events.pending), history: keep(events.history) };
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
