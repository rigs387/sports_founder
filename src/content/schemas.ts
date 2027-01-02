import { z } from "zod";
import { fandomLevelsSchema } from "./fandom-levels";
import { AXIS_IDS, type AxisId, GENOME_AXES, type Genome } from "./genome-axes";

/** Reserved sport id for the player's own sport. Rivals may not use it. */
export const PLAYER_SPORT_ID = "player";
/** Reserved sport id for the passive "other sports" hardcore bucket. */
export const OTHER_SPORT_ID = "other";
export const RESERVED_SPORT_IDS: readonly string[] = [PLAYER_SPORT_ID, OTHER_SPORT_ID];

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, "must be a lowercase id (letters, digits, hyphens)");
const unitInterval = z.number().min(0).max(1);
/** A world program level (GDD v1.53): its share of the fund's income and what it does to aging. */
const programLevel = z.strictObject({ incomeShare: unitInterval, turnover: z.number().positive() });
const delta = z.number().min(-2).max(2);
/** One value for each scoring frequency option (low, medium, high). */
const byScoring = <T extends z.ZodType>(value: T) =>
  z.strictObject({ low: value, medium: value, high: value });

// ---- Countries -----------------------------------------------------------------------------

export const climateSchema = z.enum(["tropical", "arid", "temperate", "cold"]);
export const CLIMATES = climateSchema.options;

export const continentSchema = z.enum([
  "africa",
  "asia",
  "europe",
  "north-america",
  "south-america",
  "oceania",
]);
export const CONTINENTS = continentSchema.options;

export const fanSharesSchema = z.strictObject({
  casual: unitInterval,
  hardcore: unitInterval,
});

export const countrySchema = z.strictObject({
  id,
  continent: continentSchema,
  population: z.int().positive(),
  climate: climateSchema,
  incomePerPerson: z.number().positive(),
  urbanShare: unitInterval,
  languages: z.strictObject({ primary: id, secondary: id.optional() }),
  neighbors: z.array(id).default([]),
  seaLinks: z.array(id).default([]),
  otherHardcoreShare: unitInterval.optional(),
  /**
   * The "other sports" share before the six rivals of GDD v1.45 were split out of it (topic 6):
   * `otherHardcoreShare` is this less their hardcore, never below the floor (`residualOtherShare`).
   * Written by scripts/build-rival-fans.ts; the loader checks the two agree.
   */
  otherHardcoreBefore: unitInterval.optional(),
  /** A country floor for "other" where a sport it holds clearly dominates (GDD v1.45 topic 6). */
  otherHardcoreFloor: unitInterval.optional(),
  startingRivalFans: z.record(z.string(), fanSharesSchema).default({}),
});

export const countriesFileSchema = z.strictObject({
  countries: z.array(countrySchema).min(1),
});

// ---- Sources (GDD "Real-world data": every field records its source and year) ----------------

/** Country fields that must carry a source, either a default or a per-market entry. */
export const SOURCED_FIELDS = [
  "population",
  "incomePerPerson",
  "urbanShare",
  "climate",
  "continent",
  "languages",
  "neighbors",
  "seaLinks",
  "otherHardcoreShare",
  "otherHardcoreBefore",
  "otherHardcoreFloor",
] as const;
export type SourcedField = (typeof SOURCED_FIELDS)[number];
/** Starting fan buckets are sourced per rival sport: "startingRivalFans.<rival id>". */
export const FAN_FIELD_PREFIX = "startingRivalFans.";

export const sourceEntrySchema = z
  .strictObject({
    /** A dataset listed under `datasets`. */
    dataset: id.optional(),
    year: z.int().optional(),
    /** A figure modeled for this project: says what it was modeled on. */
    estimate: z.string().min(1).optional(),
    note: z.string().min(1).optional(),
  })
  .refine((entry) => (entry.dataset === undefined) !== (entry.estimate === undefined), {
    message: 'needs exactly one of "dataset" (a published source) or "estimate" (a modeled figure)',
  });

export const sourcesFileSchema = z.strictObject({
  datasets: z.record(
    id,
    z.strictObject({
      title: z.string().min(1),
      url: z.string().min(1).optional(),
      retrieved: z.string().min(1).optional(),
    }),
  ),
  /** Applies to every market unless the market overrides it. */
  defaults: z.record(z.string(), sourceEntrySchema),
  countries: z.record(z.string(), z.record(z.string(), sourceEntrySchema)).default({}),
  /** A source for every trend rate in sports.yaml (GDD v1.47 topic 3), by sport then region. */
  trends: z
    .record(
      z.string(),
      z.strictObject({
        continents: z.record(z.string(), sourceEntrySchema),
        countries: z.record(z.string(), sourceEntrySchema).default({}),
      }),
    )
    .default({}),
  markets: z.strictObject({
    added: z.record(z.string(), z.string().min(1)).default({}),
    omitted: z.record(z.string(), z.string().min(1)).default({}),
    "borders-dropped": z.record(z.string(), z.string().min(1)).default({}),
    "sea-links-folded-into-land-borders": z.array(z.string()).default([]),
  }),
});

// ---- Genome --------------------------------------------------------------------------------

/** A complete genome: exactly one option per axis, no extra axes. */
export const genomeSchema: z.ZodType<Genome> = z.strictObject({
  surface: z.enum(GENOME_AXES.surface.options),
  equipment: z.enum(GENOME_AXES.equipment.options),
  physical: z.enum(GENOME_AXES.physical.options),
  footprint: z.enum(GENOME_AXES.footprint.options),
  contact: z.enum(GENOME_AXES.contact.options),
  teamSize: z.enum(GENOME_AXES.teamSize.options),
  matchLength: z.enum(GENOME_AXES.matchLength.options),
  scoring: z.enum(GENOME_AXES.scoring.options),
  complexity: z.enum(GENOME_AXES.complexity.options),
  structure: z.enum(GENOME_AXES.structure.options),
});

export const leverSchema = z.enum(["affinity", "accessibility", "depth"]);
export const LEVERS = leverSchema.options;
export type Lever = z.infer<typeof leverSchema>;

/** Country attributes an option may condition on. */
export const numericAttributeSchema = z.enum([
  "wealth",
  "urbanDensity",
  "sportCulture",
  "mediaMarket",
]);
export const NUMERIC_ATTRIBUTES = numericAttributeSchema.options;
export type NumericAttribute = z.infer<typeof numericAttributeSchema>;

const numericConditions = Object.fromEntries(
  NUMERIC_ATTRIBUTES.map((attribute) => [attribute, delta.optional()]),
) as { [K in NumericAttribute]: z.ZodOptional<z.ZodNumber> };

/** Conditions for one lever: categorical (climate → delta) and numeric (attribute → weight). */
export const leverConditionsSchema = z.strictObject({
  climate: z.partialRecord(climateSchema, delta).optional(),
  ...numericConditions,
});

export const optionModifiersSchema = z.strictObject({
  base: z.partialRecord(leverSchema, delta).default({}),
  conditions: z.partialRecord(leverSchema, leverConditionsSchema).default({}),
});

const optionTables = Object.fromEntries(
  AXIS_IDS.map((axis) => [
    axis,
    z.strictObject(
      Object.fromEntries(
        GENOME_AXES[axis].options.map((option) => [option, optionModifiersSchema]),
      ),
    ),
  ]),
);

export const genomePresetSchema = z.strictObject({ id, genome: genomeSchema });

export const genomeFileSchema = z.strictObject({
  options: z.strictObject(optionTables) as unknown as z.ZodType<
    Record<AxisId, Record<string, OptionModifiers>>
  >,
  presets: z.array(genomePresetSchema).min(1),
});

// ---- Sports --------------------------------------------------------------------------------

/**
 * A rival's real trends (GDD v1.47 topic 3 decision 3, build plan 2.38 step 1): the annual growth
 * of its fan share at the campaign's start (2026), casual and hardcore alike, by continent with
 * country overrides. Built from docs/data/sport-trends-data.yaml by scripts/build-sport-trends.ts;
 * every rate has a `sources.yaml` entry and lies within config `trends`. The sim reads none yet.
 */
export const sportTrendsSchema = z.strictObject({
  continents: z.record(continentSchema, z.number().gt(-1).lt(1)),
  countries: z.record(id, z.number().gt(-1).lt(1)).default({}),
});

export const rivalSportSchema = z.strictObject({
  id,
  genome: genomeSchema,
  /**
   * The rival's hardcore fans were split out of the "other sports" bucket (GDD v1.45 topic 6), so
   * "other" is recomputed less them. False for soccer and cricket, modeled from the start.
   */
  fromOther: z.boolean().default(false),
  /** Whether the rival may copy the player's rules (GDD v1.45 topic 5: combat sports never do). */
  copiesRules: z.boolean().default(true),
  /** Real trends (GDD v1.47 topic 3), written by scripts/build-sport-trends.ts. */
  trends: sportTrendsSchema,
});

export const sportsFileSchema = z.strictObject({
  rivals: z.array(rivalSportSchema).min(1),
  otherSports: z.strictObject({
    hardcoreShareByContinent: z.record(continentSchema, unitInterval),
    /** "Other" never falls below this once the six rivals are split out (GDD v1.45 topic 6). */
    residualFloorByContinent: z.record(continentSchema, unitInterval),
  }),
});

// ---- Culture (GDD v1.22) -------------------------------------------------------------------

/**
 * The closed tradition vocabulary: four traditions and two artifacts from the first build, chants
 * (GDD v1.31), and curses, eras, the Invincibles, signature moves, matchday food and the
 * redemption a lifted curse becomes (GDD v1.35).
 */
/** What the book of the sport can tell (GDD v1.63, src/sim/story-book.ts). */
export const BOOK_EVENTS = [
  "founded",
  "firstChampion",
  "firstAbroad",
  "firstProfessional",
  "firstStar",
  "titleRun",
  "unbeaten",
  "curse",
  "chant",
  "hallOfFame",
  "championshipFounded",
  "firstWorldChampions",
  "homeChampions",
  "calledOff",
  "passed",
  "rankOneTaken",
  "rankOneLost",
  "won",
  "familyHandoff",
  "seatMoved",
  "ruleChanged",
  "reversal",
  "groundsLost",
  "eliteWon",
  "eliteLost",
  "seasonLost",
  "personReturned",
  "everyCountry",
  "legacyGoal",
  "birthplaceOutlived",
  "anchorCollapse",
  "retired",
] as const;
export type BookEventKind = (typeof BOOK_EVENTS)[number];

export const TRADITION_TYPES = [
  "derby",
  "rite",
  "legacy",
  "nationalName",
  "venue",
  "trophy",
  "chant",
  "curse",
  "era",
  "invincibles",
  "signatureMove",
  "matchdayFood",
  "redemption",
] as const;
/** The four that live through a story, one of each at a time (GDD v1.60). */
export const STORY_TRADITIONS = ["derby", "curse", "venue", "chant"] as const;
/** What a tradition's story asks: a derby's first question, a club of it falling, a curse, a ground, a chant. */
export const TRADITION_ASKS = ["derby", "falling", "curse", "ground", "chant"] as const;
export type TraditionAsk = (typeof TRADITION_ASKS)[number];
/** The answers each question offers in order, its free default last. */
export const TRADITION_STORY_ANSWERS = {
  derby: ["weekend", "apart", "leave"],
  falling: ["help", "one-sided"],
  curse: ["invite", "sell-curse", "deny"],
  ground: ["around", "wait", "build"],
  chant: ["sell-chant", "keep-chant", "club"],
} as const satisfies Record<TraditionAsk, readonly string[]>;
export const TRADITION_ANSWERS = [
  "weekend",
  "apart",
  "leave",
  "help",
  "one-sided",
  "invite",
  "sell-curse",
  "deny",
  "around",
  "wait",
  "build",
  "sell-chant",
  "keep-chant",
  "club",
] as const;
export type TraditionAnswer = (typeof TRADITION_ANSWERS)[number];
/** What came of it. "last-day" is a chapter on the way; "faded" has nothing left to tell. */
export const TRADITION_OUTCOMES = [
  "quiet",
  "still",
  "monday",
  "spent",
  "last-day",
  "watched",
  "mug",
  "shrug",
  "stand",
  "queue",
  "song",
  "advert",
  "undersold",
  "faded",
] as const;
export type TraditionOutcome = (typeof TRADITION_OUTCOMES)[number];
/** What an answer makes of a tradition while it holds. */
export const TRADITION_MODES = [
  "weekend",
  "apart",
  "invited",
  "sold",
  "around",
  "advert",
  "kept",
  "song",
] as const;
export type TraditionMode = (typeof TRADITION_MODES)[number];
export const traditionTypeSchema = z.enum(TRADITION_TYPES);
export type TraditionType = z.infer<typeof traditionTypeSchema>;
const byTradition = <T extends z.ZodType>(value: T) =>
  z.strictObject({
    derby: value,
    rite: value,
    legacy: value,
    nationalName: value,
    venue: value,
    trophy: value,
    chant: value,
    curse: value,
    era: value,
    invincibles: value,
    signatureMove: value,
    matchdayFood: value,
    redemption: value,
  });

// ---- Hall of Fame (GDD v1.31) --------------------------------------------------------------

/**
 * The closed vocabulary of the sport's firsts the Almanac's history tells (GDD v1.35; the Hall's
 * Moments wing before), each read from the first landmark of its kind: the founding club's first
 * title, the sport's first star, its first Minor Pro and Professional leagues, the first record
 * crowd, first taking #1 and the win.
 */
export const HALL_FIRSTS = [
  "foundingTitle",
  "firstStar",
  "firstMinorPro",
  "firstProfessional",
  "firstRecordCrowd",
  "firstRankOne",
  "won",
] as const;
export const hallFirstSchema = z.enum(HALL_FIRSTS);
export type HallFirst = z.infer<typeof hallFirstSchema>;

// ---- Sport identity (GDD v1.18) ------------------------------------------------------------

