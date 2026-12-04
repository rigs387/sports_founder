import { z } from "zod";
import {
  AXIS_IDS,
  type AxisId,
  DIRECTOR_ASKS,
  dealClauseSchema,
  dealDemandSchema,
  dealSlotSchema,
  escalationLevelSchema,
  formatPath,
  GENOME_AXES,
  genomeSchema,
  growthCategorySchema,
  healthLevelSchema,
  LEAGUE_TIERS,
  leagueTierSchema,
  ticketStanceSchema,
  timedCountermoveSchema,
  traditionTypeSchema,
} from "../content";
import { newAgreement } from "./agreement";
import { tierEntry } from "./calendar";
import { newCulture } from "./culture";
import { newDeals } from "./deals";
import { newDirectors } from "./directors";
import { emptyEvents, eventStateSchema, LEGACY_GOAL_IDS } from "./events-state";
import { isDaughterName } from "./family";
import { newFlagship, staffFlagship } from "./flagship";
import { newGrowth } from "./growth";
import { inducteeFacts, newHallOfFame } from "./hall-of-fame";
import { defaultGroundName, defaultIdentitySetup, foundingClubOf } from "./identity";
import { invariantsOf } from "./invariants";
import { newLeague } from "./leagues";
import { newFront, newRivalState } from "./rivals";
import { MAX_SEED } from "./rng";
import { defaultGenome } from "./setup";
import { newStandouts } from "./standouts";
import { type FlagshipState, type GameState, type Genome, MIN_WAGES, type World } from "./types";
import { newWorldChampionship } from "./world-championship";

/** Bump when the save shape changes, and add a migration from the previous version. */
export const SAVE_FORMAT_VERSION = 36;

export class SaveError extends Error {
  override name = "SaveError";
}

const count = z.int().min(0);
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

const lossReasonSchema = z.enum(["faded", "folded", "broken", "renamed", "lifted"]);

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
    kind: z.literal("rivalCountermove"),
    turn: z.int().min(1),
    quarter: count,
    countryId: z.string().min(1),
    sportId: z.string().min(1),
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
      backing: z
        .strictObject({
          season: z.int().min(1),
          influence: z.number().min(0).max(1),
          weight: z.number().positive(),
          honors: z.boolean(),
          mentee: z.int().min(1).nullable(),
        })
        .nullable(),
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
      countermoves: z.array(
        z.strictObject({
          kind: timedCountermoveSchema,
          sportId: z.string().min(1),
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
          .strictObject({ turn: z.int().min(1), quarter: count, reason: lossReasonSchema })
          .nullable(),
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
            reachedElite: z.boolean(),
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
    bids: z.array(z.string().min(1)),
    hostId: z.string().min(1).nullable(),
    tournaments: z.array(
      z.strictObject({
        season: z.int().min(1),
        year: z.int(),
        hostId: z.string().min(1),
        teams: z.array(
          z.strictObject({
            countryId: z.string().min(1),
            seed: z.int().min(1),
            players: z.array(z.strictObject({ playerId: z.int().min(1), name: z.string().min(1) })),
          }),
        ),
        rounds: z.array(
          z.array(
            z.strictObject({
              a: z.string().min(1),
              b: z.string().min(1),
              winner: z.string().min(1),
            }),
          ),
        ),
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
        levy: z.number().min(0),
        championship: z.number().min(0),
      }),
    })
    .default({ cash: 0, last: { dues: 0, levy: 0, championship: 0 } }),
});

const saveFileSchema = z.strictObject({
  formatVersion: z.literal(SAVE_FORMAT_VERSION),
  state: gameStateSchema,
});

type RawSave = { formatVersion: number; state: Record<string, unknown> };
type RawCountry = Record<string, unknown>;

const rawCountries = (state: Record<string, unknown>): RawCountry[] =>
  Array.isArray(state.countries) ? (state.countries as RawCountry[]) : [];

