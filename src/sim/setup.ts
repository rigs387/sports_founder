import { genomeSchema } from "../content";
import { newAgreement } from "./agreement";
import { newBudget } from "./budget";
import { tierEntry } from "./calendar";
import { newCulture } from "./culture";
import { newDirectors } from "./directors";
import { newElite } from "./elite";
import { emptyEvents } from "./events-state";
import { campaignSports, startingFans } from "./fan-model";
import { newFanVoices } from "./fan-voices";
import { newFederation } from "./federation";
import { newFlagship } from "./flagship";
import { newFounder } from "./founder";
import { newGrowth } from "./growth";
import { newHallOfFame } from "./hall-of-fame";
import { defaultIdentitySetup, foundSport, identityProblems } from "./identity";
import { newLeague } from "./leagues";
import { newLegacy } from "./legacy";
import { newLifeStories } from "./life-stories";
import { newRecap } from "./recap";
import { landmarks } from "./records";
import { newReversals } from "./reversals";
import { newRivalLeagues } from "./rival-leagues";
import { newRivalStars } from "./rival-stars";
import { newRivalTraditions } from "./rival-traditions";
import { newFront, newRivalState } from "./rivals";
import { createRngState, MAX_SEED } from "./rng";
import { newStandouts } from "./standouts";
import { newStarStories } from "./star-facts";
import { newSwings } from "./swings";
import { newTraditionStories } from "./tradition-stories";
import {
  type CampaignSetup,
  type CountryState,
  type GameState,
  type Genome,
  PLAYER_INDEX,
  SEASON_FORMATS,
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
  // The real 2026 fans (src/sim/fan-model.ts, also what the correction is solved at), and the
  // player's founding fans at the anchor.
  const sports = campaignSports(world);
  const countries = world.countries.map((country, index): CountryState => {
    const isAnchor = index === anchorIndex;
    return {
      countryId: country.id,
      fans: startingFans(world, index, sports).map((fans, s) =>
        s === PLAYER_INDEX && isAnchor
          ? { ...fans, casual: start.anchorCasualFans, hardcore: start.anchorHardcoreFans }
          : fans,
      ),
      // The anchor starts with a tiny founding Amateur league (GDD Starting state).
      league: isAnchor ? newLeague(world, index, 0, start.anchorHardcoreFans, []) : null,
      leaguesFolded: 0,
      formationReadyQuarter: 0,
      // No rival is paying attention yet, and no countermove is in effect.
      defense: world.rivals.map((rival) => newFront(rival.id)),
      contests: [],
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
    | "budget"
    | "elite"
    | "swings"
    | "topFight"
    | "reversals"
    | "lifeStories"
    | "starStories"
    | "traditionStories"
    | "fanVoices"
    | "founder"
    | "rivalLeagues"
    | "rivalStars"
    | "rivalTraditions"
    | "recap"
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
  const rivalLeagues = newRivalLeagues(world, countries, sports, 0);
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
    budget: newBudget(),
    elite: newElite(world, countries, rivalLeagues),
    topFight: [],
    swings: newSwings(setup.seed),
    reversals: newReversals(setup.seed),
    lifeStories: newLifeStories(setup.seed),
    starStories: newStarStories(setup.seed),
    traditionStories: newTraditionStories(),
    fanVoices: newFanVoices(setup.seed),
    founder: newFounder(setup.seed),
    rivalLeagues,
    rivalStars: newRivalStars(setup.seed, world, countries, sports, 0),
    rivalTraditions: newRivalTraditions(world, countries, sports),
    recap: newRecap({ sports, countries, landmarks: founded.landmarks }, world),
  };
}

/** The default genome: the first quick-start preset in content. */
export function defaultGenome(world: World): Genome {
  const preset = world.genome.presets[0];
  if (!preset) throw new Error("Content has no genome presets");
  return preset.genome;
}