const idList = z.array(id).min(1);
export const identityFileSchema = z.strictObject({
  birthplaces: idList,
  ethos: idList,
  /** The first of each list is the default. */
  terms: z.strictObject({ score: idList, match: idList, season: idList }),
  emblem: z.strictObject({
    shapes: idList,
    icons: idList,
    colors: z.record(id, z.string().regex(/^#[0-9a-f]{6}$/i)),
  }),
  playersPerSide: z.strictObject({
    small: z.int().min(1),
    medium: z.int().min(1),
    large: z.int().min(1),
  }),
  maxOddLines: z.int().min(0),
  /** A deadpan rulebook line where every listed axis has the listed option. */
  oddPairings: z.array(z.strictObject({ id, when: z.record(z.string(), z.string()) })),
  /**
   * Founding character in Culture (GDD v1.22): each birthplace's ease per tradition type, and
   * each ethos's multipliers on the three betrayals.
   */
  culture: z.strictObject({
    birthplaces: z.record(id, byTradition(z.number().positive())),
    ethos: z.record(
      id,
      z.strictObject({
        rules: z.number().positive(),
        seat: z.number().positive(),
        rename: z.number().positive(),
      }),
    ),
  }),
});
export type IdentityContent = z.infer<typeof identityFileSchema>;

// ---- Names ---------------------------------------------------------------------------------

export const namesFileSchema = z.strictObject({
  countries: z.record(z.string(), z.string().min(1)),
  sports: z.record(z.string(), z.string().min(1)),
  /** Each rival's world championship (GDD v1.17): generic names, never the real tournament's. */
  tournaments: z.record(z.string(), z.string().min(1)),
  /**
   * Each rival's voice in cards and countermoves (GDD v1.45 topic 5): "the soccer establishment",
   * "the fight promoters". Generic, never a real body.
   */
  voices: z.record(z.string(), z.string().min(1)),
  /** Generated default sport names (GDD v1.18): a first part and a second part joined. */
  sportNameParts: z.strictObject({
    first: z.array(z.string().min(1)).min(1),
    second: z.array(z.string().min(1)).min(1),
  }),
  /**
   * Flagship deal partners (GDD v1.28): invented names, never real brands or broadcasters. Ids are
   * stable (a shunned partner is remembered by id).
   */
  dealPartners: z.strictObject({
    broadcasters: z.array(z.strictObject({ id, name: z.string().min(1) })).min(1),
    sponsors: z.array(z.strictObject({ id, name: z.string().min(1), sector: id })).min(1),
  }),
  /** The default founding ground is the club's town and one of these words. */
  groundWords: z.array(z.string().min(1)).min(1),
  /** Culture (GDD v1.22): tradition name pools and the rivals' flavor traditions. */
  traditions: z.strictObject({
    rites: z.record(id, z.array(z.string().min(1)).min(1)),
    /** By language sphere; `default` for spheres without a pool. */
    nationalNames: z.record(id, z.array(z.string().min(1)).min(1)),
    /** Chants (GDD v1.31): invented terrace songs. */
    chants: z.array(z.string().min(1)).min(1),
    /** Signature moves (GDD v1.35): the move a star gives their name to. */
    moves: z.array(z.string().min(1)).min(1),
    /** Matchday food (GDD v1.35), by birthplace: flavor only. */
    foods: z.record(id, z.array(z.string().min(1)).min(1)),
    /** Rival traditions born in play (GDD v1.50): grounds of home champions, and songs. */
    rivalGrounds: z.array(z.string().min(1)).min(1),
    rivalSongs: z.array(z.string().min(1)).min(1),
    /** The traditions each rival begins with. */
    rivals: z.record(
      id,
      z.array(
        z.strictObject({
          id,
          type: traditionTypeSchema,
          countryId: z.string().min(1),
          name: z.string().min(1),
        }),
      ),
    ),
  }),
  /**
   * Invented flagship club nicknames (GDD v1.14). The place is real (places.yaml); the nickname is
   * not. Needs at least as many distinct entries as the largest flagship has clubs.
   */
  clubNicknames: z.array(z.string().min(1)).min(1),
  /**
   * Invented flagship player names (GDD v1.16), by pool. A country uses the pool of its primary
   * language sphere unless `countries` names a regional pool for it.
   */
  playerNames: z.strictObject({
    countries: z.record(z.string(), id),
    pools: z.record(
      id,
      z.strictObject({
        order: z.enum(["givenFirst", "familyFirst"]).default("givenFirst"),
        given: z.array(z.string().min(1)),
        family: z.array(z.string().min(1)),
        /** The founding family's daughters' given names (GDD v1.40). */
        women: z.array(z.string().min(1)).min(10),
        /** A daughter's family name: the first suffix rule that matches (GDD v1.40). */
        feminine: z.array(z.strictObject({ from: z.string(), to: z.string() })).default([]),
      }),
    ),
  }),
});

// ---- Places (GDD v1.14: clubs belong to real places) ---------------------------------------

export const placeSchema = z.strictObject({
  name: z.string().min(1),
  population: z.int().min(0),
});
export const placesFileSchema = z.strictObject({
  places: z.record(z.string(), z.array(placeSchema).min(1)),
});

// ---- Growth tree (GDD PP Growth Tree) ------------------------------------------------------

/** The growth tracks (GDD v1.35): Grassroots, Media, Institutions and Culture. */
export const growthCategorySchema = z.enum(["grassroots", "media", "institutions", "culture"]);
export type GrowthCategory = z.infer<typeof growthCategorySchema>;

/**
 * The closed node effect vocabulary the simulation can apply today (GDD PP Growth Tree). The GDD
 * also lists cash opportunity unlocks and backlash resistance; content using them is rejected until
 * the systems they act on exist.
 */
export const NODE_EFFECT_TYPES = [
  "spreadChannel",
  "casualConversion",
  "hardcoreConversion",
  "churnReduction",
  "formationThresholdReduction",
  "coldLaunchCostReduction",
  "ppIncome",
  "runningCostReduction",
  "countermoveResistance",
  // Culture (GDD v1.22): nurture traditions that exist, never create one.
  "traditionStrength",
  "traditionReach",
  "traditionProtection",
  "traditionHold",
  // Shaping the sport (GDD v1.35): global, no conditions.
  "climateFit",
  "sponsorValue",
  "mediaRevenue",
  "ratingParity",
  "flagshipClubs",
  "wageFactor",
  "starPlaces",
  "starMoves",
  "scoring",
  "starPull",
  "traditionBirth",
  "puristBacklash",
  // The ownership fork and the Youth Development Office (GDD v1.43), and Institutions'
  // efficiency (GDD v1.44): global, no conditions.
  "promotionInvestment",
  "relocationAsks",
  "relocationBetrayal",
  "youthCost",
  "venueCost",
] as const;
/**
 * The effects that shape the sport (GDD v1.35): global (no conditions), each a factor of
 * 1 + total on one system (src/sim/shape.ts), except puristBacklash, applied once at purchase.
 */
export const SHAPE_EFFECT_TYPES: readonly NodeEffectType[] = [
  "climateFit",
  "sponsorValue",
  "mediaRevenue",
  "ratingParity",
  "flagshipClubs",
  "wageFactor",
  "starPlaces",
  "starMoves",
  "scoring",
  "starPull",
  "traditionBirth",
  "puristBacklash",
  "promotionInvestment",
  "relocationAsks",
  "relocationBetrayal",
  "youthCost",
  "venueCost",
];
/** The Culture effects: global (no conditions), optionally limited to one tradition type. */
export const TRADITION_EFFECT_TYPES: readonly NodeEffectType[] = [
  "traditionStrength",
  "traditionReach",
  "traditionProtection",
  "traditionHold",
];
export type NodeEffectType = (typeof NODE_EFFECT_TYPES)[number];
const NOT_YET_BUILT = ["cashOpportunityUnlock", "backlashResistance"];

export const nodeEffectTypeSchema = z.enum(NODE_EFFECT_TYPES, {
  error: (issue) => {
    const input = String(issue.input);
    const later = NOT_YET_BUILT.includes(input)
      ? " (in the GDD vocabulary, but the simulation cannot apply it yet)"
      : "";
    return `unknown node effect "${input}"${later}; allowed: ${NODE_EFFECT_TYPES.join(", ")}`;
  },
});

export const spreadChannelSchema = z.enum(["proximity", "language", "media"]);
export type SpreadChannel = z.infer<typeof spreadChannelSchema>;

export const nodeEffectSchema = z.strictObject({
  type: nodeEffectTypeSchema,
  /** Only for spreadChannel. */
  channel: spreadChannelSchema.optional(),
  /** Only for the Culture effects and traditionBirth: limits the effect to one tradition type. */
  traditionType: traditionTypeSchema.optional(),
  amount: z
    .number()
    .min(-1)
    .max(1)
    .refine((value) => value !== 0, { message: "must not be zero" }),
  conditions: leverConditionsSchema.optional(),
});

export const growthNodeSchema = z.strictObject({
  id,
  category: growthCategorySchema,
  /** The node's level on its track, 1–12 (GDD v1.35); a fork's two sides share a level. */
  level: z.int().min(1),
  /**
   * The investment that opens the level (GDD v1.44): quarters of base Prestige income, counted
   * from the level before.
   */
  quarters: z.number().positive(),
  requires: z.array(id).default([]),
  /** At least one of these must be owned (the level after a fork needs either side). */
  requiresAny: z.array(id).default([]),
  effects: z.array(nodeEffectSchema).min(1),
});

export const growthTreeFileSchema = z.strictObject({
  /**
   * The last level each PP tier reaches, from tier 1 (GDD v1.54); tiers past the list reach the last
   * entry. A track at its tier's last level holds: investment raises only its efficiency.
   */
  levelTiers: z.array(z.int().min(1)).min(1),
  categories: z.partialRecord(growthCategorySchema, z.strictObject({ unlockTier: z.int().min(1) })),
  limits: z.strictObject({ minFactor: z.number().gt(0).max(1) }),
  /**
   * The investment dials a campaign starts with (GDD v1.44): whole percents for every track,
   * adding up to 100. A closed track's share goes to the open ones in proportion.
   */
  startDials: z.partialRecord(growthCategorySchema, z.int().min(0).max(100)),
  /**
   * Efficiency (GDD v1.44): every unit invested in a track (a quarter of base Prestige income)
   * adds its effects' amounts once more, read in whole steps of `step` units; once the track's
   * last level is open a unit counts `afterLastLevel` of one.
   */
  efficiency: z.strictObject({
    step: z.number().positive(),
    afterLastLevel: z.number().min(0).max(1),
    tracks: z.partialRecord(growthCategorySchema, z.array(nodeEffectSchema).min(1)),
  }),
  forks: z.array(z.strictObject({ id, nodes: z.array(id).min(2) })).default([]),
  /**
   * Thresholds rise with the level (GDD v1.44 item 13): at load a level's `quarters` is
   * multiplied by `base`, and by growth^(level − steepFrom) from level `steepFrom` on.
   */
  thresholds: z.strictObject({
    base: z.number().positive(),
    steepFrom: z.int().min(1),
    growth: z.number().min(1),
  }),
  nodes: z.array(growthNodeSchema).min(1),
});

/** The growth tree with its thresholds steepened by level (GDD v1.44 item 13). */
export function steepenThresholds<T extends z.infer<typeof growthTreeFileSchema>>(tree: T): T {
  const { base, steepFrom, growth } = tree.thresholds;
  return {
    ...tree,
    nodes: tree.nodes.map((node) => ({
      ...node,
      quarters: node.quarters * base * growth ** Math.max(0, node.level - steepFrom),
    })),
  };
}

// ---- Config --------------------------------------------------------------------------------

const rate = unitInterval;

export const curveSchema = z
  .strictObject({
    type: z.enum(["log", "linear"]),
    low: z.number(),
    high: z.number(),
  })
  .refine((curve) => curve.high > curve.low, { message: "high must be greater than low" })
  .refine((curve) => curve.type !== "log" || curve.low > 0, {
    message: "a log curve needs low > 0",
  });

const clampSchema = z
  .strictObject({ min: z.number().min(0), max: z.number().min(0) })
  .refine((c) => c.max >= c.min, { message: "max must be at least min" });

// ---- Leagues (GDD League tiers, League Health Ladder) ---------------------------------------

/** League professionalization tiers, lowest first. Fixed by design; numbers live in config. */
export const leagueTierSchema = z.enum(["amateur", "semi-pro", "minor-pro", "professional"]);
export const LEAGUE_TIERS = leagueTierSchema.options;
export type LeagueTierId = z.infer<typeof leagueTierSchema>;

/** Standing League Health Ladder rungs. "Collapsed" is not a standing rung: the league folds. */
/** How gripping the flagship's last season was, for its broadcast (GDD v1.23). */
export const seasonInterestSchema = z.enum(["gripping", "ordinary", "dynasty", "runaway"]);
export type SeasonInterest = z.infer<typeof seasonInterestSchema>;
const seasonInterestMap = <T extends z.ZodType>(value: T) =>
  z.strictObject({ gripping: value, ordinary: value, dynasty: value, runaway: value });

/** The homegrown gear brand's partner id (GDD v1.28): reserved, never in names.yaml. */
export const GEAR_BRAND_ID = "gear-brand";
/** A flagship deal slot's kind (GDD v1.28). */
export const dealSlotSchema = z.enum(["tv", "sponsor", "namingRights"]);
export type DealSlot = z.infer<typeof dealSlotSchema>;
/** What a deal can demand (GDD v1.28). Demands never block: doing the thing breaks the deal. */
export const dealDemandSchema = z.enum([
  "ruleChange",
  "tierFloor",
  "seatLock",
  "exclusivity",
  "balance",
  "star",
  "fans",
]);
/**
 * Clauses (GDD v1.29): what a partner wants of the product, judged at each season's end. Soft: a
 * miss is no breach; enough misses in a row and the partner walks.
 */
export const DEAL_CLAUSES = ["balance", "star", "fans"] as const;
export const dealClauseSchema = z.enum(DEAL_CLAUSES);
export type DealClause = (typeof DEAL_CLAUSES)[number];
export type DealDemand = z.infer<typeof dealDemandSchema>;

/** What a league director may ask for (GDD v1.41), most pressing last in this list's config. */
/** What starts a reversal (GDD v1.49), and the group each belongs to. */
export const REVERSAL_CAUSES = [
  "generational-star",
  "home-championship",
  "underdog-run",
  "hit-series",
  "street-version",
  "parents-sport",
  "ignored-small-countries",
  "schools-choose-another",
  "host-country",
  "short-format",
  "shared-season",
  "one-winner",
  "too-many-matches",
  "hot-summers",
  "no-space",
  "folk-game",
  "hard-to-follow",
  "paid-elsewhere",
  "sold-out",
  "one-of-yours",
] as const;
/** Why a rival sport booms or slumps by itself (GDD v1.57, src/sim/swings.ts). */
export const BOOM_CAUSES = [
  "golden-generation",
  "unforgettable-final",
  "short-version",
  "streaming-giant",
  "schools",
] as const;
export const SLUMP_CAUSES = [
  "legend-gone",
  "boom-bust",
  "match-fixing",
  "two-tours",
  "injuries",
] as const;
export type SwingCause = (typeof BOOM_CAUSES)[number] | (typeof SLUMP_CAUSES)[number];
/** Whose personal story it is (GDD v1.49, src/sim/story-turns.ts). */
export const LIFE_STORY_KINDS = ["director", "late-bloomer", "heir", "fan"] as const;
export type LifeStoryKind = (typeof LIFE_STORY_KINDS)[number];
/** The running stories about the flagship's stars (GDD v1.59, src/sim/star-stories.ts). */
export const STAR_STORY_KINDS = ["rivalry", "contract", "record", "decline"] as const;
export type StarStoryKind = (typeof STAR_STORY_KINDS)[number];
/** What the player can answer, and how each story can end. */
export const STAR_ANSWERS = [
  "sell",
  "poster",
  "stay-out",
  "let-boil",
  "calm",
  "pay",
  "half",
  "let-go",
  "more",
  "farewell",
  "retire",
  "keep",
  "teach",
  "stop",
] as const;
export type StarAnswer = (typeof STAR_ANSWERS)[number];
export const STAR_OUTCOMES = [
  "great",
  "ugly",
  "calm",
  "poster",
  "faded",
  "paid",
  "signed",
  "refused",
  "angry",
  "gone",
  "club",
  "stayed",
  "elsewhere",
  "made",
  "short",
  "farewell",
  "second",
  "back",
  "limp",
  "taught",
  "stopped",
] as const;
export type StarOutcome = (typeof STAR_OUTCOMES)[number];
/** What the founder can spend a turn on (GDD v1.54, src/sim/founder.ts). */
export const FOUNDER_MOVES = [
  "visit-club",
  "school",
  "newspaper",
  "founding-club",
  "workplace",
  "field",
  "letter",
  "rival-match",
] as const;
export type FounderMoveId = (typeof FOUNDER_MOVES)[number];
/** How the sport is doing where a regular speaks (GDD v1.49, src/sim/fan-voices.ts). */
export const FAN_MOODS = [
  "growing",
  "top",
  "challenged",
  "slipping",
  "neglected",
  "steady",
] as const;
export type FanMood = (typeof FAN_MOODS)[number];
/** What just happened, as a regular tells it (GDD v1.61, src/sim/fan-news.ts). */
export const FAN_TOPICS = [
  "club-champion",
  "star-came",
  "star-went",
  "star-retired",
  "club-came",
  "club-went",
  "league-new",
  "league-up",
  "league-gone",
  "rival-first",
  "rival-league-down",
  "elite-won",
  "elite-lost",
  "player-joined",
  "hosts",
  "world-champions",
  "prices-up",
  "season-lost",
  "champion",
  "rule-changed",
  "world-title",
  "number-one",
  "number-one-lost",
  "seat-moved",
] as const;
export type FanTopic = (typeof FAN_TOPICS)[number];
/** How a regular knew the one before (GDD v1.61). */
export const FAN_TIES = ["relative", "apprentice", "competitor"] as const;
export type FanTie = (typeof FAN_TIES)[number];
/** What someone in the founding family can care about (GDD v1.61, src/sim/family.ts). */
export const FAMILY_TOPICS = [
  "rules",
  "grounds",
  "home",
  "prices",
  "players",
  "championship",
] as const;
export type FamilyTopic = (typeof FAMILY_TOPICS)[number];
export type ReversalCause = (typeof REVERSAL_CAUSES)[number];
export const REVERSAL_GROUPS = ["rivalTriumph", "ownSuccess", "widerWorld"] as const;
export type ReversalGroup = (typeof REVERSAL_GROUPS)[number];
/** What a player can answer a reversal with (GDD v1.49): four that cost attention, and money. */
export const REVERSAL_ANSWERS = ["focus", "flagship", "rule", "players", "money"] as const;
export type ReversalAnswerKind = (typeof REVERSAL_ANSWERS)[number];

/** How a rival's world championship final went (GDD v1.52). */
export const FINAL_KINDS = ["thriller", "tight", "rout", "upset"] as const;
export type FinalKind = (typeof FINAL_KINDS)[number];
const finalRange = z
  .tuple([z.int().min(0), z.int().min(0)])
  .refine(([low, high]) => low <= high, "The low end must come first");
/** The loser's score, and how much more the champions scored. */
const finalScore = z.strictObject({
  loser: finalRange,
  margin: finalRange.refine(([low]) => low >= 1, "Champions must score more"),
});

export const DIRECTOR_ASKS = [
  "keep-our-star",
  "promotion-push",
  "hold-the-money",
  "host-something",
  "exhibition",
  "community-drive",
] as const;
export type DirectorAsk = (typeof DIRECTOR_ASKS)[number];
const askSchema = z.strictObject({ traits: z.array(id).min(1), priority: z.int() });
/** A partner's wish (GDD v1.41): one of the ordered rule traits, a step toward an end. */
const proposalWant = z.strictObject({
  axis: z.enum(["contact", "teamSize", "matchLength", "scoring", "complexity"]),
  toward: z.enum(["first", "last"]),
});
const quarterRange = z
  .strictObject({ min: z.int().min(1), max: z.int().min(1) })
  .refine((range) => range.max >= range.min, { message: "max must not be below min" });
const riskRange = z
  .strictObject({ low: z.number().min(0).max(1), high: z.number().min(0).max(1) })
  .refine((range) => range.high > range.low, { message: "high must be above low" });
const byLeagueTier = <T extends z.ZodType>(value: T) =>
  z.strictObject({ amateur: value, "semi-pro": value, "minor-pro": value, professional: value });
/** A rule a partner wants: one step of `axis` toward `toward`. Checked against the genome at load. */
const ruleWishSchema = z.strictObject({ axis: z.string().min(1), toward: z.string().min(1) });

const dealsSchema = z
  .strictObject({
    /** Share of today's media line the flagship keeps with no deals. */
    baselineShare: unitInterval,
    /** Sponsor slots by the flagship league's tier; the first is the main sponsor. */
    sponsorSlots: byLeagueTier(z.int().min(1)),
    /** Offers per open slot each offseason. At least 2, so one is always without a rule demand. */
    offersPerSlot: z.strictObject({ min: z.int().min(2), max: z.int().min(2) }),
    /** Deal lengths in seasons. */
    seasons: z.strictObject({ min: z.int().min(1), max: z.int().min(1) }),
    /**
     * An ordinary offer's value a quarter (× 4 for its annual value), before demands and the cap,
     * like today's media line: × the league tier's revenue multiplier and the PP tier's media
     * revenue multiplier, × uniform(1 ± spread):
     *   tv           = casual × tvPerCasual × media market factor
     *   sponsor      = (casual + hardcore) × sponsorPerFan × wealth factor × slot share
     *   namingRights = hardcore × namingPerHardcore × wealth factor
     */
    value: z.strictObject({
      tvPerCasual: z.number().min(0),
      sponsorPerFan: z.number().min(0),
      namingPerHardcore: z.number().min(0),
      /** Each sponsor slot's share of the full sponsor value, main sponsor first. */
      sponsorSlotShares: z.array(z.number().min(0)).min(1),
      spread: unitInterval,
    }),
    /** An offer is at most this × the league's annual running cost, by PP tier (1 first). */
    capByPpTier: z.array(z.number().min(0)).min(1),
    /** Each demand's chance on an offer and its premium on the value. One demand per offer. */
    demands: z.strictObject({
      tierFloor: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
      seatLock: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
      exclusivity: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
      ruleChange: z.strictObject({ premium: z.number().min(0) }),
      /** Clauses (GDD v1.29): balance on TV offers, star on sponsor offers, fans on any. */
      balance: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
      star: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
      fans: z.strictObject({ chance: unitInterval, premium: z.number().min(0) }),
    }),
    /**
     * Judging clauses at each season's end (GDD v1.29): met pays bonusShare of the annual value
     * and adds renewalEdgePerMet to the partner's renewal edge; walkAfterMisses misses in a row and
     * the partner walks.
     */
    clauses: z.strictObject({
      bonusShare: z.number().min(0),
      renewalEdgePerMet: z.number().min(0),
      walkAfterMisses: z.int().min(1),
      /** The fans clause is met while fans stay within this share below the mark. */
      fansTolerance: unitInterval,
    }),
    /** No tier floor below this league tier: an Amateur floor would be no demand. */
    tierFloorMinTier: leagueTierSchema,
    /**
     * Rule demands are rare and never required (GDD v1.28): at most one offer with one per
     * offseason, only with chancePerOffseason, none while a signed deal's rule demand is due. It is
     * due by the close of the deal's dueOffseasons-th offseason. Wishes by partner kind.
     */
    ruleDemand: z.strictObject({
      chancePerOffseason: unitInterval,
      dueOffseasons: z.int().min(1),
      wishes: z.strictObject({
        tv: z.array(ruleWishSchema).min(1),
        sponsor: z.array(ruleWishSchema).min(1),
      }),
    }),
    /** A breach: penaltySeasons × the annual value in cash; the partner shuns for shunSeasons. */
    breach: z.strictObject({ penaltySeasons: z.number().min(0), shunSeasons: z.int().min(0) }),
    /** A renewal from the current partner: today's value × (1 + edge). */
    renewalEdge: z.number().min(0),
    /** The homegrown gear brand: a demand-free main-sponsor offer at valueShare of an ordinary one. */
    gearBrand: z.strictObject({ valueShare: z.number().min(0), renewalEdge: z.number().min(0) }),
    /** No offer worth less than this a season, in dollars (GDD v1.32, v1.34). */
    minOfferDollars: z.number().min(0),
    /** The growth tree's TV fork shapes TV offers (node ids checked at load). */
    tvFork: z.record(
      z.string().min(1),
      z.strictObject({ value: z.number().min(0), exclusivityChance: z.number().min(0) }),
    ),
    /** TV exclusivity cuts the broadcast's lift by this share while it runs. */
    exclusivityLiftCut: unitInterval,
    /** A rival's sponsor lockout in the seat country: sponsor offers × value, offersCut fewer. */
    sponsorLockout: z.strictObject({ value: unitInterval, offersCut: z.int().min(0) }),
    /** A rival's broadcast deal at the seat cuts TV offers, never blocks them (GDD v1.34). */
    broadcastLockout: z.strictObject({ value: unitInterval, offersCut: z.int().min(0) }),
    /**
     * Naming rights on a famous ground betray it (GDD v1.28): hardcoreDemotionShare × the
     * tradition's weight × ethos of seat-country hardcore fans turn casual, the tradition wears by
     * traditionWear, and the fans it keeps are cut by shelterCut while the name stands.
     */
    namingRights: z.strictObject({
      hardcoreDemotionShare: unitInterval,
      traditionWear: unitInterval,
      shelterCut: unitInterval,
    }),
  })
  .refine((d) => d.offersPerSlot.max >= d.offersPerSlot.min, "offersPerSlot.max is below min")
  .refine((d) => d.seasons.max >= d.seasons.min, "seasons.max is below min");

export const healthLevelSchema = z.enum(["healthy", "struggling", "near-collapse"]);
export const HEALTH_LEVELS = healthLevelSchema.options;
/** Flagship ticket stances (GDD v1.40), cheapest first: a step up is a raise. */
export const ticketStanceSchema = z.enum(["cheap", "standard", "premium"]);
export const TICKET_STANCES = ticketStanceSchema.options;
export type TicketStance = z.infer<typeof ticketStanceSchema>;
export type HealthLevel = z.infer<typeof healthLevelSchema>;

/** A PP tier's breadth condition (GDD Global PP Tier Track). */
export const breadthConditionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("none") }),
  z.strictObject({ type: z.literal("anchorLeagueTier"), leagueTier: leagueTierSchema }),
  z.strictObject({ type: z.literal("anchorHardcoreShare"), share: z.number().gt(0).max(1) }),
  z.strictObject({
    type: z.literal("leaguesOnContinents"),
    leagueTier: leagueTierSchema,
    continents: z.int().min(1).max(6),
  }),
  z.strictObject({ type: z.literal("globalRank"), rank: z.int().min(1) }),
]);
export type BreadthCondition = z.infer<typeof breadthConditionSchema>;

