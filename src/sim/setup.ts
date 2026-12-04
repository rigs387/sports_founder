import { genomeSchema, startingRivalFanCounts } from "../content";
import { newAgreement } from "./agreement";
import { tierEntry } from "./calendar";
import { newCulture } from "./culture";
import { newDirectors } from "./directors";
import { emptyEvents } from "./events-state";
import { newFederation } from "./federation";
import { newFlagship } from "./flagship";
import { newGrowth } from "./growth";
import { newHallOfFame } from "./hall-of-fame";
import { defaultIdentitySetup, foundSport, identityProblems } from "./identity";
import { newLeague } from "./leagues";
import { newLegacy } from "./legacy";
import { landmarks } from "./records";
import { newFront, newRivalState } from "./rivals";
import { createRngState, MAX_SEED } from "./rng";
import { newStandouts } from "./standouts";
import {
  type CampaignSetup,
  type CountryState,
  type GameState,
  type Genome,
  OTHER_SPORT_ID,
  PLAYER_SPORT_ID,
  SEASON_FORMATS,
  type SportState,
  type World,
} from "./types";
import { newWorldChampionship } from "./world-championship";

export function createCampaign(world: World, setup: CampaignSetup): GameState {
  if (!Number.isInteger(setup.seed) || setup.seed < 0 || setup.seed > MAX_SEED) {
    throw new Error(`Seed must be an integer from 0 to ${MAX_SEED} (got ${setup.seed})`);
  }
  const anchorIndex = world.countries.findIndex((country) => country.id === setup.anchorCountryId);
  if (anchorIndex < 0) {
    throw new Error(`Unknown anchor country "${setup.anchorCountryId}"`);
  }
  const genome = genomeSchema.safeParse(setup.genome);
  if (!genome.success) {
    const details = genome.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid genome: ${details.join("; ")}`);
  }

  const seasonFormat = setup.seasonFormat ?? "european";
  if (!SEASON_FORMATS.includes(seasonFormat)) {
    throw new Error(`Unknown season format "${String(seasonFormat)}"`);
  }

  const identitySetup =
    setup.identity ?? defaultIdentitySetup(world, setup.seed, setup.anchorCountryId);
  const identityIssues = identityProblems(identitySetup, world, setup.anchorCountryId);
  if (identityIssues.length > 0) {
    throw new Error(`Invalid sport identity: ${identityIssues.join("; ")}`);
  }

  const { start } = world.config;
  const sports: SportState[] = [
    { id: PLAYER_SPORT_ID, kind: "player" },
    ...world.rivals.map((rival): SportState => ({ id: rival.id, kind: "rival" })),
    { id: OTHER_SPORT_ID, kind: "other" },
  ];

  const countries = world.countries.map((country, index): CountryState => {
    const isAnchor = index === anchorIndex;
    return {
      countryId: country.id,
      fans: sports.map((sport) => {
        if (sport.kind === "player") {
          return {
            sportId: sport.id,
            casual: isAnchor ? start.anchorCasualFans : 0,
            hardcore: isAnchor ? start.anchorHardcoreFans : 0,
          };
        }
        if (sport.kind === "other") {
          const share = world.derived[index]?.otherHardcoreShare ?? 0;
          return {
            sportId: sport.id,
            casual: 0,
            hardcore: Math.floor(country.population * share),
          };
        }
        const counts = startingRivalFanCounts(
          country.population,
          country.startingRivalFans[sport.id],
        );
        return { sportId: sport.id, casual: counts.casual, hardcore: counts.hardcore };
      }),
      // The anchor starts with a tiny founding Amateur league (GDD Starting state).
      league: isAnchor ? newLeague(world, index, 0, start.anchorHardcoreFans, []) : null,
      leaguesFolded: 0,
      formationReadyQuarter: 0,
      // No rival is paying attention yet, and no countermove is in effect.
      defense: world.rivals.map((rival) => newFront(rival.id)),
      countermoves: [],
    };
  });

  // The first focus slot starts on the anchor (GDD Starting state); any others start empty.
  const slots = tierEntry(start.startingTier, world.config).focusSlots;
  const focus: (string | null)[] = Array.from({ length: slots }, (_, i) =>
    i === 0 ? setup.anchorCountryId : null,
  );

  const founded: Omit<
    GameState,
    | "identity"
    | "rules"
    | "culture"
    | "hallOfFame"
    | "standouts"
    | "worldChampionship"
    | "legacy"
    | "agreement"
    | "directors"
    | "resentment"
    | "federation"
  > = {
    seed: setup.seed,
    rng: createRngState(setup.seed),
    anchorCountryId: setup.anchorCountryId,
    genome: genome.data,
    turn: 1,
    quarter: 0,
    ppTier: start.startingTier,
    tierTrack: {
      peakTier: start.startingTier,
      lastChangeTurn: null,
      pendingTierUp: null,
      turnsBelowLine: 0,
      slotsToDrop: 0,
    },
    focus,
    growthNodes: [],
    growth: newGrowth(world),
    win: { atTop: false, turnsHeld: 0, won: null },
    outcome: null,
    sports,
    // Rival genomes start from content and become campaign state (rule copying changes them).
    rivals: world.rivals.map((rival) => newRivalState(rival.id, rival.genome)),
    countries,
    landmarks: [landmarks.leagueFormed(1, 0, setup.anchorCountryId, false)],
    yearly: [],
    events: emptyEvents(1),
    seasonFormat,
    // The anchor's founding league is the flagship from turn 1 (GDD v1.11).
    flagship: newFlagship(
      world,
      setup.seed,
      setup.anchorCountryId,
      "amateur",
      0,
      genome.data.scoring,
    ),
  };
  // Key order follows the save schema, so a new campaign re-serializes byte-identically.
  return {
    ...foundSport(founded, world, identitySetup),
    rules: { amendments: [], proposal: null },
    culture: newCulture(setup.seed, 1, founded.landmarks.length, 0, world),
    hallOfFame: newHallOfFame(1),
    standouts: newStandouts(setup.seed, 1),
    worldChampionship: newWorldChampionship(setup.seed),
    legacy: newLegacy(),
    agreement: newAgreement(setup.seed),
    directors: newDirectors(setup.seed),
    resentment: { value: 0, tendedQuarter: 0 },
    federation: newFederation(
      world,
      world.countries.findIndex((country) => country.id === setup.anchorCountryId),
    ),
  };
}

/** The default genome: the first quick-start preset in content. */
export function defaultGenome(world: World): Genome {
  const preset = world.genome.presets[0];
  if (!preset) throw new Error("Content has no genome presets");
  return preset.genome;
}
