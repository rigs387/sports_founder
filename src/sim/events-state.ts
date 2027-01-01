import { z } from "zod";
import {
  BOOM_CAUSES,
  DIRECTOR_ASKS,
  dealDemandSchema,
  dealSlotSchema,
  FAN_TIES,
  FINAL_KINDS,
  FOUNDER_MOVES,
  healthLevelSchema,
  LIFE_STORY_KINDS,
  leagueTierSchema,
  REVERSAL_ANSWERS,
  SLUMP_CAUSES,
  STAR_OUTCOMES,
  STAR_STORY_KINDS,
  TOP_FIGHT_CAUSES,
  TRADITION_ASKS,
  TRADITION_OUTCOMES,
  timedEventEffectSchema,
  traditionTypeSchema,
} from "../content";

/** The recorded flagship season a season card tells (GDD v1.15). */
export const seasonFactsSchema = z.strictObject({
  season: z.int().positive(),
  format: z.enum(["european", "american"]),
  championId: z.int().positive(),
  runnerUpId: z.int().positive(),
  /** The champion's titles in a row, this one included. */
  streak: z.int().positive(),
  /** Points between the top two of the final table. */
  pointsGap: z.int().nonnegative(),
  /** American format: the final's score margin (0 when deciders settled it). Null in European. */
  finalMargin: z.int().nonnegative().nullable(),
  /** The champion's leading player and the season's top scorer, where recorded (GDD v1.16). */
  championPlayerId: z.int().positive().nullable(),
  topScorerId: z.int().positive().nullable(),
  topScorerScores: z.int().nonnegative().nullable(),
  /** The season's Player of the Season (GDD v1.33); null before save format 24. */
  playerOfSeasonId: z.int().positive().nullable(),
});

/**
 * The recorded flagship star fact a star card tells (GDD v1.16). Counts are the season's (breakout)
 * or the career's (every other card). `otherClubId` is the club a star moved from; `candidateId`
 * the successor a succession card names.
 */
export const starFactsSchema = z.strictObject({
  playerId: z.int().positive(),
  clubId: z.int().positive(),
  otherClubId: z.int().positive().nullable(),
  candidateId: z.int().positive().nullable(),
  season: z.int().positive(),
  scores: z.int().nonnegative(),
  matches: z.int().nonnegative(),
  clubScores: z.int().nonnegative(),
  seasons: z.int().nonnegative(),
  /** A running story's chapter (GDD v1.59), as it stood when the card was told. */
  story: z
    .strictObject({
      storyId: z.int().positive(),
      kind: z.enum(STAR_STORY_KINDS),
      outcome: z.enum(STAR_OUTCOMES).nullable(),
      from: z.number().nonnegative(),
      to: z.number().nonnegative(),
      /** Contract: a year's wage now, and at the pay asked for, in cash. */
      wage: z.number().nonnegative(),
      ask: z.number().nonnegative(),
      half: z.number().nonnegative(),
      moved: z.int().nonnegative(),
    })
    .optional(),
  /** Where a star went, or would go: a country (GDD v1.59). */
  toId: z.string().min(1).optional(),
});

/** The season's table as a race card tells it (GDD v1.54): opening day, the title race or a bet. */
export const raceFactsSchema = z.strictObject({
  kind: z.enum(["opening", "runaway", "close", "trouble", "bet"]),
  season: z.int().positive(),
  round: z.int().positive(),
  rounds: z.int().positive(),
  /** Points between the top two. */
  gap: z.int().nonnegative(),
  /** The club the card is about: the leader, or the founding club in trouble. */
  clubId: z.int().positive(),
  /** The founding club while it plays at the seat, else null. */
  foundingId: z.int().positive().nullable(),
  /** The top of the table, and the founding club wherever it stands. */
  rows: z.array(
    z.strictObject({
      clubId: z.int().positive(),
      place: z.int().positive(),
      won: z.int().nonnegative(),
      drawn: z.int().nonnegative(),
      lost: z.int().nonnegative(),
      points: z.int().nonnegative(),
    }),
  ),
  /** A settled bet on the chase: whether it won, and who topped the final table. */
  bet: z.strictObject({ won: z.boolean(), topId: z.int().positive() }).nullable(),
});