/**
 * Migrations from each older format version to the next. A save at version N is passed through
 * migrations[N], then migrations[N + 1], ... until it reaches the current version.
 */
const migrations: Record<number, (save: RawSave, world: World) => RawSave> = {
  // 35 → 36: "How much?" cards (GDD v1.44). Every backing so far was bought at the standard
  // spend level, so its influence works at full weight.
  35: (save) => {
    const flagship = save.state.flagship as { players: { backing: object | null }[] };
    const players = flagship.players.map((player) => ({
      ...player,
      backing: player.backing && { weight: 1, ...player.backing },
    }));
    return { formatVersion: 36, state: { ...save.state, flagship: { ...flagship, players } } };
  },
  // 34 → 35: investment, not purchases (GDD v1.44). Prestige no longer banks; the tracks start
  // with nothing invested and the starting dials, the levels already open kept.
  34: (save, world) => {
    const { pp: _pp, ...state } = save.state;
    return { formatVersion: 35, state: { ...state, growth: state.growth ?? newGrowth(world) } };
  },
  // 33 → 34: league directors (GDD v1.40). None serving yet: focus countries' leagues draw theirs
  // when the next turn ends.
  33: (save) => ({
    formatVersion: 34,
    state: { ...save.state, directors: newDirectors(save.state.seed as number) },
  }),
  // 32 → 33: the players' agreement (GDD v1.39). No union yet: talks open at the next offseason
  // with a Professional seat, and the default terms hold until then.
  32: (save) => ({
    formatVersion: 33,
    state: { ...save.state, agreement: newAgreement(save.state.seed as number) },
  }),
  // 31 → 32: legacy goals (GDD v1.38). None on record; goals already met are found at the next
  // turn's end.
  31: (save) => ({ formatVersion: 32, state: { ...save.state, legacy: { done: [] } } }),
  // 30 → 31: world titles count for the Hall (GDD v1.37). Inductees so far have none on record.
  30: (save) => {
    const hall = save.state.hallOfFame as { inductees: Record<string, unknown>[] };
    return {
      formatVersion: 31,
      state: {
        ...save.state,
        hallOfFame: {
          ...hall,
          inductees: hall.inductees.map((inductee) => ({
            ...inductee,
            facts: { ...(inductee.facts as Record<string, unknown>), worldTitles: 0 },
          })),
        },
      },
    };
  },
  // 29 → 30: tournaments are played (GDD v1.37). Hosts recorded without a tournament are
  // dropped: nothing was played.
  29: (save) => ({
    formatVersion: 30,
    state: {
      ...save.state,
      worldChampionship: {
        ...(save.state.worldChampionship as Record<string, unknown>),
        tournaments: [],
        lifts: [],
      },
    },
  }),
  // 28 → 29: the World Championship (GDD v1.37). Not founded.
  28: (save) => ({
    formatVersion: 29,
    state: {
      ...save.state,
      worldChampionship: (({ lifts: _none, ...championship }) => championship)(
        newWorldChampionship(save.state.seed as number),
      ),
    },
  }),
  // 27 → 28: Player of the Year (GDD v1.37). No past winners.
  27: (save) => ({
    formatVersion: 28,
    state: {
      ...save.state,
      standouts: { ...(save.state.standouts as Record<string, unknown>), playersOfYear: [] },
    },
  }),
  // 26 → 27: standouts (GDD v1.37). None yet; leagues fill their places at the next turn's end.
  26: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    return {
      formatVersion: 27,
      state: {
        ...save.state,
        standouts: (({ playersOfYear: _none, ...standouts }) => standouts)(
          newStandouts(save.state.seed as number, flagship.season),
        ),
      },
    };
  },
  // 25 → 26: growth tracks (GDD v1.35). Old nodes the tracks still have are kept, in order, while
  // their track's rules hold (the levels before, a side of the fork before, no fork sibling); the
  // rest are dropped without a refund.
  25: (save, world) => {
    const owned = Array.isArray(save.state.growthNodes) ? (save.state.growthNodes as string[]) : [];
    const kept: string[] = [];
    for (const id of owned) {
      const node = world.growthTree.nodes.find((candidate) => candidate.id === id);
      if (!node || kept.includes(id)) continue;
      const fork = world.growthTree.forks.find((f) => f.nodes.includes(id));
      if (
        node.requires.every((required) => kept.includes(required)) &&
        (node.requiresAny.length === 0 || node.requiresAny.some((any) => kept.includes(any))) &&
        !fork?.nodes.some((sibling) => sibling !== id && kept.includes(sibling))
      )
        kept.push(id);
    }
    return { formatVersion: 26, state: { ...save.state, growthNodes: kept } };
  },
  // 24 → 25: the Hall is for people (GDD v1.35). The Moments wing's firsts leave the Hall (they are
  // the Almanac's history, read from landmarks); player inductees keep their facts, with career
  // units and all-time rank read from today's records; nobody has been passed over yet. Class
  // landmarks and class cards name no near-miss.
  24: (save, world) => {
    const flagship = save.state.flagship as FlagshipState;
    const hall = save.state.hallOfFame as {
      startSeason: number;
      inductees: Record<string, unknown>[];
      nextId: number;
      ballots?: unknown[];
    };
    const facts = (playerId: number) => {
      const player = flagship.players.find((p) => p.id === playerId);
      return player
        ? inducteeFacts({ flagship, landmarks: [] }, world, player)
        : { careerUnits: 0, allTimeRank: 1 };
    };
    const landmarkList = (Array.isArray(save.state.landmarks) ? save.state.landmarks : []).map(
      (landmark: Record<string, unknown>) =>
        landmark.kind === "hallOfFameClass"
          ? { ...landmark, nearMissId: landmark.nearMissId ?? null }
          : landmark,
    );
    const events = save.state.events as Record<string, unknown>;
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => {
        const eventFacts = event.facts as Record<string, unknown>;
        const hallFacts = eventFacts.hall as Record<string, unknown> | null;
        return hallFacts
          ? {
              ...event,
              facts: {
                ...eventFacts,
                hall: { ...hallFacts, nearMissId: hallFacts.nearMissId ?? null },
              },
            }
          : event;
      });
    return {
      formatVersion: 25,
      state: {
        ...save.state,
        landmarks: landmarkList,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        hallOfFame: {
          startSeason: hall.startSeason,
          inductees: hall.inductees
            .filter((inductee) => (inductee.wing ?? "players") === "players")
            .map(({ wing: _w, first: _f, landmarkIndex: _l, facts: kept, ...inductee }) => {
              const read = facts(inductee.playerId as number);
              return {
                ...inductee,
                facts: {
                  ...(kept as Record<string, unknown>),
                  careerUnits: (kept as Record<string, unknown>).careerUnits ?? read.careerUnits,
                  allTimeRank: (kept as Record<string, unknown>).allTimeRank ?? read.allTimeRank,
                },
              };
            }),
          nextId: hall.nextId,
          ballots: hall.ballots ?? [],
        },
      },
    };
  },
  // 23 → 24: awards (GDD v1.33). No retroactive awards: past seasons have no Player of the Season,
  // season cards name none, and Hall of Fame inductees have no award count.
  23: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    const events = save.state.events as Record<string, unknown>;
    const hall = save.state.hallOfFame as { inductees: Record<string, unknown>[] };
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => {
        const facts = event.facts as Record<string, unknown>;
        const season = facts.season as Record<string, unknown> | null;
        return season
          ? { ...event, facts: { ...facts, season: { ...season, playerOfSeasonId: null } } }
          : event;
      });
    return {
      formatVersion: 24,
      state: {
        ...save.state,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        flagship: {
          ...flagship,
          seasons: flagship.seasons.map((summary) => ({ ...summary, playerOfSeason: null })),
        },
        hallOfFame: {
          ...hall,
          inductees: hall.inductees.map((inductee) => {
            const facts = inductee.facts as Record<string, unknown> | null;
            if (!facts) return inductee;
            const { starSeasons, titles, topScorerSeasons, record, scores } = facts;
            return {
              ...inductee,
              facts: { starSeasons, titles, topScorerSeasons, awards: 0, record, scores },
            };
          }),
        },
      },
    };
  },
  // 22 → 23: the Hall of Fame (GDD v1.31). An empty Hall with no retroactive inductions: only
  // players retiring from the season under way, and firsts recorded from now on, count. Recorded
  // events tell no class.
  22: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    const landmarks = Array.isArray(save.state.landmarks) ? save.state.landmarks : [];
    const events = save.state.events as Record<string, unknown>;
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => ({
        ...event,
        facts: { ...(event.facts as Record<string, unknown>), hall: null },
      }));
    return {
      formatVersion: 23,
      state: {
        ...save.state,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        hallOfFame: newHallOfFame(flagship.season),
      },
    };
  },
  // 21 → 22: venues (GDD v1.30). Every league starts at level 1 with nothing building and no
  // record crowd; past seasons carry no crowd and set no record; recorded events tell no venue.
  21: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    const events = save.state.events as Record<string, unknown>;
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => ({
        ...event,
        facts: { ...(event.facts as Record<string, unknown>), venue: null },
      }));
    return {
      formatVersion: 22,
      state: {
        ...save.state,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        countries: rawCountries(save.state).map((country) =>
          country.league
            ? {
                ...country,
                league: {
                  ...(country.league as object),
                  venue: { level: 1, building: null, record: null },
                },
              }
            : country,
        ),
        flagship: {
          ...flagship,
          seasons: flagship.seasons.map((summary) => ({
            ...summary,
            crowd: null,
            recordCrowd: false,
          })),
        },
      },
    };
  },
  // 20 → 21: deal clauses (GDD v1.29). Signed deals start with no clause record, judged against
  // the seat country's fans now.
  20: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    const seat = rawCountries(save.state).find((c) => c.countryId === flagship.countryId) as
      | { fans?: { casual: number; hardcore: number }[] }
      | undefined;
    const fans = seat?.fans?.[0];
    const mark = fans ? fans.casual + fans.hardcore : 0;
    return {
      formatVersion: 21,
      state: {
        ...save.state,
        flagship: {
          ...flagship,
          deals: {
            ...flagship.deals,
            signed: flagship.deals.signed.map((deal) => ({
              ...deal,
              clauseMet: 0,
              clauseMisses: 0,
              fansMark: mark,
            })),
          },
        },
      },
    };
  },
  // 19 → 20: flagship deals (GDD v1.28). Nothing signed and no offers made: the media baseline
  // cut starts at the next offseason, when the first offers arrive. An offseason already open
  // makes none: the next End Turn closes it before offers are made. Recorded events tell no deal.
  19: (save) => {
    const flagship = save.state.flagship as Omit<FlagshipState, "deals">;
    const events = save.state.events as Record<string, unknown>;
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => ({
        ...event,
        facts: { ...(event.facts as Record<string, unknown>), deal: null },
      }));
    return {
      formatVersion: 20,
      state: {
        ...save.state,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        flagship: { ...flagship, deals: newDeals(Number(save.state.seed)) },
      },
    };
  },
  // 18 → 19: the offseason (GDD v1.24). The season under way plays on; the offseason first opens
  // when it ends. A save made just after a season ended keeps the season already started; one
  // whose season has run its quarters without a new one starting is in the offseason.
  18: (save) => {
    const flagship = save.state.flagship as FlagshipState;
    const over = flagship.quartersPlayed >= flagship.seasonQuarters;
    return {
      formatVersion: 19,
      state: { ...save.state, flagship: { ...flagship, offseason: over } },
    };
  },
  // 17 → 18: culture (GDD v1.22). No traditions and no retroactive history: facts count from the
  // flagship season under way, and only landmarks recorded from now on are read.
  17: (save, world) => {
    const flagship = save.state.flagship as FlagshipState;
    const landmarks = Array.isArray(save.state.landmarks) ? save.state.landmarks : [];
    // Recorded events tell no tradition.
    const events = save.state.events as Record<string, unknown>;
    const told = (list: unknown) =>
      (Array.isArray(list) ? list : []).map((event: Record<string, unknown>) => ({
        ...event,
        facts: {
          ...(event.facts as Record<string, unknown>),
          tradition: (event.facts as Record<string, unknown>).tradition ?? null,
        },
      }));
    return {
      formatVersion: 18,
      state: {
        ...save.state,
        events: { ...events, pending: told(events.pending), history: told(events.history) },
        culture: newCulture(
          Number(save.state.seed),
          flagship.season,
          landmarks.length,
          Number(save.state.quarter),
          world,
        ),
      },
    };
  },
  // 16 → 17: rules evolution (GDD v1.20). No amendments yet; every rule has stood since the start.
  16: (save) => ({
    formatVersion: 17,
    state: { ...save.state, rules: { amendments: [] } },
  }),
  // 15 → 16: sport identity (GDD v1.18). Generated defaults from the seed; the anchor's oldest
  // club becomes the founding club with its place and name unchanged, its ground named after its
  // town.
  15: (save, world) => {
    const seed = Number(save.state.seed);
    const anchor = String(save.state.anchorCountryId);
    const flagship = save.state.flagship as FlagshipState;
    const club = foundingClubOf(flagship.clubs, anchor);
    const defaults = defaultIdentitySetup(world, seed, anchor);
    return {
      formatVersion: 16,
      state: {
        ...save.state,
        identity: {
          sportName: defaults.sportName,
          foundingClubId: club?.id ?? 0,
          groundName: defaultGroundName(world, seed, club?.place ?? defaults.foundingPlace),
          birthplace: defaults.birthplace,
          ethos: defaults.ethos,
          terms: defaults.terms,
          emblem: defaults.emblem,
          // The founding family (GDD v1.40) from the same defaults, its founder leading from the
          // start, as a campaign founded with them has it.
          family: {
            name: defaults.familyName,
            heads: [
              {
                given: defaults.founderName,
                daughter: isDaughterName(world, anchor, defaults.founderName),
                tookOver: 0,
                handedOver: null,
              },
            ],
          },
        },
      },
    };
  },
  // 14 → 15: star cards (GDD v1.16). Backings carry no honors and no mentee; earlier star moves
  // were never backed; recorded events tell no star fact, and season cards name no players.
  14: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    const players = (Array.isArray(flagship.players) ? flagship.players : []).map(
      (player: Record<string, unknown>) => {
        const backing = player.backing as Record<string, unknown> | null;
        return {
          ...player,
          backing: backing && {
            ...backing,
            honors: backing.honors ?? false,
            mentee: backing.mentee ?? null,
          },
        };
      },
    );
    const landmarkList = (Array.isArray(save.state.landmarks) ? save.state.landmarks : []).map(
      (landmark: Record<string, unknown>) =>
        landmark.kind === "starMoved"
          ? { ...landmark, backed: landmark.backed ?? false }
          : landmark,
    );
    const events = save.state.events as Record<string, unknown>;
    const withStar = (records: unknown) =>
      (Array.isArray(records) ? records : []).map((record: { facts: Record<string, unknown> }) => {
        const season = record.facts.season as Record<string, unknown> | null;
        return {
          ...record,
          facts: {
            ...record.facts,
            season: season && {
              ...season,
              championPlayerId: null,
              topScorerId: null,
              topScorerScores: null,
            },
            star: null,
          },
        };
      });
    return {
      formatVersion: 15,
      state: {
        ...save.state,
        landmarks: landmarkList,
        events: { ...events, pending: withStar(events.pending), history: withStar(events.history) },
        flagship: { ...flagship, players },
      },
    };
  },
  // 13 → 14: backing stars (GDD v1.16). Nobody is backed.
  13: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    const players = (Array.isArray(flagship.players) ? flagship.players : []).map(
      ({ career, ...player }: Record<string, unknown>) => ({
        ...player,
        backing: player.backing ?? null,
        career,
      }),
    );
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    return { formatVersion: 14, state: { ...save.state, flagship: { ...flagship, players } } };
  },
  // 12 → 13: stars and careers (GDD v1.16). Nobody is a star, nobody has announced a final
  // season and nobody has retired; no past season made a star.
  12: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    const players = (Array.isArray(flagship.players) ? flagship.players : []).map(
      ({ career, ...player }: Record<string, unknown>) => ({
        ...player,
        starSince: player.starSince ?? null,
        finalSeason: player.finalSeason ?? false,
        retiredSeason: player.retiredSeason ?? null,
        career,
      }),
    );
    const seasons = (Array.isArray(flagship.seasons) ? flagship.seasons : []).map(
      (summary: Record<string, unknown>) => ({
        ...summary,
        newStarIds: Array.isArray(summary.newStarIds) ? summary.newStarIds : [],
      }),
    );
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    return {
      formatVersion: 13,
      state: { ...save.state, flagship: { ...flagship, players, seasons } },
    };
  },
  // 11 → 12: credited scores and career lines (GDD v1.16). Players start with empty careers;
  // the season in progress was not tallied from its start, so it is never tallied (no partial
  // career lines) and tallies begin with the next season. No past season has a top scorer.
  11: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    const migrated: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(flagship)) {
      if (key === "tallies") continue;
      if (key === "players" && Array.isArray(value)) {
        migrated.players = value.map((player: Record<string, unknown>) => ({
          ...player,
          career: player.career ?? [],
        }));
      } else if (key === "seasons" && Array.isArray(value)) {
        migrated.seasons = value.map((summary: Record<string, unknown>) => ({
          ...summary,
          topScorer: summary.topScorer ?? null,
        }));
      } else {
        migrated[key] = value;
      }
      if (key === "nextPlayerId") migrated.tallies = flagship.tallies ?? null;
    }
    return { formatVersion: 12, state: { ...save.state, flagship: migrated } };
  },
  // 10 → 11: leading players (GDD v1.16). Every active club gets a fresh leading player, with
  // ages spread as at founding, drawn on the flagship's own stream; no stars and no invented
  // careers. Dormant clubs get theirs when they return.
  10: (save, world) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    const shaped: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(flagship)) {
      shaped[key] = value;
      if (key === "nextClubId") {
        shaped.players = [];
        shaped.nextPlayerId = 1;
      }
    }
    const staffed = staffFlagship(shaped as unknown as FlagshipState, world);
    return { formatVersion: 11, state: { ...save.state, flagship: staffed } };
  },
  // 9 → 10: the flagship's match rule follows the genome's scoring frequency (GDD v1.16). Every
  // season before this format was played under the old single rule, which is the medium rule, and
  // a season in progress finishes under it; the genome's rule starts with the next season, so no
  // season mixes two rules. A flagship founded by the 7 → 8 migration already started its season
  // under the genome's rule.
  9: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    const withScoring = (record: Record<string, unknown>, after: string) => {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(record)) {
        if (key === "scoring") continue;
        out[key] = value;
        if (key === after) out.scoring = record.scoring ?? "medium";
      }
      return out;
    };
    const migrated = withScoring(flagship, "season");
    migrated.seasons = (Array.isArray(flagship.seasons) ? flagship.seasons : []).map(
      (summary: Record<string, unknown>) => withScoring(summary, "format"),
    );
    return { formatVersion: 10, state: { ...save.state, flagship: migrated } };
  },
  // 8 → 9: the flagship season as cards (GDD v1.15). Ratings never moved mid-season before this
  // format, so the current season's start ratings are the active clubs' ratings now. Finished
  // seasons keep no start ratings (no underdog story is told about them). Every recorded event
  // gets no season facts, and no season card has been offered yet.
  8: (save) => {
    const flagship = save.state.flagship as Record<string, unknown>;
    const clubs = (Array.isArray(flagship.clubs) ? flagship.clubs : []) as {
      id: number;
      countryId: string;
      rating: number;
      active: boolean;
    }[];
    const startRatings = clubs
      .filter((club) => club.active && club.countryId === flagship.countryId)
      .sort((a, b) => a.id - b.id)
      .map((club) => ({ clubId: club.id, rating: club.rating }));
    // Key order follows the schema, so the migrated state re-serializes byte-identically.
    const migrated: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(flagship)) {
      migrated[key] =
        key === "seasons" && Array.isArray(value)
          ? value.map((summary: object) => ({ ...summary, startRatings: [] }))
          : value;
      if (key === "table") migrated.startRatings = startRatings;
    }
    const events = save.state.events as Record<string, unknown>;
    const withSeason = (records: unknown) =>
      (Array.isArray(records) ? records : []).map((record: { facts: object }) => ({
        ...record,
        facts: { ...record.facts, season: null },
      }));
    return {
      formatVersion: 9,
      state: {
        ...save.state,
        events: {
          nextId: events.nextId,
          landmarkCursor: events.landmarkCursor,
          offered: events.offered,
          seasonOffered: {},
          pending: withSeason(events.pending),
          history: withSeason(events.history),
          modifiers: events.modifiers,
        },
        flagship: migrated,
      },
    };
  },
  // 7 → 8: the flagship league arrived (GDD v1.11, v1.14). The anchor holds the seat with fresh
  // clubs for its league's tier and a season that starts now; no past seasons are invented. Old
  // campaigns play the European format.
  7: (save, world) => {
    const { seed, anchorCountryId, quarter } = save.state;
    const anchorIndex = world.countries.findIndex((country) => country.id === anchorCountryId);
    const league = rawCountries(save.state)[anchorIndex]?.league as { tier?: unknown } | null;
    const tier = LEAGUE_TIERS.find((candidate) => candidate === league?.tier) ?? "amateur";
    return {
      formatVersion: 8,
      state: {
        ...save.state,
        seasonFormat: "european",
        flagship: newFlagship(
          world,
          Number(seed) || 0,
          String(anchorCountryId),
          tier,
          Number(quarter) || 0,
          (save.state.genome as Genome).scoring,
        ),
      },
    };
  },
  // 6 → 7: no retroactive rewards for old landmarks; future turns start the event deck.
  6: (save) => ({
    formatVersion: 7,
    state: {
      ...save.state,
      events: emptyEvents(Array.isArray(save.state.landmarks) ? save.state.landmarks.length : 0),
    },
  }),
  // 1 → 2: the genome, focus slots and the "other sports" bucket arrived. Version 1 saves came
  // from the pre-genome foundation build; they get the default genome and a focus slot on the
  // anchor. Their sports and countries must still match the current content to load.
  1: (save, world) => {
    const { seed, rng, anchorCountryId, turn, quarter, pp, ppTier, sports, countries } = save.state;
    return {
      formatVersion: 2,
      state: {
        seed,
        rng,
        anchorCountryId,
        genome: defaultGenome(world),
        turn,
        quarter,
        pp,
        ppTier,
        focus: [anchorCountryId],
        sports,
        countries,
      },
    };
  },

  // 2 → 3: leagues, the tier track, the campaign outcome, landmarks and yearly snapshots arrived.
  // The anchor gets its founding Amateur league with starting cash; no other country has a league
  // (formation re-checks every quarter, so qualifying countries form one on the next quarter).
  // History before the migration was never recorded, so landmarks and snapshots start empty.
  2: (save, world) => {
    const { seed, rng, anchorCountryId, genome, turn, quarter, pp, ppTier, focus, sports } =
      save.state;
    const anchorIndex = world.countries.findIndex((country) => country.id === anchorCountryId);
    const tier = typeof ppTier === "number" ? ppTier : 1;
    const slots = world.config.ppTiers.some((entry) => entry.tier === tier)
      ? tierEntry(tier, world.config).focusSlots
      : 1;
    const focusList = Array.isArray(focus) ? focus : [];
    return {
      formatVersion: 3,
      state: {
        seed,
        rng,
        anchorCountryId,
        genome,
        turn,
        quarter,
        pp,
        ppTier,
        tierTrack: {
          peakTier: tier,
          lastChangeTurn: null,
          pendingTierUp: null,
          turnsBelowLine: 0,
          slotsToDrop: Math.max(0, focusList.length - slots),
        },
        focus,
        outcome: null,
        sports,
        countries: rawCountries(save.state).map((country, index) => {
          const fans = Array.isArray(country.fans) ? country.fans : [];
          const hardcore = Number((fans[0] as { hardcore?: unknown } | undefined)?.hardcore ?? 0);
          return {
            countryId: country.countryId,
            fans: country.fans,
            league:
              index === anchorIndex
                ? { ...newLeague(world, index, Number(quarter) || 0, hardcore, []) }
                : null,
            leaguesFolded: 0,
            formationReadyQuarter: 0,
          };
        }),
        landmarks: [],
        yearly: [],
      },
    };
  },

  // 3 → 4: rival defense arrived. Rival genomes become campaign state, starting from content;
  // budgets start empty, no rival is paying attention anywhere yet, and no countermove is in
  // effect. The next quarters rebuild pressure from the player's hardcore gains.
  3: (save, world) => {
    const {
      seed,
      rng,
      anchorCountryId,
      genome,
      turn,
      quarter,
      pp,
      ppTier,
      tierTrack,
      focus,
      outcome,
      sports,
      landmarks,
      yearly,
    } = save.state;
    return {
      formatVersion: 4,
      state: {
        seed,
        rng,
        anchorCountryId,
        genome,
        turn,
        quarter,
        pp,
        ppTier,
        tierTrack,
        focus,
        outcome,
        sports,
        rivals: world.rivals.map((rival) => newRivalState(rival.id, rival.genome)),
        countries: rawCountries(save.state).map((country) => ({
          countryId: country.countryId,
          fans: country.fans,
          league: country.league,
          leaguesFolded: country.leaguesFolded,
          formationReadyQuarter: country.formationReadyQuarter,
          defense: world.rivals.map((rival) => newFront(rival.id)),
          countermoves: [],
        })),
        landmarks,
        yearly,
      },
    };
  },

  // 4 → 5: the growth tree arrived. Nothing was ever bought, so the campaign owns no nodes.
  // Generational turnover needs no state and starts with the next quarter.
  4: (save) => {
    const { focus, ...rest } = save.state;
    const state: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rest)) {
      state[key] = value;
      if (key === "tierTrack") {
        state.focus = focus;
        state.growthNodes = [];
      }
    }
    return { formatVersion: 5, state };
  },

  // 5 → 6: the win condition arrived. No version 5 campaign can have won, and its standing was never
  // recorded, so the hold starts from nothing and the next turn that ends at #1 records taking #1.
  // No #1 landmarks exist for the past.
  5: (save) => {
    const state: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(save.state)) {
      state[key] = value;
      if (key === "growthNodes") state.win = { atTop: false, turnsHeld: 0, won: null };
    }
    return { formatVersion: 6, state };
  },
};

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

  const state: GameState = result.data.state;
  const problems = invariantsOf(state, world);
  if (problems.length > 0) {
    throw new SaveError(`Save does not fit the current game content:\n  ${problems.join("\n  ")}`);
  }
  return state;
}