export const ppTierSchema = z.strictObject({
  tier: z.int().min(1),
  fandomScoreRequired: z.number().min(0),
  breadth: breadthConditionSchema,
  turnLengthQuarters: z.int().min(1).max(2),
  focusSlots: z.int().min(1),
  backingSlots: z.int().min(0),
  mediaRevenueMultiplier: z.number().positive(),
});

const leagueTierConfigSchema = z.strictObject({
  runningCost: z.number().min(0),
  minRunningCost: z.number().min(0),
  revenueMultiplier: z.number().positive(),
  promotion: z
    .strictObject({
      hardcoreShare: unitInterval,
      minHardcore: z.int().min(0),
      /** Cash investors put in on promotion, in quarters of the new tier's running cost (v1.34). */
      investmentQuarters: z.number().min(0),
    })
    .nullable(),
});

// ---- Rivals (GDD Rival AI) -----------------------------------------------------------------

/** A rival's per-country escalation ladder, lowest first. "none" means not yet paying attention. */
export const escalationLevelSchema = z.enum(["none", "watching", "defending", "entrenched"]);
export const ESCALATION_LEVELS = escalationLevelSchema.options;
export type EscalationLevel = z.infer<typeof escalationLevelSchema>;

/** The closed countermove list (GDD Rival AI). */
export const countermoveSchema = z.enum([
  "reclaim",
  "mediaBlitz",
  "youthPrograms",
  "broadcastDeal",
  "sponsorLockout",
  "ruleCopying",
]);
export const COUNTERMOVES = countermoveSchema.options;
export type CountermoveKind = z.infer<typeof countermoveSchema>;