/** A chapter of a rival sport's boom or slump (GDD v1.57), as its landmark and its card tell it. */
export const swingFactsSchema = z.strictObject({
  swingId: z.int().positive(),
  sportId: z.string().min(1),
  causeId: z.enum([...BOOM_CAUSES, ...SLUMP_CAUSES]),
  chapter: z.enum(["start", "height", "over"]),
  boom: z.boolean(),
  /** The year it started, and the sport's world fans against then (0.1 = +10%). */
  since: z.int(),
  change: z.number(),
  /** Countries that follow the sport, and its biggest ones in the home region. */
  markets: z.int().nonnegative(),
  strongest: z.array(z.string().min(1)),
  /** What came of it, once over: leagues collapsed (the biggest named), Elite places lost and won. */
  collapsed: z.array(z.string().min(1)),
  collapses: z.int().nonnegative(),
  eliteLost: z.array(z.string().min(1)),
  eliteWon: z.array(z.string().min(1)),
  /** Where the player went after it. */
  chasedIn: z.string().min(1).nullable(),
  star: z.string().min(1).nullable(),
});
export type SwingFacts = z.infer<typeof swingFactsSchema>;

/** A regular's goodbye (GDD v1.61), as its landmark and its card tell it. */
export const farewellSchema = z.strictObject({
  name: z.string().min(1),
  job: z.string().min(1),
  place: z.string().min(1),
  /** Years the player knew them. */
  years: z.int().nonnegative(),
  next: z.string().min(1),
  tie: z.enum(FAN_TIES),
  /** In the birthplace, the seat or a focus country. */
  near: z.boolean(),
});
export type Farewell = z.infer<typeof farewellSchema>;

/** A way the founder can spend a turn (GDD v1.54), with the fact it is drawn from. */
export const founderOfferSchema = z.strictObject({
  id: z.enum(FOUNDER_MOVES),
  /** Where its effects land. */
  countryId: z.string().min(1),
  clubId: z.int().positive().nullable(),
  place: z.string().min(1).nullable(),
  sportId: z.string().min(1).nullable(),
});

/** The legacy goals' ids (GDD v1.38), as the simulation lists them (LEGACY_GOALS). */
export const LEGACY_GOAL_IDS = [
  "everyContinent",
  "heartlands",
  "professionalLeagues",
  "eliteContinents",
  "everyMarket",
  "century",
  "hostEveryContinent",
  "anchorChampion",
] as const;

/**
 * A World Championship story (GDD v1.37): the tournament and how the card's country fared. The
 * opponent is who knocked it out, or for the champion, whom it beat in the final.
 */
export const championshipFactsSchema = z.strictObject({
  season: z.int().positive(),
  year: z.int(),
  /** The tournament's number, 1 for the first. */
  number: z.int().positive(),
  hostId: z.string().min(1),
  roundsWon: z.int().nonnegative(),
  rounds: z.int().positive(),
  opponentId: z.string().min(1).nullable(),
  champion: z.boolean(),
  /** Went out in the groups (GDD v1.58): there is no single opponent to name. */
  inGroups: z.boolean(),
  /** The flagship star in the champions' squad (GDD v1.59). */
  starId: z.int().positive().optional(),
});

/** The tradition a tradition card tells (GDD v1.22): its id and type, as recorded. */
export const traditionFactsSchema = z.strictObject({
  traditionId: z.int().positive(),
  type: traditionTypeSchema,
  /** A chapter of its story (GDD v1.60), as it stood when the card was told. */
  story: z
    .strictObject({
      storyId: z.int().positive(),
      ask: z.enum(TRADITION_ASKS),
      outcome: z.enum(TRADITION_OUTCOMES).nullable(),
      clubId: z.int().positive(),
      place: z.int().nonnegative(),
      cash: z.number(),
      moved: z.int().nonnegative(),
    })
    .optional(),
});

