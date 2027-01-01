import { z } from "zod";
import {
  AXIS_IDS,
  type AxisId,
  BOOM_CAUSES,
  DIRECTOR_ASKS,
  dealClauseSchema,
  dealDemandSchema,
  dealSlotSchema,
  escalationLevelSchema,
  FAN_MOODS,
  FAN_TIES,
  FAN_TOPICS,
  formatPath,
  GENOME_AXES,
  genomeSchema,
  growthCategorySchema,
  healthLevelSchema,
  LIFE_STORY_KINDS,
  leagueTierSchema,
  REVERSAL_ANSWERS,
  SLUMP_CAUSES,
  STAR_ANSWERS,
  STAR_OUTCOMES,
  STAR_STORY_KINDS,
  TOP_FIGHT_CAUSES,
  TRADITION_ANSWERS,
  TRADITION_ASKS,
  TRADITION_MODES,
  TRADITION_OUTCOMES,
  ticketStanceSchema,
  timedCountermoveSchema,
  traditionTypeSchema,
} from "../content";
import {
  eventStateSchema,
  farewellSchema,
  founderOfferSchema,
  LEGACY_GOAL_IDS,
  rivalFinalSchema,
  swingFactsSchema,
} from "./events-state";
import { newFanVoices } from "./fan-voices";
import { newFounder } from "./founder";
import { invariantsOf } from "./invariants";
import { newLifeStories } from "./life-stories";
import { newRecap } from "./recap";
import { newReversals } from "./reversals";
import { newRivalLeagues } from "./rival-leagues";
import { newRivalStars } from "./rival-stars";
import { newRivalTraditions } from "./rival-traditions";
import { MAX_SEED } from "./rng";
import { type GameState, LEAGUE_ORDERS, MIN_WAGES, PROGRAM_LEVELS, type World } from "./types";

/** Bump when the save shape changes, and add a migration from the previous version. */
export const SAVE_FORMAT_VERSION = 46;

export class SaveError extends Error {
  override name = "SaveError";
}

const count = z.int().min(0);
const swingCauseSchema = z.enum([...BOOM_CAUSES, ...SLUMP_CAUSES]);
const fanNewsSchema = z.strictObject({
  topic: z.enum(FAN_TOPICS),
  quarter: count,
  clubId: z.int().min(1).nullable(),
  name: z.string().nullable(),
  sportId: z.string().min(1).nullable(),
  countryId: z.string().min(1).nullable(),
});
const lifeStorySchema = z.strictObject({
  id: z.int().min(1),
  kind: z.enum(LIFE_STORY_KINDS),
  name: z.string().min(1),
  countryId: z.string().min(1),
  sportId: z.string().min(1),
  subjectId: count,
  beganQuarter: count,
  decidedQuarter: count,
  choice: z.enum(["kept", "passed"]).nullable(),
  returnDue: count,
  returnedQuarter: count.nullable(),
  endDue: count.nullable(),
  endedQuarter: count.nullable(),
  effect: z.enum(["softens", "strengthens", "starts", "youth", "fans"]).nullable(),
  effectUntil: count.nullable(),
  push: z.number().min(0).nullable(),
  openingSeason: z.int().min(1).nullable(),
  openingDays: count,
  again: z.strictObject({ quarter: count, asked: z.boolean() }).nullable(),
  facts: z.strictObject({
    distant: z.boolean(),
    job: z.string().nullable(),
    known: count.nullable(),
    hardcoreFrom: count.nullable(),
    hardcoreTo: count.nullable(),
    age: count.nullable(),
    seasons: count.nullable(),
    scores: count.nullable(),
    parent: z.string().nullable(),
    place: z.string().nullable(),
    child: z.strictObject({ given: z.string().min(1), daughter: z.boolean() }).nullable(),
  }),
});
const directorSchema = z.strictObject({
  id: z.int().min(1),
  name: z.string().min(1),
  countryId: z.string().min(1),
  trait: z.string().min(1),
  fromQuarter: z.int().min(0),
  tierOnArrival: leagueTierSchema,
  declines: z.int().min(0).default(0),
  // Joined format 34 without a bump (GDD v1.40, the Builders wing).
  hardcoreOnArrival: z.number().min(0).default(0),
});
const axisSchema = z.enum(AXIS_IDS as [AxisId, ...AxisId[]]);

// Key order matches createCampaign and every state update, so a loaded state re-serializes
// byte-identically.
const leagueSchema = z.strictObject({
  tier: leagueTierSchema,
  health: healthLevelSchema,
  cash: z.number(),
  // Joined format 32 without a bump (GDD v1.39): older saves have paid nothing out.
  paidOut: z.number().min(0).default(0),
  lastFlowPerQuarter: z.number().nullable(),
  // Joined format 38 without a bump (GDD v1.48, the league health lens).
  lastHardcoreRate: z.number().nullable().default(null),
  hardcoreAtLastEval: count,
  formedQuarter: count,
  bailoutReadyQuarter: count,
  venue: z.strictObject({
    level: z.int().min(1).max(5),
    building: z
      .strictObject({ level: z.int().min(2).max(5), opensSeason: z.int().min(1) })
      .nullable(),
    record: count.nullable(),
  }),
  // Joined format 34 without a bump (GDD v1.40, youth programs): older leagues have none.
  youth: z
    .strictObject({
      level: z.int().min(0).max(5),
      building: z
        .strictObject({ level: z.int().min(1).max(5), opensSeason: z.int().min(1) })
        .nullable(),
      opened: z.array(z.int().min(0)),
    })
    .default({ level: 0, building: null, opened: [] }),
});

const agreementTermsSchema = z.strictObject({
  share: z.int().min(0).max(100),
  term: z.int().min(1),
  cap: z.boolean(),
  minWage: z.enum(MIN_WAGES),
});

const lossReasonSchema = z.enum([
  "faded",
  "folded",
  "broken",
  "renamed",
  "lifted",
  "sold",
  "modernized",
]);

const landmarkSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("leagueFormed"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    reformed: z.boolean(),
  }),
  z.strictObject({
    kind: z.enum(["leaguePromoted", "leagueSteppedDown"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    from: leagueTierSchema,
    to: leagueTierSchema,
  }),
  z.strictObject({
    kind: z.enum(["leagueFolded", "anchorCollapse", "birthplaceOutlived"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    leagueTier: leagueTierSchema,
  }),
  z.strictObject({
    kind: z.enum(["ppTierUp", "ppTierDown"]),
    turn: z.int().min(1),
    quarter: count,
    from: z.int().min(1),
    to: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("levelOpened"),
    turn: z.int().min(1),
    quarter: count,
    nodeId: z.string().min(1),
  }),
  z.strictObject({ kind: z.literal("rankOneTaken"), turn: z.int().min(1), quarter: count }),
  z.strictObject({
    kind: z.literal("rankOneLost"),
    turn: z.int().min(1),
    quarter: count,
    sportId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("won"),
    turn: z.int().min(1),
    quarter: count,
    heldTurns: z.int().min(1),
  }),
  z.strictObject({
    kind: z.enum(["rivalEscalated", "rivalDeescalated"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    from: escalationLevelSchema,
    to: escalationLevelSchema,
  }),
  z.strictObject({
    kind: z.literal("ruleAmended"),
    turn: z.int().min(1),
    quarter: count,
    axis: axisSchema,
    from: z.string().min(1),
    to: z.string().min(1),
    demoted: count,
  }),
  z.strictObject({
    kind: z.literal("rivalTournament"),
    turn: z.int().min(1),
    quarter: count,
    sportId: z.string().min(1),
    year: z.int(),
  }),
  z.strictObject({
    kind: z.literal("rivalLeads"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    fromId: z.string().min(1).nullable(),
  }),
  z.strictObject({
    kind: z.literal("rivalBreaksIn"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
  }),
  ...(["rivalLeagueTroubled", "rivalLeagueReturned"] as const).map((kind) =>
    z.strictObject({
      kind: z.literal(kind),
      turn: z.int().min(1),
      quarter: count,
      countryId: z.string().min(1),
      sportId: z.string().min(1),
      tier: leagueTierSchema,
    }),
  ),
  z.strictObject({
    kind: z.literal("rivalLeagueCollapsed"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    from: leagueTierSchema,
    to: leagueTierSchema,
  }),
  z.strictObject({
    kind: z.literal("rivalTraditionLost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    traditionId: z.int().min(1),
    reason: z.enum(["collapse", "fans"]),
  }),
  z.strictObject({
    kind: z.literal("rivalLegendRetired"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    starId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("sportPassed"),
    turn: z.int().min(1),
    quarter: count,
    sportId: z.string().min(1),
    passedId: z.string().min(1),
    year: z.int(),
  }),
  z.strictObject({
    kind: z.literal("lifeStory"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    storyId: z.int().min(1),
    chapter: z.enum(["decision", "again", "return", "end"]),
  }),
  z.strictObject({
    kind: z.literal("reversalStarted"),
    turn: z.int().min(1),
    quarter: count,
    reversalId: z.int().min(1),
    causeId: z.string().min(1),
    sportId: z.string().min(1).nullable(),
    countryId: z.string().min(1),
    atStake: count.default(0),
  }),
  z.strictObject({
    kind: z.literal("reversalEnded"),
    turn: z.int().min(1),
    quarter: count,
    reversalId: z.int().min(1),
    causeId: z.string().min(1),
    sportId: z.string().min(1).nullable(),
    countryId: z.string().min(1),
    outcome: z.enum(["rivalry", "scar"]).nullable().default(null),
  }),
  z.strictObject({
    kind: z.literal("swing"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    facts: swingFactsSchema,
  }),
  z.strictObject({
    kind: z.literal("reversalTurned"),
    turn: z.int().min(1),
    quarter: count,
    reversalId: z.int().min(1),
    countryId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("reversalSpread"),
    turn: z.int().min(1),
    quarter: count,
    reversalId: z.int().min(1),
    countryId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("rivalCountermove"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    move: timedCountermoveSchema,
    endQuarter: count,
  }),
  z.strictObject({
    kind: z.enum(["contestEscalated", "contestDeescalated"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    targetId: z.string().min(1),
    from: escalationLevelSchema,
    to: escalationLevelSchema,
  }),
  z.strictObject({
    kind: z.literal("contestCountermove"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    targetId: z.string().min(1),
    move: timedCountermoveSchema,
    endQuarter: count,
  }),
  z.strictObject({
    kind: z.literal("seasonChampion"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    clubId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.enum(["firstStar", "starRetired"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    clubId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("starMoved"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    from: z.int().min(1),
    to: z.int().min(1),
    backed: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("starLeft"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    clubId: z.int().min(1),
    toId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("starStory"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    storyId: z.int().min(1),
    outcome: z.enum(STAR_OUTCOMES).nullable(),
  }),
  z.strictObject({
    kind: z.literal("starFinalSeason"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    clubId: z.int().min(1),
    backed: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("directorAsk"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    directorId: z.int().min(1),
    ask: z.enum(DIRECTOR_ASKS),
    standoutId: z.int().min(1).nullable(),
  }),
  z.strictObject({
    kind: z.literal("ruleProposed"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    dealId: z.int().min(1),
    partnerId: z.string().min(1),
    axis: axisSchema,
    to: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("regularLeft"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    farewell: farewellSchema,
  }),
  z.strictObject({
    kind: z.literal("familyHandoff"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    generation: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("ticketsSet"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    from: ticketStanceSchema,
    to: ticketStanceSchema,
    demoted: count,
  }),
  z.strictObject({
    kind: z.literal("clubMoved"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    clubId: z.int().min(1),
    from: z.string().min(1),
    to: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("directorResigned"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    directorId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("directorScandal"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    directorId: z.int().min(1),
    demoted: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("talentJoined"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    clubId: z.int().min(1),
    signed: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("championshipFounded"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.enum(["eliteWon", "eliteNotice"]),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    rank: z.int().min(1).nullable(),
  }),
  z.strictObject({
    kind: z.literal("eliteLost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    rank: z.int().min(1).nullable(),
    player: z.strictObject({ name: z.string().min(1), toId: z.string().min(1) }).nullable(),
  }),
  z.strictObject({
    kind: z.literal("supportCut"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("championshipCalledOff"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("championshipHost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    picked: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("championshipPlayed"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    hostId: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("agreementSigned"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    terms: agreementTermsSchema,
    proposed: z.boolean(),
    stoppage: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("seasonLost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("legacyGoal"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    goalId: z.enum(LEGACY_GOAL_IDS),
  }),
  z.strictObject({
    kind: z.literal("scoringRecord"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
    scores: count,
  }),
  z.strictObject({
    kind: z.literal("starDropped"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    playerId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("dealBroken"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    dealId: z.int().min(1),
    partnerId: z.string().min(1),
    slot: dealSlotSchema,
    demand: dealDemandSchema,
    penalty: z.number().min(0),
  }),
  z.strictObject({
    kind: z.literal("dealWalked"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    dealId: z.int().min(1),
    partnerId: z.string().min(1),
    slot: dealSlotSchema,
    clause: dealClauseSchema,
  }),
  z.strictObject({
    kind: z.literal("dealEnded"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    dealId: z.int().min(1),
    partnerId: z.string().min(1),
    slot: dealSlotSchema,
  }),
  z.strictObject({
    kind: z.literal("seatMoved"),
    turn: z.int().min(1),
    quarter: count,
    from: z.string().min(1),
    countryId: z.string().min(1),
    reason: z.enum(["moved", "returned", "orphaned", "lost"]),
  }),
  z.strictObject({
    kind: z.literal("venueOpened"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    level: z.int().min(2).max(5),
    modernized: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("youthOpened"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    level: z.int().min(1).max(5),
  }),
  z.strictObject({
    kind: z.literal("youthLost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    level: z.int().min(0).max(5),
    reason: z.enum(["upkeep", "tier"]),
  }),
  z.strictObject({
    kind: z.literal("recordCrowd"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    crowd: count,
    clubId: z.int().min(1),
    level: z.int().min(1).max(5),
  }),
  z.strictObject({
    kind: z.literal("traditionBorn"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    traditionId: z.int().min(1),
    type: traditionTypeSchema,
  }),
  z.strictObject({
    kind: z.literal("traditionLost"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    traditionId: z.int().min(1),
    type: traditionTypeSchema,
    reason: lossReasonSchema,
  }),
  z.strictObject({
    kind: z.literal("traditionReturned"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    traditionId: z.int().min(1),
    type: traditionTypeSchema,
  }),
  z.strictObject({
    kind: z.literal("traditionStory"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    storyId: z.int().min(1),
    outcome: z.enum(TRADITION_OUTCOMES).nullable(),
  }),
  z.strictObject({
    kind: z.literal("chantSpread"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    traditionId: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("hallOfFameClass"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    season: z.int().min(1),
    inductees: count,
    nearMissId: z.int().min(1).nullable(),
    builders: count.default(0),
  }),
  z.strictObject({
    kind: z.literal("rivalRuleCopied"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
    axis: axisSchema,
    from: z.string().min(1),
    to: z.string().min(1),
  }),
]);

const clubRatingSchema = z.strictObject({ clubId: z.int().min(1), rating: z.number() });
const tableRowSchema = z.strictObject({
  clubId: z.int().min(1),
  played: count,
  won: count,
  drawn: count,
  lost: count,
  scoreFor: count,
  scoreAgainst: count,
  points: count,
});
const matchSchema = z.strictObject({
  homeId: z.int().min(1),
  awayId: z.int().min(1),
  homeScore: count,
  awayScore: count,
  decidedFor: z.int().min(1).nullable(),
});
const tallyFields = {
  matches: count,
  scores: count,
  playoffScores: count,
  finalScores: count,
};
const seasonFormatSchema = z.enum(["european", "american"]);
const dealTermsFields = {
  id: z.int().min(1),
  slot: dealSlotSchema,
  position: count,
  partnerId: z.string().min(1),
  annualValue: z.number().min(0),
  seasons: z.int().min(1),
  demand: z
    .discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("tierFloor"), tier: leagueTierSchema }),
      z.strictObject({ kind: z.literal("seatLock"), countryId: z.string().min(1) }),
      z.strictObject({ kind: z.literal("exclusivity") }),
      z.strictObject({ kind: z.literal("balance") }),
      z.strictObject({ kind: z.literal("star") }),
      z.strictObject({ kind: z.literal("fans") }),
      z.strictObject({
        kind: z.literal("ruleChange"),
        axis: z.enum(AXIS_IDS as [AxisId, ...AxisId[]]),
        option: z.string().min(1),
        dueSeason: z.int().min(1),
      }),
    ])
    .nullable(),
  renewal: z.boolean(),
};
const dealsSchema = z.strictObject({
  rng: z.array(z.number()).min(1),
  signed: z.array(
    z.strictObject({
      ...dealTermsFields,
      firstSeason: z.int().min(1),
      lastSeason: z.int().min(1),
      countryId: z.string().min(1),
      clauseMet: count,
      clauseMisses: count,
      fansMark: z.number().min(0),
    }),
  ),
  offers: z.array(z.strictObject(dealTermsFields)),
  shunned: z.array(z.strictObject({ partnerId: z.string().min(1), untilSeason: z.int().min(1) })),
  nextId: z.int().min(1),
  offeredSeason: z.int().min(1).nullable(),
});
const scoringSchema = z.enum(GENOME_AXES.scoring.options);
const traditionStorySchema = z.strictObject({
  id: z.int().min(1),
  traditionId: z.int().min(1),
  ask: z.enum(TRADITION_ASKS),
  quarter: count,
  answer: z.enum(TRADITION_ANSWERS).nullable(),
  dueSeason: z.int().min(1).nullable(),
  outcome: z.enum(TRADITION_OUTCOMES).nullable(),
  clubId: z.int().min(1),
  place: count,
  cash: z.number(),
  moved: count,
});
const starStorySchema = z.strictObject({
  id: z.int().min(1),
  kind: z.enum(STAR_STORY_KINDS),
  playerId: z.int().min(1),
  otherId: z.int().min(1).nullable(),
  clubId: z.int().min(1),
  season: z.int().min(1),
  stage: z.union([z.literal(1), z.literal(2)]),
  answer: z.enum(STAR_ANSWERS).nullable(),
  dueSeason: z.int().min(1).nullable(),
  outcome: z.enum(STAR_OUTCOMES).nullable(),
  from: z.number().min(0),
  to: z.number().min(0),
  ask: z.number().positive(),
  toId: z.string().min(1).nullable(),
  toClubId: z.int().min(1).nullable(),
  moved: count,
});
const flagshipSchema = z.strictObject({
  countryId: z.string().min(1),
  pendingCountryId: z.string().min(1).nullable(),
  offseason: z.boolean(),
  rng: z.array(z.number()).min(1),
  season: z.int().min(1),
  scoring: scoringSchema,
  seasonQuarters: z.int().min(1),
  quartersPlayed: count,
  round: count,
  clubs: z.array(
    z.strictObject({
      id: z.int().min(1),
      countryId: z.string().min(1),
      place: z.string().min(1),
      nickname: z.string().min(1),
      rating: z.number(),
      active: z.boolean(),
      firstSeason: z.int().min(1),
    }),
  ),
  nextClubId: z.int().min(1),
  players: z.array(
    z.strictObject({
      id: z.int().min(1),
      name: z.string().min(1),
      countryId: z.string().min(1),
      birthplace: z.string().min(1),
      clubId: z.int().min(1),
      birthSeason: z.int(),
      peakSkill: z.number(),
      skill: z.number(),
      starSince: z.int().min(1).nullable(),
      finalSeason: z.boolean(),
      retiredSeason: z.int().min(1).nullable(),
      leftFor: z.string().min(1).nullable(),
      backing: z
        .strictObject({
          season: z.int().min(1),
          influence: z.number().min(0).max(1),
          weight: z.number().positive(),
          honors: z.boolean(),
          mentee: z.int().min(1).nullable(),
          paid: z.number().min(0),
          fans: z.strictObject({ seat: z.number().min(0), home: z.number().min(0) }),
          income: z.number().min(0),
        })
        .nullable(),
      contract: z.strictObject({ until: z.int().min(1), pay: z.number().positive() }).nullable(),
      career: z.array(
        z.strictObject({ season: z.int().min(1), clubId: z.int().min(1), ...tallyFields }),
      ),
    }),
  ),
  nextPlayerId: z.int().min(1),
  tallies: z.array(z.strictObject({ playerId: z.int().min(1), ...tallyFields })).nullable(),
  table: z.array(tableRowSchema),
  startRatings: z.array(clubRatingSchema),
  lastRound: z.array(matchSchema),
  seasons: z.array(
    // Saves from before GDD v1.35 name one new star a season (newStarId): read it as a list.
    z.preprocess(
      (summary) => {
        if (!summary || typeof summary !== "object" || !("newStarId" in summary)) return summary;
        const { newStarId, ...rest } = summary as Record<string, unknown>;
        return { ...rest, newStarIds: typeof newStarId === "number" ? [newStarId] : [] };
      },
      z.strictObject({
        season: z.int().min(1),
        quarter: count,
        countryId: z.string().min(1),
        format: seasonFormatSchema,
        scoring: scoringSchema,
        championId: z.int().min(1),
        runnerUpId: z.int().min(1),
        standings: z.array(tableRowSchema),
        playoffs: z.array(matchSchema),
        startRatings: z.array(clubRatingSchema),
        topScorer: z
          .strictObject({ playerId: z.int().min(1), clubId: z.int().min(1), scores: count })
          .nullable(),
        newStarIds: z.array(z.int().min(1)),
        crowd: count.nullable(),
        recordCrowd: z.boolean(),
        venueLevel: z.int().min(1).max(5).nullable().optional(),
        playerOfSeason: z.int().min(1).nullable(),
      }),
    ),
  ),
  deals: dealsSchema,
  // Joined format 34 without a bump (GDD v1.40).
  orphan: z
    .strictObject({ quarter: count, candidates: z.array(z.string().min(1)).min(1) })
    .nullable()
    .default(null),
  // Joined format 34 without a bump (GDD v1.40): an empty country is standard everywhere.
  tickets: z
    .strictObject({
      countryId: z.string(),
      stance: ticketStanceSchema,
      pending: ticketStanceSchema.nullable(),
    })
    .default({ countryId: "", stance: "standard", pending: null }),
  starWorth: z.strictObject({
    income: z.number().min(0),
    markets: z.array(
      z.strictObject({
        countryId: z.string().min(1),
        fans: z.number().min(0),
        fade: z.number().min(0).max(1),
      }),
    ),
  }),
  relocation: z
    .strictObject({
      clubId: z.int().min(1),
      from: z.string().min(1),
      to: z.string().min(1),
      quarter: count,
      season: z.int().min(1),
      open: z.boolean(),
    })
    .nullable()
    .default(null),
});

const rivalStarSchema = z.strictObject({
  id: z.int().min(1),
  sportId: z.string().min(1),
  countryId: z.string().min(1),
  name: z.string().min(1),
  bornYear: z.int(),
  sinceYear: z.int(),
  peakSkill: z.number(),
  skill: z.number(),
  finalSeason: z.boolean(),
  mvpYears: z.array(z.int()),
  awardYears: z.array(z.int()),
  reversalIds: z.array(z.int().min(1)),
  leftYear: z.int().nullable(),
});

const matchScoreSchema = z.tuple([z.int().min(0), z.int().min(0)]);
const championshipMatchSchema = z.strictObject({
  a: z.string().min(1),
  b: z.string().min(1),
  winner: z.string().min(1),
  score: matchScoreSchema,
  kind: z.enum(["upset", "close", "plain", "oneSided"]),
  primeTime: z.tuple([z.int(), z.int()]).nullable(),
});
const championshipScorerSchema = z
  .strictObject({ name: z.string().min(1), scores: z.int().min(1) })
  .nullable();
const broadcasterSchema = z.enum(["pay", "network", "regional", "public"]);
const sponsorSchema = z.enum(["safe", "screen", "drama"]);
const askedSchema = z.enum(["raised", "left"]).nullable();
const championshipDealsSchema = z.strictObject({
  broadcaster: z.strictObject({
    kind: broadcasterSchema,
    region: z.string().min(1).nullable(),
    cash: z.number().min(0),
  }),
  sponsor: z
    .strictObject({
      kind: sponsorSchema,
      countryId: z.string().min(1).nullable(),
      cash: z.number().min(0),
    })
    .nullable(),
});
const championshipDrawSchema = z.strictObject({
  season: z.int().min(1),
  year: z.int(),
  hostId: z.string().min(1),
  format: z.enum(["knockout", "groups"]),
  deals: championshipDealsSchema,
  teams: z.array(
    z.strictObject({
      countryId: z.string().min(1),
      seed: z.int().min(1),
      players: z.array(z.strictObject({ playerId: z.int().min(1), name: z.string().min(1) })),
    }),
  ),
  groups: z.array(
    z.strictObject({
      teams: z.array(z.string().min(1)).length(4),
      matches: z.array(championshipMatchSchema),
      through: z.array(z.string().min(1)),
    }),
  ),
  rounds: z.array(z.array(championshipMatchSchema)),
});

const gameStateSchema = z.strictObject({
  seed: z.int().min(0).max(MAX_SEED),
  rng: z.array(z.number()).min(1),
  anchorCountryId: z.string().min(1),
  genome: genomeSchema,
  turn: z.int().min(1),
  quarter: count,
  ppTier: z.int().min(1),
  tierTrack: z.strictObject({
    peakTier: z.int().min(1),
    lastChangeTurn: z.int().min(1).nullable(),
    pendingTierUp: z.strictObject({ tier: z.int().min(1), turnsLeft: z.int().min(1) }).nullable(),
    turnsBelowLine: count,
    slotsToDrop: count,
  }),
  focus: z.array(z.string().min(1).nullable()),
  growthNodes: z.array(z.string().min(1)),
  // Exhaustive over the tracks (GDD v1.44).
  growth: z.record(
    growthCategorySchema,
    z.strictObject({
      units: z.number().min(0),
      efficiency: z.number().min(0),
      sinceLevel: z.number().min(0),
      dial: z.int().min(0).max(100),
      waiting: z.string().min(1).nullable(),
    }),
  ),
  win: z.strictObject({
    atTop: z.boolean(),
    turnsHeld: count,
    won: z.strictObject({ turn: z.int().min(1), quarter: count }).nullable(),
  }),
  outcome: z
    .strictObject({
      kind: z.enum(["anchorCollapse", "retired"]),
      turn: z.int().min(1),
      quarter: count,
      countryId: z.string().min(1),
    })
    .nullable(),
  sports: z.array(
    z.strictObject({ id: z.string().min(1), kind: z.enum(["player", "rival", "other"]) }),
  ),
  rivals: z.array(
    z.strictObject({
      sportId: z.string().min(1),
      genome: genomeSchema,
      budget: z.number().min(0),
      budgetSpent: z.number().min(0),
      ruleCopyReadyQuarter: count,
    }),
  ),
  countries: z.array(
    z.strictObject({
      countryId: z.string().min(1),
      fans: z.array(z.strictObject({ sportId: z.string().min(1), casual: count, hardcore: count })),
      league: leagueSchema.nullable(),
      leaguesFolded: count,
      formationReadyQuarter: count,
      defense: z.array(
        z.strictObject({
          sportId: z.string().min(1),
          level: escalationLevelSchema,
          pressure: z.number().min(0),
          quartersAtLevel: count,
          calmQuarters: count,
        }),
      ),
      // Field order as the sim builds a front (newFront, then the target), so a loaded save
      // re-serializes byte for byte.
      contests: z.array(
        z.strictObject({
          sportId: z.string().min(1),
          level: escalationLevelSchema,
          pressure: z.number().min(0),
          quartersAtLevel: count,
          calmQuarters: count,
          targetId: z.string().min(1),
        }),
      ),
      countermoves: z.array(
        z.strictObject({
          kind: timedCountermoveSchema,
          sportId: z.string().min(1),
          targetId: z.string().min(1).optional(),
          endQuarter: count,
        }),
      ),
    }),
  ),
  landmarks: z.array(landmarkSchema),
  yearly: z.array(z.strictObject({ year: z.int(), fans: z.array(count) })),
  events: eventStateSchema,
  seasonFormat: seasonFormatSchema,
  flagship: flagshipSchema,
  identity: z.strictObject({
    sportName: z.string().min(1),
    foundingClubId: z.int().min(1),
    groundName: z.string().min(1),
    birthplace: z.string().min(1),
    ethos: z.string().min(1),
    terms: z.strictObject({
      score: z.string().min(1),
      match: z.string().min(1),
      season: z.string().min(1),
    }),
    emblem: z.strictObject({
      shape: z.string().min(1),
      icon: z.string().min(1),
      primary: z.string().min(1),
      secondary: z.string().min(1),
    }),
    // Joined format 34 without a bump (GDD v1.40): older saves have no family on record.
    family: z
      .strictObject({
        name: z.string(),
        heads: z.array(
          z.strictObject({
            given: z.string().min(1),
            daughter: z.boolean(),
            tookOver: count,
            handedOver: count.nullable(),
          }),
        ),
      })
      .default({ name: "", heads: [] }),
  }),
  rules: z.strictObject({
    amendments: z.array(
      z.strictObject({
        turn: z.int().min(1),
        quarter: count,
        year: z.int(),
        axis: axisSchema,
        from: z.string().min(1),
        to: z.string().min(1),
        jump: z.int().min(1),
        demoted: count,
      }),
    ),
    proposal: z
      .strictObject({
        season: z.int().min(1),
        quarter: count,
        dealId: z.int().min(1),
        open: z.boolean(),
      })
      .nullable()
      .default(null),
  }),
  culture: z.strictObject({
    startSeason: z.int().min(1),
    landmarkCursor: count,
    year: z.int(),
    rng: z.array(z.number()).min(1),
    traditions: z.array(
      z.strictObject({
        id: z.int().min(1),
        type: traditionTypeSchema,
        countryId: z.string().min(1),
        clubIds: z.array(z.int().min(1)),
        playerId: z.int().min(1).nullable(),
        name: z.string().min(1).nullable(),
        seasons: z.array(z.int().min(1)),
        rules: z.partialRecord(axisSchema, z.string().min(1)),
        bornTurn: z.int().min(1),
        bornQuarter: count,
        strength: z.number().min(0).max(1),
        renewedYear: z.int(),
        followers: z.array(z.string().min(1)).min(1),
        lost: z
          .strictObject({
            turn: z.int().min(1),
            quarter: count,
            reason: lossReasonSchema,
            fans: count,
          })
          .nullable(),
        lapses: z.array(z.strictObject({ from: count, to: count })),
        mode: z.enum(TRADITION_MODES).nullable(),
        brought: z.strictObject({
          fans: z.number(),
          income: z.number(),
          now: z.strictObject({ fans: z.number(), income: z.number() }),
          last: z.strictObject({ fans: z.number(), income: z.number() }),
        }),
      }),
    ),
    nextId: z.int().min(1),
    stokes: z.array(z.strictObject({ clubIds: z.array(z.int().min(1)), season: z.int().min(1) })),
    naming: z.int().min(1).nullable(),
  }),
  hallOfFame: z.strictObject({
    startSeason: z.int().min(1),
    inductees: z.array(
      z.strictObject({
        id: z.int().min(1),
        season: z.int().min(1),
        turn: z.int().min(1),
        quarter: count,
        countryId: z.string().min(1),
        playerId: z.int().min(1),
        facts: z.strictObject({
          starSeasons: count,
          titles: count,
          topScorerSeasons: count,
          awards: count,
          record: z.boolean(),
          scores: count,
          careerUnits: z.number().min(0),
          allTimeRank: z.int().min(1),
          worldTitles: count,
        }),
      }),
    ),
    nextId: z.int().min(1),
    ballots: z.array(z.strictObject({ playerId: z.int().min(1), classes: z.int().min(1) })),
    // Joined format 34 without a bump (GDD v1.40).
    builders: z
      .array(
        z.strictObject({
          directorId: z.int().min(1),
          name: z.string().min(1),
          countryId: z.string().min(1),
          trait: z.string().min(1),
          fromQuarter: count,
          toQuarter: count,
          season: z.int().min(1),
          turn: z.int().min(1),
          quarter: count,
          facts: z.strictObject({
            tierOnArrival: leagueTierSchema,
            tierOnLeaving: leagueTierSchema,
            promotions: count,
            reachedProfessional: z.boolean(),
            hardcoreOnArrival: z.number().min(0),
            hardcoreOnLeaving: z.number().min(0),
            quarters: count,
          }),
        }),
      )
      .default([]),
  }),
  standouts: z.strictObject({
    rng: z.array(z.number()).min(1),
    season: z.int().min(1),
    players: z.array(
      z.strictObject({
        id: z.int().min(1),
        name: z.string().min(1),
        countryId: z.string().min(1),
        bornIn: z.string().min(1),
        birthplace: z.string().min(1),
        birthSeason: z.int(),
        peakSkill: z.number(),
        skill: z.number(),
        finalSeason: z.boolean(),
      }),
    ),
    playersOfYear: z.array(
      z.strictObject({
        season: z.int().min(1),
        playerId: z.int().min(1),
        name: z.string().min(1),
        countryId: z.string().min(1),
        clubId: z.int().min(1).nullable(),
      }),
    ),
  }),
  worldChampionship: z.strictObject({
    rng: z.array(z.number()).min(1),
    founded: z
      .strictObject({ name: z.string().min(1), turn: z.int().min(1), year: z.int() })
      .nullable(),
    nextSeason: z.int().min(1).nullable(),
    bids: z.array(z.strictObject({ countryId: z.string().min(1), cash: z.number().min(0) })),
    hostId: z.string().min(1).nullable(),
    size: z.int().min(2).nullable(),
    format: z.enum(["knockout", "groups"]).nullable(),
    offers: z
      .strictObject({
        broadcasters: z.array(z.strictObject({ kind: broadcasterSchema, asked: askedSchema })),
        region: z.string().min(1),
        sponsors: z.array(z.strictObject({ kind: sponsorSchema, asked: askedSchema })),
        sponsorCountryId: z.string().min(1),
      })
      .nullable(),
    deals: championshipDealsSchema.nullable(),
    live: z
      .strictObject({ draw: championshipDrawSchema, strengths: z.array(z.number()) })
      .nullable(),
    tournaments: z.array(
      championshipDrawSchema.extend({
        final: z.strictObject({
          parts: z.array(
            z.strictObject({
              score: matchScoreSchema,
              leaders: z.tuple([championshipScorerSchema, championshipScorerSchema]),
            }),
          ),
          goals: z.array(
            z.strictObject({
              side: z.union([z.literal(0), z.literal(1)]),
              minute: z.int().min(1),
              name: z.string().min(1).nullable(),
            }),
          ),
        }),
        championId: z.string().min(1),
      }),
    ),
    lifts: z.array(
      z.strictObject({
        countryId: z.string().min(1),
        casual: z.number().positive(),
        hardcore: z.number().positive(),
        endQuarter: z.int().min(0),
      }),
    ),
  }),
  legacy: z.strictObject({
    done: z.array(
      z.strictObject({
        goalId: z.enum(LEGACY_GOAL_IDS),
        turn: z.int().min(1),
        year: z.int(),
      }),
    ),
  }),
  agreement: z.strictObject({
    rng: z.array(z.number()).min(1),
    current: z
      .strictObject({
        share: z.int().min(0).max(100),
        term: z.int().min(1),
        cap: z.boolean(),
        minWage: z.enum(MIN_WAGES),
        fromSeason: z.int().min(1),
        throughSeason: z.int().min(1),
      })
      .nullable(),
    stoppageSeason: z.int().min(1).nullable(),
  }),
  directors: z.strictObject({
    rng: z.array(z.number()).min(1),
    nextId: z.int().min(1),
    serving: z.array(directorSchema),
    past: z.array(
      directorSchema.extend({
        toQuarter: count,
        tierOnLeaving: leagueTierSchema.nullable(),
        promotions: z.int().min(0),
        reason: z.enum(["focus", "replaced", "league", "seat", "resigned"]),
        hardcoreOnLeaving: z.number().min(0).default(0),
        healthOnLeaving: healthLevelSchema.nullable().default(null),
      }),
    ),
    candidates: z.array(
      z.strictObject({
        countryId: z.string().min(1),
        options: z.array(z.strictObject({ name: z.string().min(1), trait: z.string().min(1) })),
      }),
    ),
    openAsk: z
      .strictObject({ directorId: z.int().min(1), quarter: count })
      .nullable()
      .default(null),
    askedSeason: z.int().min(1).nullable().default(null),
    kept: z.array(z.int().min(1)).default([]),
    holds: z.array(z.strictObject({ countryId: z.string().min(1), endQuarter: count })).default([]),
    exhibitions: z
      .array(z.strictObject({ countryId: z.string().min(1), endQuarter: count }))
      .default([]),
  }),
  // Joined format 34 without a bump (GDD v1.40, anchor resentment): older saves start at none.
  resentment: z
    .strictObject({ value: z.number().min(0).max(1), tendedQuarter: count })
    .default({ value: 0, tendedQuarter: 0 }),
  // Joined format 34 without a bump (GDD v1.44, the federation fund): older saves start empty.
  federation: z
    .strictObject({
      cash: z.number().min(0),
      last: z.strictObject({
        dues: z.number().min(0),
        championship: z.number().min(0),
      }),
    })
    .default({ cash: 0, last: { dues: 0, championship: 0 } }),
  budget: z.strictObject({
    order: z.enum(LEAGUE_ORDERS),
    pins: z.array(z.string().min(1)),
    program: z.enum(PROGRAM_LEVELS),
    programPaid: z.enum(PROGRAM_LEVELS).nullable(),
    programShort: z.boolean(),
    championshipCash: z.number().min(0),
    leagueCash: z.number().min(0),
    unpaid: z.array(z.strictObject({ countryId: z.string().min(1), quarters: z.int().min(1) })),
    returned: z.number().min(0),
  }),
  elite: z.strictObject({
    places: z.array(
      z.strictObject({
        sportId: z.string().min(1),
        countryId: z.string().min(1),
        sinceYear: z.int(),
        notice: z.boolean(),
      }),
    ),
  }),
  topFight: z.array(
    z.strictObject({
      quarter: count,
      rivalId: z.string().min(1),
      causes: z.array(
        z.strictObject({
          id: z.enum(TOP_FIGHT_CAUSES),
          casual: count,
          hardcore: count,
          countries: z.array(z.string().min(1)),
        }),
      ),
    }),
  ),
  swings: z.strictObject({
    rng: z.array(z.number()).min(1),
    nextId: z.int().min(1),
    running: z.array(
      z.strictObject({
        id: z.int().min(1),
        causeId: swingCauseSchema,
        sportId: z.string().min(1),
        boom: z.boolean(),
        countryId: z.string().min(1),
        startQuarter: count,
        home: z.number(),
        away: z.number(),
        star: z.string().min(1).nullable(),
        fans: count,
        elite: z.array(z.string().min(1)),
        chasedIn: z.string().min(1).nullable(),
      }),
    ),
    last: z.array(
      z.strictObject({
        sportId: z.string().min(1),
        countryId: z.string().min(1),
        boom: z.boolean(),
        endQuarter: count,
        peakQuarter: count,
      }),
    ),
    told: z.array(z.strictObject({ causeId: swingCauseSchema, quarter: count })),
    grudges: z.array(
      z.strictObject({
        sportId: z.string().min(1),
        countryId: z.string().min(1),
        untilQuarter: count,
      }),
    ),
  }),
  // Joined format 38 without a bump (GDD v1.49, reversals): older saves have none running, on the
  // random stream their seed gives a new campaign (deserializeSave).
  reversals: z
    .strictObject({
      rng: z.array(z.number()).min(1),
      nextId: z.int().min(1),
      running: z.array(
        z.strictObject({
          id: z.int().min(1),
          causeId: z.string().min(1),
          sportId: z.string().min(1).nullable(),
          countryId: z.string().min(1),
          startQuarter: count,
          pace: z.number().positive().max(1),
          reached: z.array(z.strictObject({ countryId: z.string().min(1), quarter: count })),
          answer: z
            .strictObject({
              kind: z.enum(REVERSAL_ANSWERS),
              quarter: count,
              late: z.boolean(),
              season: z.int().min(1).nullable(),
              playerIds: z.array(z.int().min(1)),
              pulledOut: count.nullable(),
            })
            .nullable()
            .default(null),
        }),
      ),
      quietSince: count,
      championships: z.array(
        z.strictObject({
          sportId: z.string().min(1),
          quarter: count,
          hostId: z.string().min(1),
          championId: z.string().min(1),
          runnerUpId: z.string().min(1),
          underdogId: z.string().min(1).nullable(),
        }),
      ),
      marks: z
        .array(
          z.strictObject({
            countryId: z.string().min(1),
            kind: z.enum(["rivalry", "scar"]),
            sportId: z.string().min(1).nullable(),
            quarter: count,
          }),
        )
        .default([]),
    })
    .optional(),
  // Personal stories joined format 38 the same way (GDD v1.49, step 6).
  lifeStories: z
    .strictObject({
      rng: z.array(z.number()).min(1),
      nextId: z.int().min(1),
      running: z.array(lifeStorySchema),
      finished: z.array(lifeStorySchema),
    })
    .optional(),
  starStories: z.strictObject({
    rng: z.array(z.number()).min(1),
    nextId: z.int().min(1),
    running: z.array(starStorySchema),
    finished: z.array(starStorySchema),
  }),
  traditionStories: z.strictObject({
    nextId: z.int().min(1),
    askedSeason: count,
    running: z.array(traditionStorySchema),
    finished: z.array(traditionStorySchema),
  }),
  // So did the regulars (step 7).
  fanVoices: z
    .strictObject({
      rng: z.array(z.number()).min(1),
      regulars: z.array(
        z.strictObject({
          countryId: z.string().min(1),
          name: z.string().min(1),
          job: z.string().min(1),
          place: z.string().min(1),
          ageWhenMet: count,
          metQuarter: count,
          tendedQuarter: count,
          mood: z.enum(FAN_MOODS),
          moodQuarter: count,
          bubbleQuarter: count.nullable(),
          news: fanNewsSchema.nullable(),
          memories: z.array(fanNewsSchema),
          before: z.strictObject({ name: z.string().min(1), tie: z.enum(FAN_TIES) }).nullable(),
        }),
      ),
      bubble: z.strictObject({ countryId: z.string().min(1), quarter: count }).nullable(),
    })
    .optional(),
  // The founder's moves joined format 39 (GDD v1.54).
  founder: z
    .strictObject({
      rng: z.array(z.number()).min(1),
      moves: z.array(
        z.strictObject({
          offer: founderOfferSchema,
          quarter: count,
          returnQuarter: count.nullable(),
        }),
      ),
      over: z.boolean(),
    })
    .optional(),
  // Rival leagues joined format 38 the same way (GDD v1.50): an older save's start Healthy at the
  // fans it has now.
  rivalLeagues: z
    .array(
      z.strictObject({
        countryId: z.string().min(1),
        sportId: z.string().min(1),
        tier: leagueTierSchema,
        health: healthLevelSchema,
        cost: z.number().min(0),
        cash: z.number(),
        calmQuarters: count,
        healthySince: count,
        peakIncome: z.number().min(0),
        peakQuarter: count,
        fell: z.strictObject({ tier: leagueTierSchema, quarter: count }).nullable(),
      }),
    )
    .optional(),
  // Rival stars too (GDD v1.50 topic 3): an older save meets its first ones as it loads.
  rivalStars: z
    .strictObject({
      rng: z.array(z.number()).min(1),
      nextId: z.int().min(1),
      active: z.array(rivalStarSchema),
      past: z.array(rivalStarSchema),
      championships: z.array(
        z.strictObject({
          sportId: z.string().min(1),
          quarter: count,
          hostId: z.string().min(1).nullable().default(null),
          championId: z.string().min(1),
          mvpId: z.int().min(1),
          breakthrough: z.boolean(),
          final: rivalFinalSchema.optional(),
        }),
      ),
    })
    .optional(),
  // Rival traditions too (GDD v1.50 topic 4): an older save begins with the starting set.
  rivalTraditions: z
    .strictObject({
      nextId: z.int().min(1),
      list: z.array(
        z.strictObject({
          id: z.int().min(1),
          sportId: z.string().min(1),
          countryId: z.string().min(1),
          type: traditionTypeSchema,
          moment: z.enum(["start", "home", "legend", "retook"]),
          name: z.string().min(1),
          bornQuarter: count.nullable(),
          renewedQuarter: count.nullable(),
          peakHardcore: count,
          lost: z
            .strictObject({ quarter: count, reason: z.enum(["collapse", "fans", "faded"]) })
            .nullable(),
        }),
      ),
    })
    .optional(),
  // The turn recap too (GDD v1.51): an older save has nothing to tell until its next turn.
  recap: z
    .strictObject({
      landmarksRead: count,
      fans: z.number().min(0),
      levels: z.array(count),
      leaders: z.array(z.string().min(1).nullable()),
      leaderChanged: z.array(count.nullable()),
      last: z
        .strictObject({
          quarter: count,
          fansChange: z.number(),
          counts: z.strictObject({
            ground: count,
            taken: count,
            rivalLeads: count,
            following: count,
            league: count,
          }),
          marks: z.array(
            z.strictObject({
              kind: z.enum(["ground", "leader", "following", "league"]),
              countryId: z.string().min(1),
              reason: z.enum([
                "reversalStarted",
                "reversalSpread",
                "leagueSteppedDown",
                "leagueFolded",
                "levelLost",
                "leaderChanged",
                "firstFollowing",
                "leagueFormed",
                "leaguePromoted",
              ]),
              fromId: z.string().min(1).nullable(),
              toId: z.string().min(1).nullable(),
              tier: leagueTierSchema.nullable(),
              eventId: count.nullable(),
            }),
          ),
          hidden: count,
        })
        .nullable(),
    })
    .optional(),
});

const saveFileSchema = z.strictObject({
  formatVersion: z.literal(SAVE_FORMAT_VERSION),
  state: gameStateSchema,
});

type RawSave = { formatVersion: number; state: Record<string, unknown> };
/**
 * Migrations from each older format version to the next. A save at version N is passed through
 * migrations[N], then migrations[N + 1], ... until it reaches the current version.
 *
 * Format 37 (GDD v1.45: eight rivals) and format 39 (GDD v1.53: the fund's budget and the
 * championship's bids) have no migration: only the designer plays, from new saves (decided
 * 2026-12-31), so every older save is refused with the usual message.
 */
const migrations: Record<number, (save: RawSave, world: World) => RawSave> = {};

export function serializeSave(state: GameState): string {
  return JSON.stringify({ formatVersion: SAVE_FORMAT_VERSION, state });
}

function isRawSave(raw: unknown): raw is RawSave {
  return (
    typeof raw === "object" &&
    raw !== null &&
    typeof (raw as RawSave).formatVersion === "number" &&
    typeof (raw as RawSave).state === "object" &&
    (raw as RawSave).state !== null
  );
}

/** Parses a save, migrates it if older, and checks it against the current content. */
export function deserializeSave(text: string, world: World): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError("Save file is not valid JSON");
  }
  if (!isRawSave(raw)) {
    throw new SaveError("Save file has no format version or state");
  }

  let save = raw;
  while (save.formatVersion !== SAVE_FORMAT_VERSION) {
    const migrate = migrations[save.formatVersion];
    if (!migrate || save.formatVersion > SAVE_FORMAT_VERSION) {
      throw new SaveError(
        `Unsupported save format version ${save.formatVersion}; this build reads version ${SAVE_FORMAT_VERSION} and has no migration for it`,
      );
    }
    save = migrate(save, world);
  }

  const result = saveFileSchema.safeParse(save);
  if (!result.success) {
    const details = result.error.issues.map(
      (issue) => `${formatPath(issue.path)}: ${issue.message}`,
    );
    throw new SaveError(`Save file is invalid:\n  ${details.join("\n  ")}`);
  }

  const loaded = result.data.state;
  const state: GameState = {
    ...loaded,
    reversals: loaded.reversals ?? newReversals(loaded.seed),
    lifeStories: loaded.lifeStories ?? newLifeStories(loaded.seed),
    fanVoices: loaded.fanVoices ?? newFanVoices(loaded.seed),
    founder: loaded.founder ?? newFounder(loaded.seed),
    rivalLeagues:
      loaded.rivalLeagues ??
      newRivalLeagues(world, loaded.countries, loaded.sports, loaded.quarter),
    rivalStars:
      loaded.rivalStars ??
      newRivalStars(loaded.seed, world, loaded.countries, loaded.sports, loaded.quarter),
    rivalTraditions:
      loaded.rivalTraditions ?? newRivalTraditions(world, loaded.countries, loaded.sports),
    recap: loaded.recap ?? newRecap(loaded, world),
  };
  const problems = invariantsOf(state, world);
  if (problems.length > 0) {
    throw new SaveError(`Save does not fit the current game content:\n  ${problems.join("\n  ")}`);
  }
  return state;
}