/** Countermoves with an effect that lasts for a period; rule copying is instant and permanent. */
export const timedCountermoveSchema = z.enum([
  "reclaim",
  "mediaBlitz",
  "youthPrograms",
  "broadcastDeal",
  "sponsorLockout",
]);
export type TimedCountermoveKind = z.infer<typeof timedCountermoveSchema>;

const escalatedLevelSchema = z.enum(["watching", "defending", "entrenched"]);

const timedMoveBase = {
  minLevel: escalatedLevelSchema,
  baseCost: z.number().min(0),
  durationQuarters: z.int().min(1),
};

const perLevel = <T extends z.ZodType>(value: T) =>
  z.strictObject({ none: value, watching: value, defending: value, entrenched: value });

const axisWeights = Object.fromEntries(AXIS_IDS.map((axis) => [axis, z.number().min(0)])) as {
  [A in AxisId]: z.ZodNumber;
};

export const configFileSchema = z.strictObject({
  calendar: z.strictObject({ startYear: z.int() }),
  start: z.strictObject({
    anchorHardcoreFans: z.int().min(0),
    anchorCasualFans: z.int().min(0),
    startingTier: z.int().min(1),
  }),
  fandomScore: z.strictObject({ casualWeight: unitInterval }),
  fandomLevels: fandomLevelsSchema,
  ppIncome: z.strictObject({
    scale: z.number().min(0),
    exponent: z.number().gt(0).max(1),
  }),
  /** PP prices in quarters of income (GDD v1.34): the income a price is measured in. */
  ppPrices: z.strictObject({ minIncomePerQuarter: z.number().positive() }),
  /** Money on screen (GDD v1.34): dollars = cash × dollarsPerCash. */
  money: z.strictObject({ dollarsPerCash: z.number().positive() }),
  ppTiers: z.array(ppTierSchema).min(1),
  attributeCurves: z.strictObject({
    wealth: curveSchema,
    urbanDensity: curveSchema,
    mediaMarket: curveSchema,
  }),
  levers: z.strictObject({
    affinity: clampSchema,
    accessibility: clampSchema,
    depth: clampSchema,
  }),
  similarity: z.strictObject({
    axisWeights: z.strictObject(axisWeights),
    casualFamiliarityBonus: z.number().min(0),
    hardcoreCrowdingPenalty: unitInterval,
    fullEffectHardcoreShare: z.number().gt(0).max(1),
  }),
  spread: z.strictObject({
    proximity: z.strictObject({ weight: z.number().min(0) }),
    language: z.strictObject({ weight: z.number().min(0), secondaryWeight: unitInterval }),
    media: z.strictObject({ weight: z.number().min(0), minMarketScore: unitInterval }),
  }),
  exposure: z.strictObject({
    localWeight: z.number().min(0),
    cap: z.number().positive(),
    retentionSaturation: z.number().positive(),
  }),
  focus: z.strictObject({
    inboundMultiplier: z.number().min(1),
    conversionMultiplier: z.number().min(1),
    outreachPeople: z.number().min(0),
    coldLaunchQuarters: z.number().min(0),
    exposedQuarters: z.number().min(0),
    costSaturationExposure: z.number().positive(),
  }),
  dynamics: z.strictObject({
    noise: z.number().min(0).lt(1),
    player: z.strictObject({
      casualConversionRate: z.number().min(0),
      casualChurnRate: rate,
      casualDecayRate: rate,
      hardcoreConversionRate: z.number().min(0),
    }),
  }),
  turnover: z.strictObject({
    annualRate: rate,
    floorShare: z.number().min(0).lt(1),
  }),
  poaching: z.strictObject({
    rate: rate,
    referenceShare: z.number().gt(0).max(1),
    maxStrength: z.number().min(0),
    floorShare: z.number().min(0).lt(1),
    defenseResistance: perLevel(unitInterval),
  }),
  rivalAI: z.strictObject({
    meaningfulHardcoreShare: z.number().gt(0).max(1),
    pressureSmoothing: z.number().gt(0).max(1),
    escalation: z.strictObject({
      thresholds: z.strictObject({
        watching: z.number().gt(0),
        defending: z.number().gt(0),
        entrenched: z.number().gt(0),
      }),
      minQuartersAtLevel: z.int().min(0),
      deescalationRatio: z.number().gt(0).max(1),
      deescalationQuarters: z.int().min(1),
    }),
    nearTop: z
      .strictObject({
        startRatio: z.number().min(0).lt(1),
        peakRatio: z.number().gt(0),
        maxIntensity: z.number().min(1),
        positionPressure: z.number().min(0),
      })
      .refine((near) => near.peakRatio > near.startRatio, {
        message: "peakRatio must be greater than startRatio",
      }),
    /** How much a market matters to rivals (GDD v1.21): it divides escalation thresholds there. */
    marketValue: z.strictObject({
      referencePopulation: z.number().positive(),
      exponent: z.number().min(0),
      min: z.number().positive(),
      max: z.number().positive(),
    }),
    budget: z.strictObject({
      incomePerFandomScore: z.number().min(0),
      capQuarters: z.number().positive(),
    }),
    movesPerQuarter: z.int().min(0),
    /** Rival against rival: the ground-taken ladder (GDD v1.47 topic 2.2). */
    contest: z.strictObject({
      /** Size of countermoves bought against another rival (1 = full size). */
      effect: z.number().min(0),
      thresholds: z.strictObject({
        watching: z.number().positive(),
        defending: z.number().positive(),
        entrenched: z.number().positive(),
      }),
    }),
    costPopulationExponent: z.number().min(0).max(1),
    /**
     * Each rival's countermove character (GDD v1.47 topic 2.5): its own preference order, a hand
     * call with the reason recorded beside it. Every rival listed, every countermove once.
     */
    preference: z.record(
      z.string(),
      z.strictObject({ order: z.array(countermoveSchema), reason: z.string().min(1) }),
    ),
    countermoves: z.strictObject({
      reclaim: z.strictObject({
        ...timedMoveBase,
        /** Share of the player's hardcore fans there (above the turnover floor) won back per quarter. */
        sharePerQuarter: unitInterval,
        /** Bought only at or past this point of the near-top ramp (0 at intensity 1, 1 at max). */
        minNearTopProgress: unitInterval,
      }),
      mediaBlitz: z.strictObject({ ...timedMoveBase, casualConversionBoost: z.number().min(0) }),
      youthPrograms: z.strictObject({
        ...timedMoveBase,
        hardcoreConversionBoost: z.number().min(0),
      }),
      broadcastDeal: z.strictObject(timedMoveBase),
      sponsorLockout: z.strictObject({ ...timedMoveBase, mediaRevenueCut: unitInterval }),
      ruleCopying: z.strictObject({
        minLevel: escalatedLevelSchema,
        cost: z.number().min(0),
        cooldownQuarters: z.int().min(0),
        /** Guardrails (GDD v1.47 topic 3.0): at most this many steps from the real rule. */
        maxSteps: z.int().min(1),
        /** At most this many rule traits differ from the rival's real genome at once. */
        maxTraitsChanged: z.int().min(1),
        /** Rule traits a rival never copies, by rival id. */
        locked: z.record(z.string(), z.array(z.string())),
      }),
    }),
    /** Each rival's quadrennial world championship (GDD v1.17), on its real cycle. */
    tournaments: z.array(
      z.strictObject({
        sportId: z.string().min(1),
        /**
         * What it means to the sport (GDD v1.45 topic 4): full where it is the pinnacle (the big
         * card, in a moment slot), half where a domestic league is (the minor card, no slot).
         */
        weight: z.enum(["full", "half"]),
        firstYear: z.int(),
        everyYears: z.int().min(1),
        /** The quarter of the year it starts, 1–4. */
        startQuarterOfYear: z.int().min(1).max(4),
        /** Quarters the surge lasts from the start. */
        quarters: z.int().min(1),
        casualConversionBoost: z.number().min(0),
        hardcoreConversionBoost: z.number().min(0),
      }),
    ),
  }),
  hints: z.strictObject({
    plusPlus: z.number(),
    plus: z.number(),
    minus: z.number(),
  }),
  genomeBalance: z.strictObject({
    minHelpShare: unitInterval,
    minHurtShare: unitInterval,
    neutralDelta: z.number().min(0),
  }),
  worldChecks: z.strictObject({
    /** A country's hardcore shares across every sport may not exceed this (data sanity). */
    maxSportCulture: z.number().gt(0).max(1),
  }),
  /** Rival fan data (GDD v1.45 topic 2): a sport is listed in a market only at this casual share. */
  rivalFans: z.strictObject({ minCasualShare: unitInterval }),
  /** Bounds on every trend rate in sports.yaml (GDD v1.47 topic 3, build plan 2.38 step 1). */
  trends: z
    .strictObject({
      minRate: z.number().gt(-1).max(0),
      maxRate: z.number().min(0).lt(1),
      /** Every trend halves every this many years (GDD v1.47 topic 3.3). */
      halfLifeYears: z.number().positive(),
    })
    .refine((bounds) => bounds.minRate < bounds.maxRate, {
      message: "minRate must be below maxRate",
    }),
  /** Measured direction (GDD v1.47 topic 5.3): the window in years and the steady band. */
  standings: z.strictObject({
    directionYears: z.int().positive(),
    steadyShare: z.number().min(0).lt(1),
  }),
  leagues: z.strictObject({
    tiers: z.strictObject({
      amateur: leagueTierConfigSchema,
      "semi-pro": leagueTierConfigSchema,
      "minor-pro": leagueTierConfigSchema,
      professional: leagueTierConfigSchema,
    }),
    formation: z.strictObject({
      minHardcore: z.int().min(1),
      hardcoreShare: unitInterval,
      startingCashQuarters: z.number().min(0),
      reformCooldownQuarters: z.int().min(0),
    }),
    costs: z.strictObject({
      wealthFloor: unitInterval,
      referencePopulation: z.number().positive(),
      populationExponent: z.number().min(0).max(1),
    }),
    revenue: z.strictObject({
      gatePerHardcore: z.number().min(0),
      mediaPerCasual: z.number().min(0),
      wealthFloor: unitInterval,
      mediaMarketFloor: unitInterval,
    }),
    health: z.strictObject({
      strugglingRunwayQuarters: z.number().positive(),
      nearCollapseRunwayQuarters: z.number().positive(),
      hardcoreFallingRate: z.number().min(0),
      watchShare: unitInterval,
      demotionShare: z.strictObject({
        struggling: unitInterval,
        "near-collapse": unitInterval,
        collapsed: unitInterval,
      }),
    }),
    stepDown: z.strictObject({ hardcoreDemotionShare: unitInterval }),
    /**
     * Market size ceilings (GDD v1.35): a country under `below` people can run a league no higher
     * than `maxTier`; the first band that fits applies, and a country above every band is
     * uncapped. The league holding the seat ignores its ceiling.
     */
    ceilings: z
      .array(z.strictObject({ below: z.int().positive(), maxTier: leagueTierSchema }))
      .refine(
        (bands) => bands.every((band, i) => i === 0 || band.below > (bands[i - 1]?.below ?? 0)),
        "ceilings must be in ascending population order",
      ),
    /** The players' share from fromTier up (GDD v1.39). */
    players: z.strictObject({ fromTier: leagueTierSchema, share: unitInterval }),
    /** Cash above the reserve is paid out to the clubs (GDD v1.39). */
    payout: z.strictObject({ reserveYears: z.number().positive() }),
    bailout: z.strictObject({
      cashQuarters: z.number().min(0),
      cooldownQuarters: z.int().min(0),
    }),
    /** Venues (GDD v1.30): levels 1–5; price, build time per level from 2. */
    venue: z.strictObject({
      capacityShare: z
        .array(unitInterval)
        .length(5)
        .refine((shares) => shares.every((v, i) => i === 0 || v > (shares[i - 1] ?? 0)), {
          message: "capacity must rise with the level",
        }),
      /** Each club's ground by level, and the share of a club's seated fans a game draws (v1.34). */
      groundSize: z
        .array(z.int().positive())
        .length(5)
        .refine((sizes) => sizes.every((v, i) => i === 0 || v > (sizes[i - 1] ?? 0)), {
          message: "grounds must grow with the level",
        }),
      attendShare: unitInterval,
      priceQuarters: z.array(z.number().min(0)).length(4),
      buildSeasons: z.array(z.int().min(1)).length(4),
      upkeepShare: z.number().min(0),
      conversionBoost: z.number().min(0),
      recordMargin: z.number().min(0),
      promotionLevel: z.strictObject({
        "semi-pro": z.int().min(1).max(5),
        "minor-pro": z.int().min(1).max(5),
        professional: z.int().min(1).max(5),
      }),
      modernize: z.strictObject({
        fromLevel: z.int().min(2).max(5),
        hardcoreDemotionShare: unitInterval,
        traditionWear: unitInterval,
      }),
    }),
  }),
  offseason: z.strictObject({ seasonEndQuarter: z.int().min(1).max(4) }),
  /**
   * A giant market is many audiences (GDD v1.21): genome fit (every option's lever deltas) in a
   * country is × min(1, (referencePopulation ÷ population) ^ fitExponent), never below minScale.
   */
  bigMarkets: z.strictObject({
    referencePopulation: z.number().positive(),
    fitExponent: z.number().min(0),
    minScale: unitInterval,
  }),
  /**
   * Wealth levels (GDD v1.21): income per person at or above each threshold moves a market up one
   * level. Each level weighs Prestige income and how hard rivals defend there.
   */
  wealthLevels: z
    .strictObject({
      thresholds: z.array(z.number().positive()),
      levels: z
        .array(
          z.strictObject({
            id,
            ppWeight: z.number().positive(),
            defenseWeight: z.number().positive(),
            /** A rival's media reach out of a market of this wealth (GDD v1.47 topic 1.4). */
            mediaWeight: z.number().positive(),
          }),
        )
        .min(1),
    })
    .refine((w) => w.levels.length === w.thresholds.length + 1, {
      message: "one more level than thresholds",
    })
    .refine((w) => w.thresholds.every((t, i) => i === 0 || t > (w.thresholds[i - 1] ?? 0)), {
      message: "thresholds must rise",
    }),
  /** Anchor resentment (GDD v1.40, tech plan 2.32): see content/config.yaml. */
  anchorResentment: z.strictObject({
    graceQuarters: z.int().min(0),
    neglectPerQuarter: unitInterval,
    seatAwayPerQuarter: unitInterval,
    focusDecayPerQuarter: unitInterval,
    homeDecayPerQuarter: unitInterval,
    amendmentStep: unitInterval,
    /** The casual-friendly option of each trait it watches. */
    casualRules: z.record(z.string(), z.string()),
    hardcoreDemotionPerQuarter: unitInterval,
    healthDrag: z.array(z.strictObject({ from: unitInterval, severity: z.int().min(1).max(2) })),
    collapseFrom: unitInterval,
    backlashFactor: z.strictObject({ min: z.number().min(1), max: z.number().min(1) }),
    seatLeaveShare: z.strictObject({ min: unitInterval, max: unitInterval }),
  }),
  /** Reversals (GDD v1.49, tech plan 2.40): see content/config.yaml. */
  reversals: z.strictObject({
    causes: z
      .array(
        z.strictObject({
          id: z.enum(REVERSAL_CAUSES),
          rival: z.boolean(),
          group: z.enum(REVERSAL_GROUPS),
          /** Against the other causes in its group that could start; 0: never drawn. */
          weight: z.number().min(0),
        }),
      )
      .min(1)
      .refine((causes) => new Set(causes.map((c) => c.id)).size === causes.length, {
        message: "cause ids must be unique",
      }),
    /** When one starts (src/sim/reversal-starts.ts). */
    start: z.strictObject({
      fromYear: z.int(),
      /** A campaign's first ones run shorter (GDD v1.57): how many, and at what share of the curve. */
      short: z.strictObject({ first: z.int().min(0), pace: z.number().positive().max(1) }),
      chancePerQuietYear: unitInterval,
      places: z
        .array(z.strictObject({ fromRatio: z.number().min(0), running: z.int().min(0) }))
        .min(1)
        .refine(
          (p) => p.every((step, i) => i === 0 || step.fromRatio > (p[i - 1]?.fromRatio ?? 0)),
          { message: "fromRatio must rise" },
        ),
      groups: z.record(z.enum(REVERSAL_GROUPS), z.number().positive()),
      minCountryShare: unitInterval,
      minRegionShare: unitInterval,
      minHomeOfRegion: unitInterval,
      stakePower: z.number().min(0),
      causeCooldownQuarters: z.int().min(0),
      countryCooldownQuarters: z.int().min(0),
    }),
    /** What must be true for each cause. */
    facts: z.strictObject({
      championshipQuarters: z.int().min(1),
      star: z.strictObject({ minRivalShare: unitInterval }),
      hitSeries: z.strictObject({ minRivalShare: unitInterval, minMediaMarket: unitInterval }),
      streetVersion: z.strictObject({ minFanShare: unitInterval, maxHardcoreOfFans: unitInterval }),
      parentsSport: z.strictObject({ minLeagueQuarters: z.int().min(0) }),
      ignoredSmall: z.strictObject({
        maxPopulation: z.number().positive(),
        /** In place of start.minRegionShare. */
        minRegionShare: unitInterval,
      }),
      schools: z.strictObject({ minRivalShare: unitInterval }),
      shortFormat: z.strictObject({ minRivalShare: unitInterval }),
      sharedSeason: z.strictObject({ minRivalShare: unitInterval }),
      oneWinner: z
        .strictObject({ titles: z.int().min(2), seasons: z.int().min(2) })
        .refine((r) => r.seasons >= r.titles, { message: "seasons must not be below titles" }),
      manyMatches: z.strictObject({ minMatches: z.int().min(1), minTier: leagueTierSchema }),
      hotSummers: z.strictObject({ climates: z.array(climateSchema).min(1) }),
      noSpace: z.strictObject({ minUrbanShare: unitInterval }),
      folkGame: z.strictObject({ minOtherShare: unitInterval }),
    }),
    championships: z.strictObject({
      field: z.int().min(2),
      oddsPower: z.number().positive(),
      hostBoost: z.number().positive(),
      underdogRank: z.int().min(1),
    }),
    curve: z.strictObject({
      buildQuarters: z.int().min(1),
      peakQuarters: z.int().min(0),
      fadeQuarters: z.int().min(1),
    }),
    rival: z.strictObject({
      casualConversionBoost: z.number().min(0),
      hardcoreConversionBoost: z.number().min(0),
    }),
    player: z.strictObject({
      casualConversionCut: unitInterval,
      casualChurnBoost: z.number().min(0),
      hardcoreConversionCut: unitInterval,
      turnoverBoost: z.number().min(0),
    }),
    spread: z
      .strictObject({
        fromQuarter: z.int().min(1),
        untilQuarter: z.int().min(1),
        chancePerQuarter: unitInterval,
        links: z.strictObject({ land: unitInterval, sea: unitInterval, language: unitInterval }),
        maxNeighbors: z.int().min(0),
        minRivalShare: unitInterval,
        /** A neighbor's strength at most, as a share of the starting country's. */
        strength: unitInterval,
      })
      .refine((s) => s.untilQuarter > s.fromQuarter, {
        message: "untilQuarter must be after fromQuarter",
      }),
    /** What answering costs and does (src/sim/reversal-answers.ts). */
    answers: z.strictObject({
      /** The share taken off a reversal's strength, given at the start or at the turning point. */
      saves: z.strictObject({ attention: unitInterval, money: unitInterval }),
      lateSaves: z.strictObject({ attention: unitInterval, money: unitInterval }),
      /** What stepping in late costs against the start: whole stars and seasons. */
      lateCost: z.int().min(1),
      /** Reversals attention of any kind can answer at once; money has no limit. */
      attentionAtOnce: z.int().min(1),
      focusQuarters: z.int().min(1),
      openingMonth: z.strictObject({ gateCut: unitInterval, hardcoreLoss: unitInterval }),
      /** Each cause's rule answer, in order: a trait one step toward its first or last option. */
      rules: z.partialRecord(z.enum(REVERSAL_CAUSES), z.array(proposalWant).min(1)),
    }),
    /** The range of fans at risk a card gives, as shares of the player's fans in the region. */
    risk: z.strictObject({ start: riskRange, turning: riskRange }),
    /** What a reversal leaves where it started. */
    marks: z.strictObject({
      /** Off rivals' pull on the player's hardcore fans there: answered at the start. */
      rivalryShelter: unitInterval,
      /** The strength that never fades: let run. */
      scarStrength: unitInterval,
    }),
  }),
  /** Rival sports' booms and slumps (GDD v1.57, src/sim/swings.ts): see content/config.yaml. */
  swings: z.strictObject({
    fromYear: z.int(),
    chancePerQuarter: unitInterval,
    running: z.int().min(0),
    restQuarters: z.int().min(0),
    boomShare: unitInterval,
    curve: z.strictObject({
      buildQuarters: z.int().min(1),
      peakQuarters: z.int().min(0),
      fadeQuarters: z.int().min(1),
    }),
    /** Conversion at the height, as multiples of normal: [smallest, largest]. */
    boom: z.tuple([z.number().gt(1), z.number().gt(1)]),
    slump: z.tuple([z.number().positive().lt(1), z.number().positive().lt(1)]),
    home: z.strictObject({
      /** The home region's swing, as a multiple of everywhere else's. */
      strength: z.number().min(1),
      /** Of the sport's world fans, for a continent to be its home region. */
      minShare: unitInterval,
    }),
    causeCooldownQuarters: z.int().min(0),
    boomCauses: z.record(z.enum(BOOM_CAUSES), z.number().min(0)),
    slumpCauses: z.record(z.enum(SLUMP_CAUSES), z.number().min(0)),
    facts: z.strictObject({
      star: z.strictObject({ maxAge: z.int().min(1) }),
      final: z.strictObject({ withinQuarters: z.int().min(1) }),
      legend: z.strictObject({ withinQuarters: z.int().min(1) }),
      bust: z.strictObject({ minCollapses: z.int().min(1), afterQuarters: z.int().min(0) }),
    }),
    /** A country counts as following the sport from this share of its people. */
    marketShare: unitInterval,
    /** Going after a slump: the rival's fans there at least, as a share of the people. */
    chance: z.strictObject({ minRivalShare: unitInterval }),
    /** The rival's harder defense there once it recovers. */
    grudge: z.strictObject({
      quarters: z.int().min(0),
      intensity: z.number().min(1),
      countermoves: z.number().min(1),
    }),
  }),
  /** Personal stories (GDD v1.49, src/sim/story-turns.ts): see content/config.yaml. */
  lifeStories: z.strictObject({
    fromYear: z.int(),
    /** How many may run at once. */
    running: z.int().min(0),
    gapQuarters: z.int().min(0),
    returnQuarters: quarterRange,
    endQuarters: quarterRange,
    minRivalShare: unitInterval,
    /** On a surge already running that someone who left joins. */
    worsen: z.number().min(1),
    /** How long a softening or strengthening lasts. */
    pushQuarters: z.int().min(1),
    director: z.strictObject({
      minQuarters: z.int().min(0),
      freshQuarters: z.int().min(1),
      /** The player's hardcore fans in the country they leave, at least. */
      minHardcore: z.int().min(0),
      /** Of a serving director's salary. */
      keptSalary: z.number().min(0),
      soften: unitInterval,
    }),
    lateBloomer: z.strictObject({
      minSeasons: z.int().min(1),
      maxAge: z.int().min(1),
      strengthen: z.number().min(1),
      fieldLevels: z.number().min(0),
      fieldQuarters: z.int().min(1),
    }),
    heir: z.strictObject({
      childAfterQuarters: z.int().min(0),
      windowQuarters: z.int().min(1),
      childAge: z.int().min(1),
      openingDayGate: unitInterval,
      casualConversion: z.number().min(1),
      quarters: z.int().min(1),
      childSpreadQuarters: z.int().min(0),
      distantAfter: z.int().min(1),
      againQuarters: z.int().min(1),
      againDays: z.int().min(1),
    }),
    fan: z.strictObject({
      knownQuarters: z.int().min(0),
      /** Up to this many quarters later, by the seed and the country. */
      spreadQuarters: z.number().int().nonnegative(),
      gapQuarters: z.int().min(0),
      price: z.number().min(0),
      casualConversion: z.number().min(1),
      quarters: z.int().min(1),
      strengthen: z.number().min(1),
    }),
  }),
  /** Opening day and the title race (GDD v1.54, src/sim/race.ts): see content/config.yaml. */
  race: z.strictObject({
    earlySeasons: z.int().min(0),
    runawayShare: unitInterval,
    troublePlaces: z.int().min(1),
    closeWins: z.number().min(0),
    cooldownSeasons: z.int().min(1),
    rows: z.int().min(2),
  }),
  /** The founder's move (GDD v1.54, src/sim/founder.ts): see content/config.yaml. */
  founder: z.strictObject({
    untilTier: z.int().min(2),
    offers: z.int().min(2),
    restQuarters: z.int().min(1),
    quietShare: unitInterval,
    returning: z.array(z.enum(FOUNDER_MOVES)),
    returnYears: z
      .strictObject({ min: z.number().positive(), max: z.number().positive() })
      .refine((range) => range.max >= range.min, { message: "max must not be below min" }),
  }),
  /** Fan stories (GDD v1.49, src/sim/fan-voices.ts): see content/config.yaml. */
  fanVoices: z.strictObject({
    minPopulation: z.int().min(0),
    age: z
      .strictObject({ min: z.int().min(18), max: z.int().min(18) })
      .refine((range) => range.max >= range.min, { message: "max must not be below min" }),
    leaveAge: z.int().min(19),
    changeShare: z.number().positive(),
    neglectQuarters: z.int().min(1),
    bubble: z.strictObject({
      gapQuarters: z.int().min(1),
      countryGapQuarters: z.int().min(1),
    }),
    linesPerMood: z.int().min(1),
    newsQuarters: z.int().min(1),
    hearsShare: unitInterval,
    memories: z.int().min(2),
    memoryQuarters: z.int().min(1),
    memoryEvery: z.int().min(2),
    farewellYears: z.int().min(0),
    jobs: z.array(id).min(1),
  }),
  /** Elite places (GDD v1.56, src/sim/elite.ts): see content/config.yaml. */
  elite: z.strictObject({
    populationCap: z.int().positive(),
    places: z.int().min(1),
    minShare: unitInterval,
    building: z.strictObject({
      venue: z.number().min(0),
      youth: z.number().min(0),
      stars: z.number().min(0),
      traditions: z.number().min(0),
    }),
    starsForFull: z.int().min(1),
    broadcast: z.number().min(1),
    mediaReach: z.number().min(1),
    talent: z.strictObject({
      held: z.number().min(1),
      without: unitInterval,
      extraPlaces: z.int().min(0),
    }),
    loss: z.strictObject({ hardcoreShare: unitInterval }),
  }),
  /** Rival leagues (GDD v1.50, src/sim/rival-leagues.ts): see content/config.yaml. */
  rivalLeagues: z.strictObject({
    margin: z.number().min(0).lt(1),
    riseQuarters: z.number().min(1),
    fallQuarters: z.number().min(1),
    reserveQuarters: z.number().positive(),
    collapseCost: z.number().positive().max(1),
    calmQuarters: z.int().min(1),
    climbQuarters: z.int().min(1),
  }),
  /** Rival stars (GDD v1.50 topic 3): see content/config.yaml. */
  rivalStars: z.strictObject({
    places: z.record(z.string(), z.int().min(0)),
    sizePower: z.number().min(0),
    peakLift: z.number(),
    breakthroughLift: z.number().min(0),
    form: unitInterval,
    /** World championship finals (GDD v1.52): how often each kind, and each sport's scores. */
    finals: z.strictObject({
      weights: z.strictObject({
        thriller: z.number().positive(),
        tight: z.number().positive(),
        rout: z.number().positive(),
      }),
      scores: z.record(
        z.string(),
        z.strictObject({ thriller: finalScore, tight: finalScore, rout: finalScore }),
      ),
    }),
    generationMaxAge: z.int().min(1),
    legend: z.strictObject({
      mvp: z.number().min(0),
      award: z.number().min(0),
      points: z.number().positive(),
    }),
  }),
  /** Rival traditions (GDD v1.50 topic 4): see content/config.yaml. */
  rivalTraditions: z.strictObject({
    minPopulation: z.number().min(0),
    perRival: z.int().min(1),
    lostShare: unitInterval,
    shelter: z.strictObject({ perTradition: unitInterval, max: unitInterval }),
  }),
  /** The book of the sport (GDD v1.63, src/sim/story-book.ts): see content/config.yaml. */
  storyBook: z
    .strictObject({
      perYear: z.int().min(1),
      spacingYears: z.int().min(1),
      repeatYears: z.int().min(1),
      chapterYears: z.int().min(1),
      longChapterYears: z.int().min(1),
      streak: z.int().min(2),
      bigger: z.number().min(1),
      weight: z.array(z.enum(BOOK_EVENTS)),
      small: z.array(z.enum(BOOK_EVENTS)),
      opens: z.array(z.enum(BOOK_EVENTS)),
      opensLong: z.array(z.enum(BOOK_EVENTS)),
    })
    .refine(
      ({ weight }) =>
        weight.length === BOOK_EVENTS.length && new Set(weight).size === BOOK_EVENTS.length,
      { message: "storyBook.weight lists every kind of event once" },
    ),
  /** Why #1 was lost, on the news page (build plan 2.54). */
  topFight: z.strictObject({
    quarters: z.int().min(1),
    causes: z.int().min(1),
    minShare: unitInterval,
    thinShare: unitInterval,
  }),
  /** The turn recap (GDD v1.51, src/sim/recap.ts): see content/config.yaml. */
  recap: z.strictObject({
    maxMarks: z.int().min(1),
    repeatQuarters: z.int().min(0),
    stories: z.strictObject({
      ground: z.array(id),
      leader: z.array(id),
      following: z.array(id).min(1),
      league: z.array(id),
    }),
  }),
  /** The federation fund (GDD v1.44, tech plan 2.35): see content/config.yaml. */
  federation: z.strictObject({
    seedQuarters: z.number().min(0),
    duesShare: unitInterval,
    championshipShare: z.number().min(0),
    minIncomeQuarters: z.number().positive(),
    /** Founding and carrying leagues abroad (GDD v1.53). */
    support: z.strictObject({
      foundingQuarters: z.number().min(0),
      carryQuarters: z.number().min(0),
      shareOfRest: unitInterval,
      waitingLoss: unitInterval,
      rungQuarters: z.int().min(1),
      warningYears: z.number().positive(),
    }),
    /** The world program, from a late tier: shares of income and what each does to aging. */
    program: z
      .strictObject({
        fromTier: z.int().min(1),
        levels: z.strictObject({
          bare: programLevel,
          standard: programLevel,
          generous: programLevel,
        }),
      })
      .refine(
        ({ levels: { bare, standard, generous } }) =>
          bare.incomeShare < standard.incomeShare &&
          standard.incomeShare < generous.incomeShare &&
          bare.turnover > standard.turnover &&
          standard.turnover > generous.turnover &&
          standard.turnover <= 1,
        "program levels must cost more and keep more fans in turn, with standard never losing any",
      ),
    savingsYears: z.number().positive(),
    championshipShareOfIncome: unitInterval,
  }),
  /** Rules evolution, first build (GDD v1.20). */
  rulesEvolution: z.strictObject({
    /** Jumps for traits whose options have no order; others count steps between options. */
    fixedJump: z.record(z.string(), z.int().min(1)),
    backlash: z.strictObject({
      sharePerJump: unitInterval,
      fullAgeYears: z.number().positive(),
      fitWeight: z.number().min(0),
      /** Per step the new rule sits from the sport's founding rule. */
      driftWeight: z.number().min(0),
      /** Multiplies the backlash of a move back toward the founding rule. */
      returnFactor: unitInterval,
      maxShare: unitInterval,
    }),
    /** Markets besides the anchor whose fit hints a review shows. */
    previewMarkets: z.int().min(0),
    /**
     * Partner proposals (GDD v1.41): at most one in everySeasons seasons; each deal slot's wants,
     * in order: a rule trait moved one step toward its first or last option.
     */
    proposals: z.strictObject({
      everySeasons: z.int().min(1),
      wants: z.strictObject({
        tv: z.array(proposalWant),
        sponsor: z.array(proposalWant),
        namingRights: z.array(proposalWant),
      }),
    }),
  }),
  /** Culture, first build (GDD v1.22). */
  culture: z.strictObject({
    startStrength: unitInterval,
    renewal: unitInterval,
    decayPerYear: unitInterval,
    /** How many of the four stories live at once, by the seat league's tier (GDD v1.60). */
    places: z.strictObject({
      amateur: z.int().min(0),
      "semi-pro": z.int().min(0),
      "minor-pro": z.int().min(0),
      professional: z.int().min(0),
    }),
    /** Hardcore fans at home who turn casual when one is lost, by the seasons it lived. */
    loss: z.strictObject({ base: unitInterval, perSeason: unitInterval, max: unitInterval }),
    /**
     * Rivalries (GDD v1.36). A pair's season counts a fact for each of: finishing first and second
     * (decisive when the title was won by `closeWins` wins or fewer), finishing side by side in
     * the top `closeTop` within `closeWins` wins, meeting in the playoffs (decisive when the
     * lower-rated club went through), and sharing a town while both finish in the top half.
     * `meetings` weighted facts within `seasons` seasons found a derby; every later fact renews it
     * by its weight, and an old rivalry decays up to `matureDecayCut` slower, reached at
     * `matureMeetings` meetings.
     */
    derby: z.strictObject({
      meetings: z.int().min(1),
      seasons: z.int().min(1),
      closeTop: z.int().min(2),
      closeWins: z.int().min(0),
      weights: z.strictObject({
        topTwo: z.number().min(0),
        decisive: z.number().min(0),
        sideBySide: z.number().min(0),
        playoff: z.number().min(0),
        upset: z.number().min(0),
        neighbours: z.number().min(0),
      }),
      matureMeetings: z.int().min(1),
      matureDecayCut: unitInterval,
      casual: z.number().min(0),
      income: z.number().min(0),
      goodShare: unitInterval,
      goodWeight: unitInterval,
      weakLoss: unitInterval,
    }),
    venue: z.strictObject({ fameFacts: z.int().min(1), foundingFacts: z.int().min(0) }),
    weightCap: z.number().positive(),
    turnoverCut: unitInterval,
    poachCut: unitInterval,
    /** Each keeper's own share of the protection (GDD v1.60). */
    shelter: z
      .strictObject({
        nationalName: unitInterval,
        venue: unitInterval,
        hall: unitInterval,
        hallFull: z.number().positive(),
      })
      .refine(
        (s) => s.nationalName + s.venue + s.hall <= 1.000001,
        "the shares add up to at most 1",
      ),
    backlashWeight: z.number().min(0),
    amendmentDamage: unitInterval,
    seatWeight: z.number().min(0),
    renameShare: unitInterval,
    reach: z.strictObject({
      minStrength: unitInterval,
      chancePerReach: z.number().min(0),
      followerShare: unitInterval,
      minHardcoreShare: unitInterval,
    }),
    birthPP: byTradition(z.number().min(0)),
    characterBand: unitInterval,
    /** Chants (GDD v1.31): the anthem's start bonus and the natural reach only chants have. */
    chant: z.strictObject({
      anthemBonus: unitInterval,
      reachChance: unitInterval,
      reachMinStrength: unitInterval,
      maxFollowers: z.int().min(1),
      historySeasons: z.int().min(0),
      hardcore: z.number().min(0),
    }),
    /**
     * Curses (GDD v1.35): a former champion without a title for droughtSeasons, or a club with
     * lostFinals second places since its last title. Hardcore turnover × (1 + turnoverPenalty ×
     * its strength) where it is held. A title lifts it: a headline paying birthPP.redemption plus
     * redemptionPerSeason a season it lasted (at most redemptionMaxPP), and a crowd (GDD v1.60).
     */
    curse: z.strictObject({
      droughtSeasons: z.int().min(1),
      lostFinals: z.int().min(1),
      turnoverPenalty: z.number().min(0),
      redemptionPerSeason: z.number().min(0),
      redemptionMaxPP: z.number().min(0),
      crowdPerSeason: unitInterval,
      crowdMax: unitInterval,
    }),
    /** Eras (GDD v1.35): straightTitles titles in a row. */
    era: z.strictObject({ straightTitles: z.int().min(2) }),
    /**
     * The Invincibles (GDD v1.35): a champion with at most maxLosses losses, or one that sets the
     * league's record for the fewest losses (as a share of matches) after historySeasons seasons.
     */
    invincibles: z.strictObject({ maxLosses: z.int().min(0), historySeasons: z.int().min(1) }),
    /** Signature moves (GDD v1.35): a star's starSeasons-th star season, or the scoring record. */
    signatureMove: z.strictObject({ starSeasons: z.int().min(1) }),
    /** What the four stories ask and do (GDD v1.60): see content/config.yaml. */
    stories: z.strictObject({
      derby: z.strictObject({
        weekend: unitInterval,
        lift: z.number().min(1),
        apart: unitInterval,
        later: z.int().min(1),
        weakSeasons: z.int().min(1),
        steps: z.number().min(0),
        helpSeasons: z.int().min(1),
        crowd: unitInterval,
        cooldown: z.int().min(1),
      }),
      curse: z.strictObject({
        near: z.int().min(2),
        watched: z.number().min(1),
        stayAway: unitInterval,
        sold: z.number().min(1),
        soldCost: z.number().min(1),
        soldReward: z.number().min(1),
        invitedReward: z.number().min(1),
        mug: z.int().min(1),
        shrug: z.int().min(1),
        cooldown: z.int().min(1),
      }),
      ground: z.strictObject({ around: z.number().min(0) }),
      chant: z.strictObject({
        sell: z.number().min(0),
        heard: z.number().min(1),
        seasons: z.int().min(1),
        kept: z.int().min(1),
        songSeasons: z.int().min(1),
        countries: z.int().min(1),
        song: z.number().min(1),
      }),
    }),
  }),
  /** Awards (GDD v1.33): Player of the Season points from a season's record. */
  awards: z.strictObject({
    score: z.number().min(0),
    champion: z.number().min(0),
    runnerUp: z.number().min(0),
    playoffScore: z.number().min(0),
    finalScore: z.number().min(0),
  }),
  /** The Hall of Fame (GDD v1.31; players only and a ballot since v1.35). */
  hallOfFame: z.strictObject({
    points: z.strictObject({
      starSeason: z.number().min(0),
      playerOfSeason: z.number().min(0),
      title: z.number().min(0),
      topScorer: z.number().min(0),
      record: z.number().min(0),
      /** One point per this many career score units (scores ÷ the season rule's scoreUnit). */
      careerUnits: z.number().positive(),
      /** For a career in the all-time top topRank by score units. */
      topTen: z.number().min(0),
      /** For each World Championship won with their country (GDD v1.37). */
      worldTitle: z.number().min(0),
    }),
    topRank: z.int().min(1),
    bar: z.number().positive(),
    waitSeasons: z.int().min(0),
    playersPerClass: z.int().min(1),
    /** On the ballot at ballotShare × bar; off it for good after ballotClasses classes. */
    ballotShare: unitInterval,
    ballotClasses: z.int().min(1),
    shrineWeight: z.number().min(0),
    /** PP per inductee by the flagship league's tier when the class card arrives. */
    pp: byLeagueTier(z.number().min(0)),
    /** The firsts the Almanac's history tells, in order (GDD v1.35). */
    firsts: z.array(hallFirstSchema),
    leaders: z.int().min(1),
    awardLeaders: z.int().min(1),
    /**
     * The Builders wing (GDD v1.40): league directors on points from their finished terms. A term
     * counts once it lasted minQuarters, ended neither replaced nor resigned, and left the league
     * standing and not Near-Collapse; its director is eligible waitYears after it ended. Points:
     * each promotion, reaching Professional, and each doubling of the hardcore fans over the term (at
     * most maxDoublings). The best at or above the bar go in, perClass a class, plaque only.
     */
    builders: z.strictObject({
      points: z.strictObject({
        promotion: z.number().min(0),
        reachedProfessional: z.number().min(0),
        hardcoreDoubling: z.number().min(0),
      }),
      maxDoublings: z.number().positive(),
      minQuarters: z.int().min(1),
      waitYears: z.int().min(0),
      bar: z.number().positive(),
      perClass: z.int().min(1),
    }),
  }),
  /**
   * Standouts (GDD v1.37): named players in leagues other than the flagship. places is how many a
   * league has by tier; peakLean is added to a new standout's peak skill by the league's tier.
   */
  standouts: z.strictObject({
    places: byLeagueTier(z.int().min(0)),
    peakLean: byLeagueTier(z.number()),
    /**
     * Talent pull: while the offseason is open, each flagship club whose leading player just
     * retired may take the best standout abroad instead of its young replacement, with chance
     * `chance`, at most perOffseason by the seat league's tier. The signing card is offered at
     * most once in cardEverySeasons.
     */
    talentPull: z.strictObject({
      perOffseason: byLeagueTier(z.int().min(0)),
      chance: unitInterval,
      cardEverySeasons: z.int().min(1),
    }),
    /**
     * A flagship leading player born abroad is followed at home: the broadcast's link into their
     * country gains `link` (× starFactor for a star), up to the strongest link.
     */
    follow: z.strictObject({ link: unitInterval, starFactor: z.number().min(1) }),
    /**
     * Player of the Year: the flagship's Player of the Season against every standout, each on
     * skill × their league tier's weight × a season's form (1 ± form).
     */
    playerOfYear: z.strictObject({
      tierWeight: byLeagueTier(z.number().min(0)),
      /** Multiplies the flagship candidate's rating: the top flight is watched most. */
      flagshipWeight: z.number().positive(),
      form: unitInterval,
    }),
  }),
  /**
   * League directors (GDD v1.40): one in each focus country's league other than the seat's. A
   * quarter's salary is salaryShare × the league's running cost; replacing one costs
   * severanceQuarters of salary and offers `candidates` to pick from. A trait multiplies its own
   * league's running cost and income and the conversion rates in its country.
   */
  directors: z.strictObject({
    salaryShare: byLeagueTier(unitInterval),
    severanceQuarters: z.number().nonnegative(),
    candidates: z.int().min(1),
    traits: z
      .record(
        id,
        z.strictObject({
          runningCost: z.number().positive(),
          income: z.number().positive(),
          casualConversion: z.number().positive(),
          hardcoreConversion: z.number().positive(),
          scandals: z.boolean(),
        }),
      )
      .refine((traits) => Object.keys(traits).length > 0, "needs at least one trait"),
    scandal: z.strictObject({ chancePerYear: unitInterval, hardcoreLoss: unitInterval }),
    /** Declines in a row before a director resigns (GDD v1.41). */
    patience: z.int().min(1),
    resignation: z.strictObject({ healthSteps: z.int().min(0) }),
    /** The asks (GDD v1.41): which traits make each, its priority, and its own numbers. */
    asks: z.strictObject({
      "keep-our-star": askSchema,
      "promotion-push": askSchema.extend({
        nearShare: unitInterval,
        investmentShare: unitInterval,
      }),
      "hold-the-money": askSchema.extend({ quarters: z.int().min(1) }),
      "host-something": askSchema,
      exhibition: askSchema.extend({ quarters: z.int().min(1), link: unitInterval }),
      "community-drive": askSchema,
    }),
  }),
  /**
   * Youth programs (GDD v1.40, v1.42): levels 0 to maxLevel by league tier, priced in quarters of
   * the league's running cost, upkeep a share of it per level, a conversion boost per level, a
   * level lost when cash is below lossYears of upkeep, and the skill lift per level (step 2).
   */
  youth: z
    .strictObject({
      maxLevel: byLeagueTier(z.int().min(0).max(5)),
      priceQuarters: z.array(z.number().min(0)).length(5),
      buildSeasons: z.int().min(1),
      upkeepShare: z.number().min(0),
      conversionBoost: z.number().min(0),
      lossYears: z.number().min(0),
      /** The youth card warns while cash is below this many years of upkeep (GDD v1.52). */
      warnYears: z.number().min(0),
      skillLift: z.number().min(0),
    })
    .refine((y) => y.maxLevel.amateur <= y.maxLevel["semi-pro"], "caps must rise with the tier")
    .refine((y) => y.maxLevel["semi-pro"] <= y.maxLevel["minor-pro"], "caps must rise")
    .refine((y) => y.maxLevel["minor-pro"] <= y.maxLevel.professional, "caps must rise"),
  /**
   * National teams (GDD v1.37): a country with a league at minTier or above fields one. Strength
   * is tierBase for its league, plus hardcore.weight × the player's hardcore share of the
   * population (full at hardcore.fullShare), plus skillWeight × the skill of each of its best
   * `players` named nationals, wherever they play.
   */
  nationalTeams: z.strictObject({
    minTier: leagueTierSchema,
    oddsPower: z.number().positive(),
    players: z.int().min(1),
    skillWeight: z.number().min(0),
  }),
  /**
   * The World Championship (GDD v1.37): founded in an offseason once foundingTeams countries can
   * field a team, for foundingQuarters of PP income; played after the season then starting and
   * every everySeasons after. In the offseason before each, bids.min–bids.max countries with a
   * league bid, drawn by bidWealthBase ^ wealth level.
   */
  worldChampionship: z.strictObject({
    foundingTeams: z.int().min(2),
    foundingQuarters: z.number().min(0),
    everySeasons: z.int().min(1),
    bids: z
      .strictObject({ min: z.int().min(1), max: z.int().min(1) })
      .refine((bids) => bids.max >= bids.min, "bids.max must be at least bids.min"),
    bidWealthBase: z.number().positive(),
    /**
     * The tournament: the strongest fieldSizes[i] teams that fit (the host always enters),
     * seeded by strength: a knockout, or for groups.sizes, groups of four first (GDD v1.58), which
     * cost groups.bill times as much and send the flagship's players back tired: at groups.tiredForm
     * of their star strength and scoring for a season. usualSize is planned for where the player has
     * not chosen. A strength gap of upsetScale is 10:1 odds; the host plays hostBonus stronger.
     */
    fieldSizes: z.array(z.int().min(2)).min(1),
    usualSize: z.int().min(2),
    groups: z.strictObject({
      sizes: z.array(z.int().min(8)).min(1),
      bill: z.number().min(1),
      tiredForm: unitInterval,
    }),
    /**
     * Scores (GDD v1.58): a strength gap counts as scoreEdge times a flagship rating gap. Prime
     * time: a close match (at most close.margin apart, the loser on close.loser or more) or an upset (won by a team seeded
     * upsetSeedShare of the field below) turns gain of both countries' casual fans up, a one-sided
     * one (a margin of oneSided) loses loss of them. The final: each score is one of the team's
     * named players' leaderShare of the time; minutes is a game's length.
     */
    scoreEdge: z.number().min(0),
    primeTime: z.strictObject({
      upsetSeedShare: unitInterval,
      close: byScoring(z.strictObject({ margin: z.int().min(1), loser: z.int().min(0) })),
      oneSided: byScoring(z.int().min(2)),
      gain: unitInterval,
      loss: unitInterval,
    }),
    final: z.strictObject({ leaderShare: unitInterval, minutes: z.int().min(3) }),
    /**
     * Its deals (GDD v1.58): what each broadcaster and sponsor pays, a share of the tournament's
     * full price; how far a broadcaster carries casual gains; how many times as many fans a one-sided match of the network's picking loses; the prime-time matches a sponsor waits for
     * (with its country, or close or an upset); and asking for more: the raise and its chance.
     */
    deals: z.strictObject({
      shares: z.strictObject({
        pay: unitInterval,
        network: unitInterval,
        regional: unitInterval,
        public: unitInterval,
        safe: unitInterval,
        screen: unitInterval,
        drama: unitInterval,
      }),
      reach: z.strictObject({
        pay: z.number().min(0),
        region: z.number().min(0),
        elsewhere: z.number().min(0),
      }),
      networkLoss: z.number().min(1),
      deliver: z.strictObject({ screen: z.int().min(1), drama: z.int().min(1) }),
      ask: z.strictObject({ raise: z.number().min(0), chance: unitInterval }),
    }),
    billQuarters: z.number().min(0),
    offers: z
      .strictObject({
        incomeQuarters: z.number().positive(),
        minRoll: unitInterval,
        minShare: unitInterval,
        maxShare: unitInterval,
      })
      .refine((o) => o.minShare <= o.maxShare, "offers.minShare must be at most offers.maxShare"),
    callOffCasualLoss: unitInterval,
    upsetScale: z.number().positive(),
    hostBonus: z.number().min(0),
    /**
     * Effects, for liftQuarters: every team's country converts casual fans × (1 + casualPerRound
     * × matches played), the champion's + championBonus, an underdog's (seeded below seedShare of
     * the field, in the last four) + underdog.bonus; the host's hardcore conversion × hostHardcore
     * and its league gains hostCashQuarters of its running cost. A top-topSeeds seed out in the
     * first round, or in the groups, loses flopCasualLoss of the player's casual fans at home.
     */
    liftQuarters: z.int().min(1),
    casualPerRound: z.number().min(0),
    championBonus: z.number().min(0),
    hostHardcore: z.number().min(1),
    hostCashQuarters: z.number().min(0),
    underdog: z.strictObject({ seedShare: unitInterval, bonus: z.number().min(0) }),
    topSeeds: z.int().min(0),
    flopCasualLoss: unitInterval,
  }),
  /**
   * Legacy goals (GDD v1.38): professionalLeagues leagues at Professional; centuryYears recorded years as the
   * world's #1; and leading heartlands.sportId in the heartlands.countries markets where it
   * started with the most hardcore fans.
   */
  legacyGoals: z.strictObject({
    professionalLeagues: z.int().min(1),
    eliteContinents: z.int().min(1),
    centuryYears: z.int().min(1),
    heartlands: z.strictObject({ sportId: z.string().min(1), countries: z.int().min(1) }),
  }),
  /** Sport identity (GDD v1.18): limits on the names the player types, after trimming. */
  /** The founding family (GDD v1.40): flavor only. The torch passes every generationYears. */
  family: z.strictObject({
    generationYears: z.int().min(1),
    /** How many of FAMILY_TOPICS the relative who speaks cares about. */
    cares: z.int().min(1).max(FAMILY_TOPICS.length),
  }),
  identity: z.strictObject({
    nameMinLength: z.int().min(1),
    sportNameMaxLength: z.int().min(1),
    clubNameMaxLength: z.int().min(1),
    groundNameMaxLength: z.int().min(1),
    trophyNameMaxLength: z.int().min(1),
    /** The founder's given name and the family name (GDD v1.40). */
    personNameMaxLength: z.int().min(1),
  }),
  flagship: z.strictObject({
    clubs: z.strictObject({
      amateur: z.int().min(2),
      "semi-pro": z.int().min(2),
      "minor-pro": z.int().min(2),
      professional: z.int().min(2),
    }),
    /** American format: the playoff field for the most clubs at or above each size. */
    playoffs: z.array(z.strictObject({ minClubs: z.int().min(2), clubs: z.int().min(2) })).min(1),
    points: z.strictObject({ win: z.int().min(0), draw: z.int().min(0) }),
    /** By the genome's scoring frequency (GDD v1.16): chances per side and the scoring rate. */
    match: z.strictObject({
      chances: byScoring(z.int().min(1)),
      baseRate: byScoring(unitInterval),
      ratingEffect: byScoring(z.number().min(0)),
      /** Score-counted numbers read scores in units of this many a side a game (v1.34). */
      referenceScores: z.number().positive(),
      homeAdvantage: z.number().min(0),
      minRate: unitInterval,
      maxRate: unitInterval,
      maxDeciders: z.int().min(1),
    }),
    rating: z.strictObject({
      start: z.number(),
      startSpread: z.number().min(0),
      min: z.number(),
      max: z.number(),
      drift: z.number().min(0),
      reversion: unitInterval,
      financePull: unitInterval,
      healthTarget: z.strictObject({
        healthy: z.number(),
        struggling: z.number(),
        "near-collapse": z.number(),
      }),
      expansionPenalty: z.number().min(0),
    }),
    /** A new club's place is drawn with weight population ^ placeWeightExponent. */
    placeWeightExponent: z.number().min(0),
    /** The players' agreement and the union (GDD v1.39). */
    agreement: z
      .strictObject({
        default: z.strictObject({
          share: z.int().min(0).max(100),
          term: z.int().positive(),
          cap: z.boolean(),
          minWage: z.enum(["low", "standard", "high"]),
        }),
        shares: z.tuple([z.int().min(0).max(100), z.int().min(0).max(100)]),
        terms: z.array(z.int().positive()).min(1),
        minWages: z.strictObject({ low: z.number(), standard: z.number(), high: z.number() }),
        union: z.strictObject({
          baseAsk: z.number(),
          profitWeight: z.number().min(0),
          profitReference: z.number(),
          termValue: z.array(z.number().min(0)),
          capValue: z.number().min(0),
          capValuePerStar: z.number().min(0),
          minWageWeight: z.number().min(0),
          edge: z.number().positive(),
        }),
        cap: z.strictObject({
          parity: z.number().min(0),
          drift: z.number().min(0).max(1),
          starWageLimit: z.number().min(1),
        }),
        talentPull: z.strictObject({
          low: z.number().min(0),
          standard: z.literal(1),
          high: z.number().min(0),
        }),
        stoppage: z.strictObject({ hardcoreDemotionShare: z.number().min(0).max(1) }),
      })
      .refine((a) => a.shares[0] <= a.shares[1], "shares must be [lowest, highest]")
      .refine(
        (a) => a.default.share >= a.shares[0] && a.default.share <= a.shares[1],
        "the default share must be in range",
      )
      .refine((a) => a.terms.includes(a.default.term), "the default term must be one of terms")
      .refine(
        (a) => a.terms.every((t, i) => i === 0 || t > (a.terms[i - 1] ?? 0)),
        "terms must be shortest first",
      )
      .refine(
        (a) => a.union.termValue.length === a.terms.length,
        "union.termValue needs one value per term",
      ),
    /** Payroll (GDD v1.30): star wages as shares of the league's running cost. */
    payroll: z.strictObject({
      baselineShare: unitInterval,
      wageShare: z.number().min(0),
      incomeShare: unitInterval,
      perSeason: z.number().min(0),
      perInfluence: z.number().min(0),
    }),
    /** Backing stars (GDD v1.16). */
    backing: z.strictObject({
      /** PP price of backing a star, in quarters of income (GDD v1.34). */
      priceQuarters: z.number().min(0),
      influenceSeasons: z.int().min(1),
      casualConversion: z.number().min(0),
      mediaReach: z.number().min(0),
      /** Casual conversion where the star was born, and the seat league's income (GDD v1.59). */
      home: z.number().min(0),
      income: z.number().min(0),
    }),
    /** Stars' contracts (GDD v1.59): see content/config.yaml. */
    contracts: z.strictObject({
      seasons: z.int().min(2),
      renewChance: unitInterval,
      abroadChance: unitInterval,
      halfAccept: unitInterval,
      angryForm: unitInterval,
      worldTitleRaise: z.number().min(1),
      elsewhereSeasons: z.int().min(1),
    }),
    /** Running stories about stars (GDD v1.59, src/sim/star-stories.ts). */
    starStories: z.strictObject({
      running: z.int().min(0),
      rivalry: z.strictObject({
        span: z.int().min(1),
        seasons: z.int().min(1),
        later: z.int().min(1),
        minForm: z.number().min(0),
        sold: z.number().min(1),
        poster: z.number().min(1),
        boiling: z.number().min(1),
        closeShare: unitInterval,
        crowd: unitInterval,
        ugly: unitInterval,
      }),
      record: z.strictObject({ reach: z.number().positive() }),
      decline: z.strictObject({
        share: unitInterval,
        span: z.int().min(1),
        teachForm: unitInterval,
        loss: unitInterval,
      }),
    }),
    /** Stars (GDD v1.16). */
    stars: z.strictObject({
      clubShare: z.strictObject({ low: unitInterval, medium: unitInterval, high: unitInterval }),
      /** What a star's last season does to a backing's pull (GDD v1.59). */
      form: z.strictObject({
        scale: z.number().positive(),
        min: z.number().min(0),
        max: z.number().positive(),
      }),
      /** Share of the fans a backed star won that goes with them. */
      leaveShare: unitInterval,
      places: z.strictObject({
        amateur: z.int().min(0),
        "semi-pro": z.int().min(0),
        "minor-pro": z.int().min(0),
        professional: z.int().min(0),
      }),
      strengthPerSkill: z.number().min(0),
      breakoutPP: z.strictObject({
        amateur: z.number().min(0),
        "semi-pro": z.number().min(0),
        "minor-pro": z.number().min(0),
        professional: z.number().min(0),
      }),
      mentorMaxAge: z.int().min(0),
      mentorCreditLift: unitInterval,
      mentorShare: unitInterval,
      afterglowSeasons: z.int().min(1),
      dropDemotionShare: unitInterval,
      recordMinSeasons: z.int().min(1),
    }),
    /** Leading players (GDD v1.16). */
    players: z.strictObject({
      foundingAge: z.strictObject({ min: z.int().min(0), max: z.int().min(0) }),
      skill: z.strictObject({ min: z.number(), max: z.number() }),
      peakSkill: z.strictObject({ mean: z.number(), spread: z.number().min(0) }),
      career: z.strictObject({
        peakAge: z.int().min(0),
        declineAge: z.int().min(0),
        risePerYear: unitInterval,
        declinePerYear: unitInterval,
        wobble: z.number().min(0),
      }),
      finalSeason: z.strictObject({
        fromAge: z.int().min(0),
        base: unitInterval,
        perYear: z.number().min(0),
        perLostShare: z.number().min(0),
        lastAge: z.int().min(0),
      }),
      replacement: z.strictObject({
        age: z.strictObject({ min: z.int().min(0), max: z.int().min(0) }),
        ratingLean: z.number().min(0),
      }),
      nameRetries: z.int().min(0),
      minNamePool: z.int().min(1),
      credit: z.strictObject({
        base: unitInterval,
        perSkill: z.number().min(0),
        pivot: z.number(),
        min: unitInterval,
        max: unitInterval,
      }),
    }),
    seatEligibleTiers: z.array(leagueTierSchema).min(1),
    /** The birthplace outlived (GDD v1.40): leagues the seat-orphaned card offers, at most 3. */
    seatOrphan: z.strictObject({ choices: z.int().min(1).max(3) }),
    seatMove: z.strictObject({
      hardcoreDemotionShare: unitInterval,
    }),
    /**
     * Flagship ticket pricing (GDD v1.40): each stance multiplies gate per seated fan and casual
     * → hardcore conversion at the seat. Each step up turns raiseDemotion × (1 + the tradition
     * weight there) of the seat's hardcore fans casual, once, when the offseason closes.
     */
    tickets: z.strictObject({
      stances: z.strictObject({
        cheap: z.strictObject({ gate: z.number().positive(), conversion: z.number().positive() }),
        standard: z.strictObject({
          gate: z.number().positive(),
          conversion: z.number().positive(),
        }),
        premium: z.strictObject({
          gate: z.number().positive(),
          conversion: z.number().positive(),
        }),
      }),
      raiseDemotion: unitInterval,
    }),
    /** Club relocation (GDD v1.41): a failing seat club's owners ask to move to a bigger town. */
    relocation: z.strictObject({
      badSeasons: z.int().min(1),
      ratingLift: z.number().min(0),
      hardcoreLoss: unitInterval,
      ownersLoss: z.number().min(0),
      betrayal: z.strictObject({
        hardcoreDemotionShare: unitInterval,
        traditionWear: unitInterval,
      }),
    }),
    /** The flagship season as cards (GDD v1.15). */
    stories: z
      .strictObject({
        championPP: z.strictObject({
          amateur: z.number().min(0),
          "semi-pro": z.number().min(0),
          "minor-pro": z.number().min(0),
          professional: z.number().min(0),
        }),
        ratingStep: z.number().positive(),
        dynastyTitles: z.int().min(2),
        foregoneTitles: z.int().min(3),
        runawayShare: z.number().positive(),
        closeFinishWins: z.number().min(0),
        closeFinalMargin: byScoring(z.int().min(0)),
        underdogDivisor: z.int().min(2),
      })
      .refine(
        (s) => s.foregoneTitles > s.dynastyTitles,
        "foregoneTitles must exceed dynastyTitles (a foregone league replaces a dynasty)",
      ),
    /** The flagship's broadcast (GDD v1.23): media reach out of the seat country. */
    broadcast: z.strictObject({
      ceiling: z.strictObject({
        amateur: z.number().min(0),
        "semi-pro": z.number().min(0),
        "minor-pro": z.number().min(0),
        professional: z.number().min(0),
      }),
      interest: seasonInterestMap(unitInterval),
      health: z.strictObject({
        healthy: unitInterval,
        struggling: unitInterval,
        "near-collapse": unitInterval,
      }),
      pulse: z.strictObject({
        size: z.number().min(0),
        fadeQuarters: z.int().min(1),
        story: seasonInterestMap(z.number().min(0)),
      }),
      rippleShare: unitInterval,
    }),
    /** Flagship deals (GDD v1.28, tech plan 2.15). */
    deals: dealsSchema,
  }),
  tierTrack: z.strictObject({
    telegraphTurns: z.int().min(0),
    demotionLine: z.number().gt(0).lt(1),
    demotionQuarters: z.int().min(1),
    cooldownQuarters: z.int().min(0),
  }),
  win: z.strictObject({ holdQuarters: z.int().min(1), requiredTier: z.int().min(1) }),
  balanceTargets: z.strictObject({
    /** The first years (GDD v1.54): see content/config.yaml. */
    earlyTurns: z.strictObject({
      turns: z.int().min(1),
      decisions: z.int().min(0),
      nothing: z.int().min(0),
    }),
    /** Full front pages as a share of turns (GDD v1.55). */
    frontPageShare: z.strictObject({ min: unitInterval, max: unitInterval }),
    /** The drift check (GDD v1.47 topic 3, build plan 2.38 step 2): the world without the player. */
    drift: z.strictObject({
      worldTolerance: unitInterval,
      maxLeaderChangeShare: unitInterval,
      /** With booms and slumps on (GDD v1.57): five-year spans in which a rival moves 10%. */
      swingSpans: z.strictObject({ min: unitInterval, max: unitInterval }),
    }),
    differentiationTopN: z.int().min(1),
    differentiationSharedShare: unitInterval,
    dominanceLimit: unitInterval,
    dominanceZ: z.number().min(0),
    optionsGenomesPerAnchor: z.int().min(1),
    pacingTolerance: unitInterval,
    pacingAnchorPopulationQuantiles: z.tuple([unitInterval, unitInterval]),
    earlyCollapseQuarters: z.int().min(1),
    yearsInTier: z.array(z.number().positive()).min(1),
    naiveBot: z.string().min(1),
    naiveBotCollapseSeeds: z.int().min(1),
    nodeDominanceBots: z.array(z.string().min(1)).min(1),
    nodeDominanceGenomesPerBot: z.int().min(1),
    experimentAnchors: z.int().min(1),
    hardAnchor: z.string().min(1),
    /** The harder anchors (GDD v1.45 topic 8): the builder must win from one at least once. */
    harderAnchors: z.array(z.string().min(1)).min(1),
    harderAnchorSeeds: z.int().min(1),
    harderAnchorBot: z.string().min(1),
    /** The flagship broadcast's share of the player's world media reach exposure (GDD v1.23). */
    flagshipBroadcastShare: z.tuple([unitInterval, unitInterval]),
    /** A full slate of ordinary deals as a share of the media line it replaces (GDD v1.28). */
    dealSlateShare: z.tuple([z.number().min(0), z.number().min(0)]),
    /**
     * Growth levels open at the campaign's milestones, [low, high] (GDD v1.44 item 13): when each
     * tier from 2 up is first reached, and at the win.
     */
    levelsAt: z.strictObject({
      tiers: z.array(z.tuple([z.int().min(0), z.int().min(0)])).min(1),
      win: z.tuple([z.int().min(0), z.int().min(0)]),
    }),
    /**
     * Whether the pacing experiment judges the turns tiers arrive at (GDD v1.44 item 13): false
     * until the remaining modeled sports and rival-to-rival competition are built; the win's turn
     * is always judged.
     */
    tierTurnsJudged: z.boolean(),
    secondsPer100Turns: z.number().positive(),
    /**
     * The dial check (GDD v1.44 item 11): splits held for a whole campaign, each whole percents
     * for every track adding up to 100; seeds and anchors by default; splits within tieShare of
     * the best phase time tie; the check fails when one split is the clear best in
     * dominanceShare or more of the anchor-phase cells.
     */
    dials: z
      .strictObject({
        splits: z
          .array(
            z.strictObject({
              id: z.string().min(1),
              dials: z.record(growthCategorySchema, z.int().min(0).max(100)),
            }),
          )
          .min(2),
        seeds: z.int().min(1),
        anchors: z.int().min(1),
        tieShare: z.number().min(0),
        dominanceShare: z.number().gt(0).max(1),
      })
      .refine(
        (d) => d.splits.every((s) => Object.values(s.dials).reduce((a, b) => a + b, 0) === 100),
        "Every dial split adds up to 100",
      ),
    /**
     * The forced-side fork measurement (tech plan 2.34 step 1): pairs within tieShare tie; a
     * side is flagged when even its share's upper confidence bound is below minShare.
     */
    forkSides: z.strictObject({
      seeds: z.int().min(1),
      tieShare: z.number().min(0),
      minShare: unitInterval,
    }),
    /** The Professional seat's income mix at the top PP tier, [low, high] shares (GDD v1.34). */
    money: z.strictObject({
      professionalGate: z.tuple([unitInterval, unitInterval]),
      professionalMedia: z.tuple([unitInterval, unitInterval]),
      professionalCommercial: z.tuple([unitInterval, unitInterval]),
    }),
  }),
});