/** The deal a deal card tells (GDD v1.28), as recorded when it broke or ended. */
export const dealFactsSchema = z.strictObject({
  dealId: z.int().positive(),
  partnerId: z.string().min(1),
  slot: dealSlotSchema,
  /** The broken demand; null for a deal that ran its term. */
  demand: dealDemandSchema.nullable(),
  /** Cash the breach cost the league (0 for a deal that ran its term). */
  penalty: z.number().nonnegative(),
});

/**
 * The venue fact a venue card tells (GDD v1.30): the level opened, a record crowd, or the youth level
 * left after one closed, and why (GDD v1.52).
 */
export const venueFactsSchema = z.strictObject({
  level: z.int().min(0).max(5),
  /** A record crowd and the ground it is credited to; null for a level opening. */
  crowd: z.int().nonnegative().nullable(),
  clubId: z.int().positive().nullable(),
  /** The record's crowd a game as the screen shows it (GDD v1.34); null before. */
  matchCrowd: z.int().nonnegative().nullable().default(null),
  youthLost: z.enum(["upkeep", "tier"]).optional(),
});

/** The Hall of Fame class a class card tells (GDD v1.31): its season and inductees' ids. */
export const hallFactsSchema = z.strictObject({
  season: z.int().positive(),
  /** Player inductees; empty for a class of builders only (GDD v1.40). */
  inducteeIds: z.array(z.int().positive()),
  /** The best player on the ballot left out (GDD v1.35), if any. */
  nearMissId: z.int().positive().nullable().default(null),
});

/**
 * What a late card reward paid in (GDD v1.39): cash into the flagship league, cash into another
 * league, tradition strength.
 */
export const LATE_REWARD_KINDS = ["seatCash", "leagueCash", "tradition"] as const;
export type LateRewardKind = (typeof LATE_REWARD_KINDS)[number];

/** A rival world championship's final (GDD v1.52): the champions' score first. */
export const rivalFinalSchema = z.strictObject({
  runnerUpId: z.string().min(1),
  kind: z.enum(FINAL_KINDS),
  score: z.tuple([z.int().nonnegative(), z.int().nonnegative()]),
});

/** A rival tradition as a card names it. */
const rivalTraditionFactSchema = z.strictObject({
  moment: z.enum(["start", "home", "legend", "retook"]),
  name: z.string().min(1),
});

export const eventRecordSchema = z.strictObject({
  id: z.int().positive(),
  templateId: z.string(),
  countryId: z.string(),
  turn: z.int().positive(),
  /**
   * When the card's fact happened (quarters simulated by then; GDD v1.24): a landmark's quarter, or
   * the turn's end for cards judged then. Records offered before v1.24 hold the turn's end.
   */
  quarter: z.int().nonnegative(),
  facts: z.strictObject({
    casual: z.int().nonnegative(),
    hardcore: z.int().nonnegative(),
    leagueTier: leagueTierSchema.nullable(),
    health: healthLevelSchema.nullable(),
    rivalId: z.string().nullable(),
    season: seasonFactsSchema.nullable(),
    star: starFactsSchema.nullable(),
    tradition: traditionFactsSchema.nullable(),
    deal: dealFactsSchema.nullable(),
    venue: venueFactsSchema.nullable(),
    hall: hallFactsSchema.nullable(),
    /** A rival's countermove at the seat (GDD v1.34); absent in older records. */
    countermove: z
      .strictObject({
        move: z.string(),
        endQuarter: z.int().nonnegative(),
        endYear: z.int(),
      })
      .nullable()
      .default(null),
    /** A World Championship story (GDD v1.37); absent in older records. */
    championship: championshipFactsSchema.nullable().default(null),
    /** The fork a growth-fork card offers (GDD v1.44). */
    // The fork a growth-fork card offers, or the level a level-opened toast names (GDD v1.44).
    growth: z
      .strictObject({ forkId: z.string().min(1).nullable(), nodeId: z.string().min(1).nullable() })
      .optional(),
    /** The legacy goal a legacy card tells (GDD v1.38); absent in older records. */
    legacy: z
      .strictObject({ goalId: z.enum(LEGACY_GOAL_IDS) })
      .nullable()
      .default(null),
    /** The season a stoppage lost and the union's term that ended it (GDD v1.39). */
    stoppage: z
      .strictObject({ season: z.int().positive(), term: z.int().positive() })
      .nullable()
      .default(null),
    /**
     * Rival news (GDD v1.47 topic 5): the sport the news is about and the other sport it names
     * (the one passed or the old leader; null for none). Either may be the player's sport. After
     * stoppage, where rival-news-cards.ts writes it: a loaded save must re-serialize byte for byte.
     */
    rivalNews: z
      .strictObject({
        sportId: z.string().min(1),
        otherId: z.string().min(1).nullable(),
        /** League news (GDD v1.50): the tier in trouble, returned to or fallen from, and to. */
        league: z.strictObject({ tier: leagueTierSchema, to: leagueTierSchema }).optional(),
        /** A legend's retirement (GDD v1.50): the name and the career's honors. */
        legend: z
          .strictObject({
            name: z.string().min(1),
            mvps: z.int().nonnegative(),
            awards: z.int().nonnegative(),
          })
          .optional(),
        /** The tradition born in this moment, or lost in it (GDD v1.50 topic 4). */
        born: rivalTraditionFactSchema.optional(),
        lost: z.array(rivalTraditionFactSchema).min(1).optional(),
        /** Why a tradition told on its own card was lost. */
        lostTo: z.enum(["collapse", "fans"]).optional(),
      })
      .optional(),
    /** Who won a rival's world championship and its MVP (GDD v1.50 topic 3); absent in older records. */
    rivalChampion: z
      .strictObject({
        countryId: z.string().min(1),
        mvp: z.string().min(1),
        /** The final (GDD v1.52), and whether the champions hosted; absent in older records. */
        final: rivalFinalSchema.extend({ home: z.boolean() }).optional(),
        /** The famous ground a win at home made (GDD v1.50 topic 4). */
        born: rivalTraditionFactSchema.optional(),
      })
      .optional(),
    /** A relocation ask (GDD v1.41): the club and its old and new town. */
    relocation: z
      .strictObject({
        clubId: z.int().positive(),
        from: z.string().min(1),
        to: z.string().min(1),
        /** The owners' losses staying would cost the seat league, when asked (sim cash). */
        loss: z.number().min(0),
        /** The bad seasons running that made the ask. */
        seasons: z.int().positive(),
      })
      .optional(),
    /** The leagues an orphaned seat may go to (GDD v1.40), most hardcore fans first. */
    seat: z.strictObject({ candidates: z.array(z.string().min(1)).min(1) }).optional(),
    /** A deal partner's rule proposal (GDD v1.41), and the backlash it would bring then. */
    proposal: z
      .strictObject({
        dealId: z.int().positive(),
        partnerId: z.string().min(1),
        slot: dealSlotSchema,
        axis: z.string().min(1),
        from: z.string().min(1),
        to: z.string().min(1),
        demoted: z.int().nonnegative(),
      })
      .optional(),
    director: z
      .strictObject({
        name: z.string().min(1),
        directorId: z.int().positive().optional(),
        /** The hardcore fans a scandal cost. */
        demoted: z.int().positive().optional(),
        /** The ask an ask card tells (GDD v1.41), and the standout keep-our-star names. */
        ask: z.enum(DIRECTOR_ASKS).optional(),
        standoutId: z.int().positive().optional(),
      })
      .optional(),
    /** The reversal a card tells (GDD v1.49), at its start, turning point, spread or end. */
    reversal: z
      .strictObject({
        reversalId: z.int().positive(),
        causeId: z.string().min(1),
        /** The neighbors reached: all so far at the turning point, the new ones on a spread. */
        reached: z.array(z.string().min(1)),
        outcome: z.enum(["rivalry", "scar", "none"]).nullable(),
        chapter: z.enum(["start", "late", "holding", "spread", "ended"]),
        /** The player's fans at risk, as a range. */
        low: z.int().nonnegative(),
        high: z.int().nonnegative(),
        answer: z.enum(REVERSAL_ANSWERS).nullable(),
        /** The once-in-a-generation star it is about (GDD v1.50 topic 3). */
        star: z.string().min(1).optional(),
      })
      .optional(),
    /** The personal story a card tells (GDD v1.49, step 6), and the choice by then. */
    story: z
      .strictObject({
        storyId: z.int().positive(),
        kind: z.enum(LIFE_STORY_KINDS),
        chapter: z.enum(["decision", "again", "return", "end"]),
        choice: z.enum(["kept", "passed"]).nullable(),
      })
      .optional(),
    /** An Elite place won, warned of or lost (GDD v1.56): its rank and who left for where. */
    elite: z
      .strictObject({
        rank: z.int().min(1).nullable(),
        seat: z.boolean(),
        player: z.strictObject({ name: z.string().min(1), toId: z.string().min(1) }).nullable(),
      })
      .optional(),
    /** The season's table on a race card (GDD v1.54). */
    race: raceFactsSchema.optional(),
    /** The founder's offers (GDD v1.54), or the one that came back and the years since. */
    founder: z
      .strictObject({ offers: z.array(founderOfferSchema).min(1), years: z.int().nonnegative() })
      .optional(),
    /** A rival sport's boom or slump (GDD v1.57). */
    swing: swingFactsSchema.optional(),
    /** Why #1 was lost (build plan 2.54): how far ahead the rival is, and the biggest causes. */
    topLoss: z
      .strictObject({
        ahead: z.number().nonnegative(),
        causes: z.array(
          z.strictObject({
            id: z.enum(TOP_FIGHT_CAUSES),
            fans: z.int().nonnegative(),
            countries: z.int().nonnegative(),
          }),
        ),
      })
      .optional(),
    /** A regular's goodbye (GDD v1.61). */
    farewell: farewellSchema.optional(),
  }),
  resolution: z
    .strictObject({
      choiceId: z.string().nullable(),
      automatic: z.boolean(),
      turn: z.int().positive(),
      quarter: z.int().nonnegative(),
      cost: z.number().nonnegative(),
      ppGained: z.number().nonnegative(),
      /** The late reward paid in place of PP (GDD v1.39); null for PP, nothing, or older records. */
      reward: z
        .strictObject({ kind: z.enum(LATE_REWARD_KINDS), amount: z.number().nonnegative() })
        .nullable()
        .default(null),
    })
    .nullable(),
});
export type RaceFacts = z.infer<typeof raceFactsSchema>;
export type FounderOffer = z.infer<typeof founderOfferSchema>;
export const eventStateSchema = z.strictObject({
  nextId: z.int().positive(),
  landmarkCursor: z.int().nonnegative(),
  offered: z.record(z.string(), z.int().positive()),
  /** Season card id → the flagship season it was last offered for (cooldowns in seasons). */
  seasonOffered: z.record(z.string(), z.int().positive()),
  pending: z.array(eventRecordSchema),
  history: z.array(eventRecordSchema),
  modifiers: z.array(
    z.strictObject({
      eventId: z.int().positive(),
      countryId: z.string(),
      effect: timedEventEffectSchema,
      endQuarter: z.int().positive(),
    }),
  ),
});
export type EventRecord = z.infer<typeof eventRecordSchema>;
export type SeasonFacts = z.infer<typeof seasonFactsSchema>;
export type StarFacts = z.infer<typeof starFactsSchema>;
export type TraditionFacts = z.infer<typeof traditionFactsSchema>;
export type DealFacts = z.infer<typeof dealFactsSchema>;
export type VenueFacts = z.infer<typeof venueFactsSchema>;
export type HallFacts = z.infer<typeof hallFactsSchema>;
export type ChampionshipFacts = z.infer<typeof championshipFactsSchema>;
export type EventState = z.infer<typeof eventStateSchema>;
export const emptyEvents = (landmarkCursor: number): EventState => ({
  nextId: 1,
  landmarkCursor,
  offered: {},
  seasonOffered: {},
  pending: [],
  history: [],
  modifiers: [],
});