// ---- Types ---------------------------------------------------------------------------------

export type Climate = z.infer<typeof climateSchema>;
export type Continent = z.infer<typeof continentSchema>;
export type FanShares = z.infer<typeof fanSharesSchema>;
export type Country = z.infer<typeof countrySchema>;
export type LeverConditions = z.infer<typeof leverConditionsSchema>;
export type OptionModifiers = z.infer<typeof optionModifiersSchema>;
export type GenomePreset = z.infer<typeof genomePresetSchema>;
export type GenomeContent = z.infer<typeof genomeFileSchema>;
export type RivalSport = z.infer<typeof rivalSportSchema>;
export type SportTrends = z.infer<typeof sportTrendsSchema>;
export type SportsContent = z.infer<typeof sportsFileSchema>;
export type Names = z.infer<typeof namesFileSchema>;
export type Place = z.infer<typeof placeSchema>;
export type Places = z.infer<typeof placesFileSchema>["places"];
export type SourceEntry = z.infer<typeof sourceEntrySchema>;
export type Sources = z.infer<typeof sourcesFileSchema>;
export type NodeEffect = z.infer<typeof nodeEffectSchema>;
export type GrowthNode = z.infer<typeof growthNodeSchema>;
export type GrowthTreeContent = z.infer<typeof growthTreeFileSchema>;
export type Curve = z.infer<typeof curveSchema>;
export type PpTier = z.infer<typeof ppTierSchema>;
export type LeagueTierConfig = z.infer<typeof leagueTierConfigSchema>;
export type Config = z.infer<typeof configFileSchema>;
export type { AxisId, Genome } from "./genome-axes";
