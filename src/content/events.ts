import { z } from "zod";
import {
  DIRECTOR_ASKS,
  FOUNDER_MOVES,
  healthLevelSchema,
  LIFE_STORY_KINDS,
  leagueTierSchema,
  REVERSAL_ANSWERS,
  REVERSAL_CAUSES,
  STAR_ANSWERS,
  TRADITION_ANSWERS,
  TRADITION_ASKS,
  TRADITION_STORY_ANSWERS,
  type TraditionAsk,
} from "./schemas";

export const timedEventEffectSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("conversion"),
    target: z.enum(["casual", "hardcore"]),
    factor: z.number().positive(),
    quarters: z.int().positive(),
  }),
  z.strictObject({
    type: z.literal("spread"),
    target: z.enum(["proximity", "language", "media"]),
    factor: z.number().positive(),
    quarters: z.int().positive(),
  }),
]);
export const eventEffectSchema = z.union([
  timedEventEffectSchema,
  z.strictObject({ type: z.literal("pp"), amount: z.number().nonnegative() }),
  z.strictObject({
    type: z.literal("fanShift"),
    target: z.enum(["uninterestedToCasual", "casualToHardcore"]),
    share: z.number().min(0).max(1),
  }),
  z.strictObject({ type: z.literal("hardcoreDemotion"), share: z.number().min(0).max(1) }),
  z.strictObject({ type: z.literal("rivalSetback"), share: z.number().min(0).max(1) }),
  z.strictObject({
    type: z.literal("leagueHealth"),
    steps: z.union([z.literal(-1), z.literal(1)]),
  }),
  // Flagship season cards only (GDD v1.15): the champion's rating, or every other active club's,
  // moves by `steps` × flagship.stories.ratingStep.
  z.strictObject({
    type: z.literal("clubRating"),
    target: z.enum(["champion", "field"]),
    steps: z.int().refine((steps) => steps !== 0, "steps must not be 0"),
  }),
  // A title race card only (GDD v1.54): casual conversion for `quarters` once the season ends, at
  // `win` if another club tops the final table and `lose` if the leader does.
  z.strictObject({
    type: z.literal("chaseBet"),
    win: z.number().gt(1),
    lose: z.number().positive().lt(1),
    quarters: z.int().positive(),
  }),
  // Star cards only (GDD v1.16): retire a backed star with honors, or mentor the named successor.
  z.strictObject({ type: z.literal("starHonors") }),
  z.strictObject({ type: z.literal("starMentor") }),
  /** Answers the star story the card tells (GDD v1.59). */
  z.strictObject({ type: z.literal("starStory"), answer: z.enum(STAR_ANSWERS) }),
  /** An answer to what a tradition's story asks (GDD v1.60). */
  z.strictObject({ type: z.literal("traditionStory"), answer: z.enum(TRADITION_ANSWERS) }),
  /**
   * Backs the new star from their breakout card at the backing price (GDD v1.35). `weight` is
   * the spend level's effect multiplier on what the backing's influence does (GDD v1.44): worked
   * out from settings.spend, never written on a card.
   */
  z.strictObject({ type: z.literal("starBack"), weight: z.number().positive().optional() }),
  /** Brings the named standout from abroad to the flagship now (GDD v1.37). */
  z.strictObject({ type: z.literal("starSign") }),
  /** Grants the league director's ask the card tells (GDD v1.41). */
  z.strictObject({ type: z.literal("directorAsk") }),
  /** Makes the rule change a deal partner proposed (GDD v1.41), with no PP price. */
  z.strictObject({ type: z.literal("ruleProposal") }),
  /** Takes a side of the fork the growth-fork card offers (GDD v1.44): 0 or 1, as listed. */
  z.strictObject({ type: z.literal("growthSide"), side: z.union([z.literal(0), z.literal(1)]) }),
  /** Moves the failing seat club the card names to its bigger town (GDD v1.41). */
  z.strictObject({ type: z.literal("clubMove") }),
  /** Answers the reversal the card tells (GDD v1.49), or pays the answer given once more. */
  z.strictObject({ type: z.literal("reversalAnswer"), answer: z.enum(REVERSAL_ANSWERS) }),
  z.strictObject({ type: z.literal("reversalRenew") }),
  /** Keeps the person of a story close (GDD v1.49). */
  z.strictObject({ type: z.literal("keepClose") }),
  // The repeat-final card only (GDD v1.22): one extra meeting toward a derby between the two clubs.
  z.strictObject({ type: z.literal("derbyStoke") }),
  // Late rewards by kind (GDD v1.39): from settings.lateRewards.fromTier a card's PP becomes one of
  // these, worked out from settings.lateRewards when the card is shown and collected. Never written
  // on a card. Cash into a league (sim units), strength added to a tradition.
  z.strictObject({
    type: z.literal("leagueCash"),
    countryId: z.string().min(1),
    amount: z.number().positive(),
  }),
  z.strictObject({
    type: z.literal("traditionWeight"),
    traditionId: z.int().positive(),
    strength: z.number().positive(),
  }),
]);
/** The late reward effects (GDD v1.39): computed, never written on a card. */
export const LATE_REWARD_EFFECTS = ["leagueCash", "traditionWeight"] as const;
/**
 * The tradition facts a card can tell (GDD v1.22): a tradition born, lost or returned (GDD v1.60), a
 * chant's first follower abroad (GDD v1.31), a question of its story, and what came of one.
 */
export const TRADITION_CARDS = [
  "born",
  "lost",
  "returned",
  "spread",
  ...TRADITION_ASKS,
  "storyEnd",
] as const;
/** The deal facts a deal card tells (GDD v1.28): a breach, or a deal that ran its term. */
export const DEAL_CARDS = ["broken", "ended", "walked"] as const;
export type DealCard = (typeof DEAL_CARDS)[number];
/**
 * The venue facts a card can tell (GDD v1.30): a level opening, a modernizing one, a record, or a
 * youth level closing (GDD v1.52).
 */
export const VENUE_CARDS = ["opened", "modernized", "record", "youth-lost"] as const;
export type VenueCard = (typeof VENUE_CARDS)[number];
export type TraditionCard = (typeof TRADITION_CARDS)[number];
/** The tradition cards the simulation picks by id, and the fact each tells (GDD v1.35). */
export const TRADITION_CARD_IDS: readonly (readonly [string, TraditionCard])[] = [
  ["tradition-born", "born"],
  ["tradition-lost", "lost"],
  ["chant-spread", "spread"],
  ["curse-born", "born"],
  ["tradition-returned", "returned"],
  ["tradition-derby", "derby"],
  ["tradition-falling", "falling"],
  ["tradition-curse", "curse"],
  ["tradition-ground", "ground"],
  ["tradition-chant", "chant"],
  ["tradition-story", "storyEnd"],
];
/**
 * Rival news (GDD v1.47 topic 5), picked by id in this order within a year: a sport passing
 * another worldwide, a rival becoming a country's #1, a rival breaking into a country.
 */
/**
 * Rival news (GDD v1.47, v1.50), in the order a year's news is told. A big market lost (GDD v1.55) is
 * front-page news and counts toward no limit; the rest are minor.
 */
export const RIVAL_NEWS_CARDS = [
  "market-lost",
  "rival-league-collapsed",
  "sport-passed",
  "rival-tradition-lost",
  "rival-new-leader",
  "rival-league-returned",
  "rival-league-troubled",
  "rival-legend-retired",
  "rival-breaks-in",
] as const;
export type RivalNewsCard = (typeof RIVAL_NEWS_CARDS)[number];
/**
 * A reversal's cards (GDD v1.49), picked by `reversal`: each cause's own (its start, and its
 * turning point if let run), the turning point of an answered one, its spread and its end.
 */
export const REVERSAL_CARDS = [...REVERSAL_CAUSES, "holding", "spread", "ended"] as const;
/** A personal story's cards (GDD v1.49): each kind's choice, the return and the end. */
export const LIFE_STORY_CARDS = [...LIFE_STORY_KINDS, "return", "end"] as const;
/** The answers that cost attention: a cause offers two. */
const ATTENTION = REVERSAL_ANSWERS.filter((answer) => answer !== "money") as readonly string[];
/**
 * A World Championship's stories (GDD v1.37): the champion, a flagship star who won it (GDD v1.59),
 * the seat's run, an underdog's.
 */
export const CHAMPIONSHIP_CARDS = ["champion", "star", "seatRun", "underdog"] as const;
export type ChampionshipCard = (typeof CHAMPIONSHIP_CARDS)[number];
/** What moves first place (`src/sim/top-fight.ts`): `defense` is the rival's youth programs and media blitzes. */
export const TOP_FIGHT_CAUSES = ["championship", "boom", "defense", "reclaim", "reversal"] as const;
export type TopFightCause = (typeof TOP_FIGHT_CAUSES)[number];
/** The campaign's turning points (GDD v1.55), picked by id: `milestone-cards.ts`. */
export const MILESTONE_CARDS = [
  "sport-first",
  "sport-dethroned",
  "sport-dethroned-again",
  "sport-won",
  "flagship-brink",
] as const;
export type MilestoneCard = (typeof MILESTONE_CARDS)[number];
/** Elite places won, warned of and lost (GDD v1.56), picked by id: `elite-cards.ts`. */
export const ELITE_CARDS = [
  "elite-won",
  "elite-notice",
  "elite-notice-abroad",
  "elite-lost",
] as const;
/** A regular's goodbye (GDD v1.61), picked by id: `fan-cards.ts`. */
export const FAREWELL_CARDS = ["fan-farewell", "fan-goodbye"] as const;
/** A rival sport's boom or slump (GDD v1.57), picked by id: `swing-cards.ts`. */
export const SWING_CARDS = [
  "swing-boom",
  "swing-slump",
  "swing-height",
  "swing-over",
  "swing-chance",
] as const;
/** The flagship star facts a card can tell (GDD v1.16). */
export const STAR_CARDS = [
  "breakout",
  "backable",
  "finalSeason",
  "retired",
  "moved",
  "record",
  "succession",
  "dropped",
  // An unbacked star whose contract ended signs abroad (GDD v1.59).
  "left",
  // Running stories (GDD v1.59): each kind asks, a rivalry twice, and one card tells every ending.
  "rivalry",
  "rivalryBoils",
  "contract",
  "recordChase",
  "decline",
  "storyEnd",
  // Talent from abroad (GDD v1.37): a standout the player may sign, and one who came on their own.
  "signing",
  "arrived",
] as const;
export type StarCard = (typeof STAR_CARDS)[number];
const STAR_DECISIONS: readonly StarCard[] = [
  "succession",
  "dropped",
  "backable",
  "signing",
  "rivalry",
  "rivalryBoils",
  "contract",
  "recordChase",
  "decline",
];
/** The story cards that ask, and the answers each offers in order, its free default last. */
export const STAR_STORY_CARDS = {
  rivalry: ["sell", "poster", "stay-out"],
  rivalryBoils: ["calm", "let-boil"],
  contract: ["pay", "half", "let-go"],
  recordChase: ["more", "farewell", "retire"],
  decline: ["teach", "stop", "keep"],
} as const;
const STAR_EFFECT_CARD = {
  starHonors: "succession",
  starMentor: "succession",
  starBack: "backable",
  starSign: "signing",
};
/** The flagship season facts a card can tell (GDD v1.15), highest priority first after the champion. */
export const SEASON_STORIES = [
  "champion",
  "foregone",
  "runaway",
  "dynasty",
  "repeatFinal",
  "underdog",
  "firstTitle",
  "closeFinish",
] as const;
export type SeasonStory = (typeof SEASON_STORIES)[number];
/** What a season's cards tell while it is played (GDD v1.54), and how a bet on the chase ended. */
export const RACE_CARDS = [
  "opening",
  "openingLater",
  "runaway",
  "close",
  "trouble",
  "bet",
] as const;
export type RaceCard = (typeof RACE_CARDS)[number];
/** How much a moment matters on the world map (GDD v1.26): a toast, a back page or a front page. */
export const MOMENT_WEIGHTS = ["minor", "big", "headline"] as const;
export type MomentWeight = (typeof MOMENT_WEIGHTS)[number];
/** How much a "How much?" choice spends (GDD v1.44): its cost and effects scale by level. */
export const SPEND_LEVELS = ["cheap", "standard", "lavish"] as const;
export type SpendLevel = (typeof SPEND_LEVELS)[number];
/**
 * The effects a spend level scales (GDD v1.44): timed factors and shares grow or shrink with the
 * level's effect multiplier, and a backing's weight is the multiplier. Others are all or nothing.
 */
export const SPEND_SCALED_EFFECTS = ["conversion", "spread", "fanShift", "starBack"] as const;
/** What a cheap choice may cost besides money (GDD v1.44): losses only, never gains. */
const CATCH_EFFECTS = ["hardcoreDemotion", "leagueHealth", "conversion", "spread"] as const;
const choice = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  /** Price in quarters of the payer's base (GDD v1.34, money since v1.44); 0 is free. */
  quarters: z.number().nonnegative(),
  effects: z.array(eventEffectSchema),
  /** The spend level of a "How much?" choice (GDD v1.44), or null for a plain choice. */
  spend: z.enum(SPEND_LEVELS).nullable().default(null),
  /**
   * A cheap choice's cost besides money (GDD v1.44): effects applied as written, unscaled, on top
   * of the choice's own. Cheap choices only, and every one is a loss.
   */
  catch: z.array(eventEffectSchema).default([]),
});
const template = z
  .strictObject({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    kind: z.enum(["moment", "decision"]),
    tone: z.enum(["positive", "pressure"]),
    priority: z.int(),
    trigger: z.enum([
      "audience",
      "leagueFormed",
      "leaguePromoted",
      "rivalEscalated",
      "rivalReclaim",
      "rivalTournament",
      "leaguePressure",
      "seasonEnd",
      "star",
      "tradition",
      "deal",
      "venue",
      "hall",
      "award",
      "countermove",
      "championship",
      "legacy",
      "stoppage",
      /** A turning point of the campaign (GDD v1.55), told from its landmark or the seat's health. */
      "milestone",
      /** A scandal-prone league director's scandal (GDD v1.40), told from the landmark. */
      "directorScandal",
      /** A league director's ask (GDD v1.41): one card an offseason, told by `ask`. */
      "directorAsk",
      /** A director resigned after declines in a row (GDD v1.41). */
      "directorResigned",
      /** A flagship deal partner proposes a rule change (GDD v1.41), told from the landmark. */
      "ruleProposed",
      /** The birthplace outlived with the seat in it (GDD v1.40): where the seat goes. */
      "seatOrphaned",
      /** A failing seat club's owners ask to move it to a bigger town (GDD v1.41). */
      "relocation",
      /** The founding family's torch passed (GDD v1.40), told from the landmark. */
      "familyHandoff",
      /** A regular in the stands left and someone took over (GDD v1.61), told from the landmark. */
      "regularLeft",
      /** A growth track reached a fork (GDD v1.44): a side, or later, offered each turn. */
      "growthFork",
      /** Investment opened a growth level (GDD v1.44): a toast, told from the landmark. */
      "growthLevel",
      /** Rival news (GDD v1.47 topic 5): minor toasts told from the year's rival facts. */
      "rivalNews",
      /** A reversal's start, turning point, spread or end (GDD v1.49), told from the landmark. */
      "reversal",
      /** A rival sport's boom or slump (GDD v1.57): its start, height or end, or going after it. */
      "swing",
      /** A personal story's choice, return or end (GDD v1.49), told from the landmark. */
      "lifeStory",
      /** A young league went without the fund's support (GDD v1.53), told from the landmark. */
      "supportCut",
      /** An Elite place won, warned of or lost (GDD v1.56), told from the landmark. */
      "elite",
      /** The next World Championship was called off (GDD v1.53), told from the landmark. */
      "championshipCalledOff",
      /** Opening day, the title race and a bet on it (GDD v1.54), told from the table. */
      "race",
      /** How the founder spends a turn, and what comes back years later (GDD v1.54). */
      "founder",
      "founderReturn",
    ]),
    /** race cards only: what the card tells. */
    race: z.enum(RACE_CARDS).nullable().default(null),
    /** reversal cards only: the cause, or the chapter, the card tells. */
    reversal: z.enum(REVERSAL_CARDS).nullable().default(null),
    /** lifeStory cards only: whose choice, or the chapter, the card tells. */
    lifeStory: z.enum(LIFE_STORY_CARDS).nullable().default(null),
    /** directorAsk cards only: the ask the card tells. */
    ask: z.enum(DIRECTOR_ASKS).nullable().default(null),
    /** seasonEnd cards only: the season fact the card tells. */
    story: z.enum(SEASON_STORIES).nullable().default(null),
    /** star cards only: the star fact the card tells. */
    star: z.enum(STAR_CARDS).nullable().default(null),
    /** championship cards only: which of a World Championship's stories the card tells. */
    championship: z.enum(CHAMPIONSHIP_CARDS).nullable().default(null),
    /** tradition cards only: whether the card tells a birth or a loss. */
    tradition: z.enum(TRADITION_CARDS).nullable().default(null),
    /** deal cards only: whether the card tells a breach or a deal's end (GDD v1.28). */
    deal: z.enum(DEAL_CARDS).nullable().default(null),
    /** venue cards only: which venue fact the card tells (GDD v1.30). */
    venue: z.enum(VENUE_CARDS).nullable().default(null),
    minQuarter: z.int().nonnegative(),
    minFans: z.int().nonnegative(),
    minHardcore: z.int().nonnegative(),
    minTier: z.int().positive(),
    anchorOnly: z.boolean(),
    scope: z.enum(["campaign", "country"]),
    cooldownQuarters: z.int().positive().nullable(),
    /** seasonEnd cards count cooldowns in seasons, since turn length changes with the PP tier. */
    cooldownSeasons: z.int().positive().nullable().default(null),
    health: z.array(healthLevelSchema),
    effects: z.array(eventEffectSchema),
    /** Pressure season cards: effects that land when the card arrives, whatever the answer. */
    arrivalEffects: z.array(timedEventEffectSchema).default([]),
    choices: z.array(choice),
    defaultChoice: z.string().nullable(),
    /** Moments only (GDD v1.26): minor (toast), big (back page) or headline (front page). */
    weight: z.enum(MOMENT_WEIGHTS).nullable().default(null),
    /** Minor moments only (GDD v1.34): never waits for a moment slot, so its news is never late. */
    noSlot: z.boolean().default(false),
    /**
     * Audience cards only (GDD v1.34): skipped for good once the country's followers (casual and
     * hardcore) pass this share of its people; the news it tells has gone stale.
     */
    staleShare: z.number().gt(0).lt(1).nullable().default(null),
  })
  .superRefine((card, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message });
    if (new Set(card.choices.map((c) => c.id)).size !== card.choices.length)
      issue("Duplicate choice id");
    if (card.kind === "moment" && (card.choices.length || card.defaultChoice !== null))
      issue("Moments have effects, not choices");
    if ((card.kind === "moment") !== (card.weight !== null))
      issue("Every moment has a weight, and only moments");
    if (card.kind === "decision") {
      const fallback = card.choices.find((c) => c.id === card.defaultChoice);
      if (card.choices.length < 2 || card.effects.length)
        issue("Decisions need at least two choices and no automatic effects");
      if (fallback?.quarters !== 0 || fallback.effects.length || fallback.spend !== null)
        issue("Default choice must be a free, no-effect option");
    }
    spendIssues(card.choices).forEach(issue);
    const season = card.trigger === "seasonEnd";
    if (season !== (card.story !== null)) issue("Season stories need the seasonEnd trigger");
    const star = card.trigger === "star";
    if (star !== (card.star !== null)) issue("Star cards need the star trigger");
    const tradition = card.trigger === "tradition";
    if (tradition !== (card.tradition !== null))
      issue("Tradition cards need the tradition trigger");
    if (tradition) {
      const answers: readonly string[] | undefined =
        TRADITION_STORY_ANSWERS[card.tradition as TraditionAsk];
      if (card.cooldownQuarters !== null)
        issue("Tradition cards follow recorded facts: no cooldown");
      if ((answers !== undefined) !== (card.kind === "decision"))
        issue("A tradition's questions are decisions; its other cards are moments");
      if (answers) {
        if (
          card.choices.map((c) => c.id).join() !== answers.join() ||
          card.defaultChoice !== answers.at(-1)
        )
          issue(`A tradition's question offers ${answers.join(", ")}, the last by default`);
        for (const c of card.choices.slice(0, -1))
          if (!c.effects.some((e) => e.type === "traditionStory" && e.answer === c.id))
            issue(`The ${c.id} choice gives its own answer`);
      }
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Tradition cards tell their own country: campaign scope, no anchor or health filter");
    }
    if (card.trigger === "rivalNews") {
      if (!(RIVAL_NEWS_CARDS as readonly string[]).includes(card.id))
        issue(`Rival news cards are picked by id: one of ${RIVAL_NEWS_CARDS.join(", ")}`);
      const weight = card.id === "market-lost" ? "headline" : "minor";
      if (card.kind !== "moment" || card.weight !== weight || card.noSlot !== (weight === "minor"))
        issue("Rival news cards are minor moments with no slot, a big market lost a headline");
      if (card.anchorOnly || card.health.length || card.effects.length)
        issue("Rival news cards have no anchor or health filter and no effects");
    }
    if (card.trigger === "milestone") {
      if (!(MILESTONE_CARDS as readonly string[]).includes(card.id))
        issue(`Milestone cards are picked by id: one of ${MILESTONE_CARDS.join(", ")}`);
      const weight = card.id === "sport-dethroned-again" ? "big" : "headline";
      if (card.kind !== "moment" || card.weight !== weight || card.effects.length)
        issue("Milestone cards are headlines with no effects, #1 lost again soon a big moment");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Milestone cards have campaign scope and no anchor or health filter");
    }
    if (card.trigger === "elite") {
      if (!(ELITE_CARDS as readonly string[]).includes(card.id))
        issue(`Elite cards are picked by id: one of ${ELITE_CARDS.join(", ")}`);
      const weight = card.id === "elite-notice-abroad" ? "minor" : "big";
      if (card.kind !== "moment" || card.weight !== weight || card.effects.length)
        issue("Elite cards are big moments with no effects, a notice abroad a minor one");
      if (card.scope !== "campaign" || card.anchorOnly || card.cooldownQuarters !== null)
        issue("Elite cards follow recorded facts: campaign scope, any country, no cooldown");
    }
    if (card.trigger === "swing") {
      if (!(SWING_CARDS as readonly string[]).includes(card.id))
        issue(`Boom and slump cards are picked by id: one of ${SWING_CARDS.join(", ")}`);
      const weight =
        card.id === "swing-chance" ? null : card.id === "swing-height" ? "minor" : "big";
      if (card.weight !== weight || card.effects.length)
        issue("A boom or slump is a big moment, its height a minor one, going after it a decision");
      if (card.scope !== "campaign" || card.anchorOnly || card.cooldownQuarters !== null)
        issue("Boom and slump cards follow recorded facts: campaign scope, no cooldown");
    }
    if (card.trigger === "regularLeft") {
      if (!(FAREWELL_CARDS as readonly string[]).includes(card.id))
        issue(`A regular's goodbye is picked by id: one of ${FAREWELL_CARDS.join(", ")}`);
      if (card.weight !== (card.id === "fan-farewell" ? "big" : "minor") || card.effects.length)
        issue("A regular's goodbye is a moment with no effects");
    }
    raceIssues(card).forEach(issue);
    reversalIssues(card).forEach(issue);
    lifeStoryIssues(card).forEach(issue);
    const deal = card.trigger === "deal";
    if (deal !== (card.deal !== null)) issue("Deal cards need the deal trigger");
    if (deal) {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Deal cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Deal cards belong to the flagship: campaign scope, no anchor or health filter");
    }
    const venue = card.trigger === "venue";
    if (venue !== (card.venue !== null)) issue("Venue cards need the venue trigger");
    if (venue) {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Venue cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Venue cards belong to the flagship: campaign scope, no anchor or health filter");
    }
    // The Hall of Fame's class card (GDD v1.31): one moment, told from the class recorded.
    if (card.trigger === "hall") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Hall of Fame cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Hall of Fame cards belong to the sport: campaign scope, no anchor or health filter");
    }
    // The first Player of the Season (GDD v1.33): one minor moment, told from the season recorded.
    if (card.trigger === "award") {
      if (card.kind !== "moment" || card.weight !== "minor" || card.cooldownQuarters !== null)
        issue("The award card is a minor moment that follows a recorded season: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("The award card belongs to the flagship: campaign scope, no anchor or health filter");
    }
    if (card.noSlot && card.weight !== "minor")
      issue("Only minor moments may skip the moment slots");
    if (card.staleShare !== null && card.trigger !== "audience")
      issue("Only audience cards go stale by share");
    // A rival's countermove at the seat (GDD v1.34): one big moment told from the landmark.
    if (card.trigger === "countermove") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Countermove cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Countermove cards belong to the seat: campaign scope, no anchor or health filter");
    }
    // A World Championship's stories (GDD v1.37): moments told from the tournament on record.
    if ((card.trigger === "championship") !== (card.championship !== null))
      issue("Championship cards need the championship trigger");
    if (card.trigger === "championship") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Championship cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Championship cards belong to the sport: campaign scope, no anchor or health filter");
    }
    // The fund's budget (GDD v1.53): moments told from the landmark.
    if (card.trigger === "supportCut" || card.trigger === "championshipCalledOff") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("Budget cards are moments that follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Budget cards belong to the sport: campaign scope, no anchor or health filter");
    }
    // A legacy goal met (GDD v1.38): one moment told from the landmark.
    if (card.trigger === "legacy") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("The legacy card is a moment that follows a recorded fact: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("The legacy card belongs to the sport: campaign scope, no anchor or health filter");
    }
    // A director's ask (GDD v1.41): grant or decline; declining is the default and costs patience.
    // A "How much?" ask (GDD v1.44) grants at three spend levels: grant-cheap, grant, grant-lavish.
    if ((card.trigger === "directorAsk") !== (card.ask !== null))
      issue("Director ask cards, and only they, name their ask");
    if (card.trigger === "directorAsk") {
      const ids = card.choices.map((c) => c.id).sort();
      if (
        card.kind !== "decision" ||
        !["decline,grant", "decline,grant,grant-cheap,grant-lavish"].includes(ids.join()) ||
        card.defaultChoice !== "decline"
      )
        issue("A director's ask is a decision: grant or decline, declining by default");
      if (
        card.scope !== "campaign" ||
        card.anchorOnly ||
        card.health.length ||
        card.cooldownQuarters !== null
      )
        issue("A director's ask follows its own fact: campaign scope, no filters or cooldown");
    }
    // A growth fork (GDD v1.44): the first side, the second, or later (free, the default).
    if (
      (card.trigger === "growthFork") !==
      card.choices.some((c) => c.effects.some((e) => e.type === "growthSide"))
    )
      issue("Only the growth-fork card takes a fork side");
    if (card.trigger === "growthFork") {
      const ids = card.choices.map((c) => c.id).join();
      const side = (id: string) =>
        card.choices.find((c) => c.id === id)?.effects.find((e) => e.type === "growthSide");
      if (
        card.kind !== "decision" ||
        ids !== "first,second,later" ||
        card.defaultChoice !== "later"
      )
        issue("A growth fork is a decision: first, second or later, later by default");
      if (
        (side("first") as { side?: number } | undefined)?.side !== 0 ||
        (side("second") as { side?: number } | undefined)?.side !== 1 ||
        card.choices.some((c) => c.quarters !== 0) ||
        (card.choices.find((c) => c.id === "later")?.effects.length ?? 1) !== 0
      )
        issue("A growth fork's sides are free and in order; later has no effect");
      if (card.scope !== "campaign" || card.health.length || card.cooldownQuarters !== null)
        issue("A growth fork follows its track: campaign scope, no filters or cooldown");
    }
    // A partner's rule proposal (GDD v1.41): accept or decline, declining by default.
    if (card.trigger === "ruleProposed") {
      const ids = card.choices.map((c) => c.id).sort();
      if (
        card.kind !== "decision" ||
        ids.join() !== "accept,decline" ||
        card.defaultChoice !== "decline"
      )
        issue("A partner's proposal is a decision: accept or decline, declining by default");
      if (
        card.scope !== "campaign" ||
        card.anchorOnly ||
        card.health.length ||
        card.cooldownQuarters !== null
      )
        issue("A partner's proposal follows its own fact: campaign scope, no filters or cooldown");
    }
    // The birthplace outlived (GDD v1.40): one free choice per offered league, best first; the
    // simulation reads the answer and moves the seat, so no choice has an effect.
    if (card.trigger === "seatOrphaned") {
      const ids = card.choices.map((c) => c.id).join();
      if (
        card.kind !== "decision" ||
        ids !== "first,second,third" ||
        card.defaultChoice !== "first"
      )
        issue("The orphaned seat is a decision: first, second, third, the first by default");
      if (card.choices.some((c) => c.quarters !== 0 || c.effects.length))
        issue("The orphaned seat's choices are free and move the seat through the simulation");
      if (
        card.scope !== "campaign" ||
        card.anchorOnly ||
        card.health.length ||
        card.cooldownQuarters !== null
      )
        issue("The orphaned seat follows its own fact: campaign scope, no filters or cooldown");
    }
    // Club relocation (GDD v1.41): move or stay; staying is the default and costs the owners' losses.
    if (card.trigger === "relocation") {
      const ids = card.choices.map((c) => c.id).sort();
      if (card.kind !== "decision" || ids.join() !== "move,stay" || card.defaultChoice !== "stay")
        issue("A relocation ask is a decision: move or stay, staying by default");
      if (
        card.scope !== "campaign" ||
        card.anchorOnly ||
        card.health.length ||
        card.cooldownQuarters !== null
      )
        issue("A relocation ask follows its own fact: campaign scope, no filters or cooldown");
    }
    // A season lost to a stoppage (GDD v1.39): one moment told from the landmark.
    if (card.trigger === "stoppage") {
      if (card.kind !== "moment" || card.cooldownQuarters !== null)
        issue("The stoppage card is a moment that follows a recorded fact: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("The stoppage card belongs to the seat: campaign scope, no anchor or health filter");
    }
    if (!season && card.cooldownSeasons !== null)
      issue("Only flagship season cards count cooldowns in seasons");
    if (star) {
      if (card.cooldownQuarters !== null) issue("Star cards follow recorded facts: no cooldown");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Star cards belong to the flagship: campaign scope, no anchor or health filter");
      const answers = STAR_STORY_CARDS[card.star as keyof typeof STAR_STORY_CARDS] as
        | readonly string[]
        | undefined;
      if (answers) {
        if (
          card.choices.map((c) => c.id).join() !== answers.join() ||
          card.defaultChoice !== answers.at(-1)
        )
          issue(`A star story's card offers ${answers.join(", ")}, the last by default`);
        for (const c of card.choices.slice(0, -1))
          if (!c.effects.some((e) => e.type === "starStory" && e.answer === c.id))
            issue(`The ${c.id} choice gives its own answer`);
      }
      if (STAR_DECISIONS.includes(card.star ?? "breakout") !== (card.kind === "decision"))
        issue(
          "Succession, dropped and a star story's questions are decisions; other star cards are moments",
        );
    }
    if (season) {
      if (card.cooldownQuarters !== null)
        issue("Season cards count cooldowns in seasons, not turns");
      if (card.scope !== "campaign" || card.anchorOnly || card.health.length)
        issue("Season cards belong to the flagship: campaign scope, no anchor or health filter");
      if ((card.story === "champion") !== (card.kind === "moment"))
        issue("The champion card is the season's moment; every other season card is a decision");
    }
    if (card.arrivalEffects.length && !((season || star) && card.tone === "pressure"))
      issue("Arrival effects belong to pressure season and star cards only");
    for (const effect of [
      ...card.effects,
      ...card.choices.flatMap((c) => [...c.effects, ...c.catch]),
    ]) {
      if ((LATE_REWARD_EFFECTS as readonly string[]).includes(effect.type))
        issue(`${effect.type} is a late reward from settings.lateRewards, never written on a card`);
      if (effect.type === "rivalSetback" && card.trigger !== "rivalEscalated")
        issue("Rival setbacks require a recorded rival escalation");
      if (
        effect.type === "leagueHealth" &&
        !["leaguePressure", "leagueFormed", "leaguePromoted", "seasonEnd"].includes(card.trigger)
      )
        issue("Health effects require a league fact");
      if (effect.type === "derbyStoke" && card.story !== "repeatFinal")
        issue("derbyStoke belongs to the repeat-final season card only");
      if (effect.type === "clubRating" && !season && !["race", "founder"].includes(card.trigger))
        issue("Club rating effects belong to flagship season, race and founder cards only");
      if (effect.type === "chaseBet" && card.race !== "runaway")
        issue("chaseBet belongs to the runaway race card only");
      if (effect.type === "starStory" && !star)
        issue("starStory belongs to a star story's card only");
      if (effect.type === "traditionStory" && !tradition)
        issue("traditionStory belongs to a tradition's question only");
      if (effect.type === "clubMove" && card.trigger !== "relocation")
        issue("clubMove belongs to the relocation card only");
      if (
        (effect.type === "starHonors" ||
          effect.type === "starMentor" ||
          effect.type === "starSign") &&
        card.star !== STAR_EFFECT_CARD[effect.type]
      )
        issue(`${effect.type} belongs to the ${STAR_EFFECT_CARD[effect.type]} star card only`);
    }
  });
/** A race or founder card (GDD v1.54), checked at load. */
function raceIssues(card: {
  trigger: string;
  race: RaceCard | null;
  kind: string;
  scope: string;
  anchorOnly: boolean;
  health: readonly string[];
  cooldownQuarters: number | null;
  defaultChoice: string | null;
  choices: readonly z.infer<typeof choice>[];
}): string[] {
  const issues: string[] = [];
  if ((card.trigger === "race") !== (card.race !== null))
    issues.push("Race cards, and only they, name what they tell");
  if (!["race", "founder", "founderReturn"].includes(card.trigger)) return issues;
  if (
    card.scope !== "campaign" ||
    card.anchorOnly ||
    card.health.length ||
    card.cooldownQuarters !== null
  )
    issues.push("Race and founder cards follow their own facts: campaign scope, no filters");
  const asks =
    card.trigger === "founder" || ["runaway", "close", "trouble"].includes(card.race ?? "");
  if (asks !== (card.kind === "decision"))
    issues.push("The title race and the founder's move are decisions; the rest are moments");
  if (card.trigger === "founder") {
    const moves = card.choices.filter((c) => c.id !== card.defaultChoice);
    if (
      moves
        .map((c) => c.id)
        .sort()
        .join() !== [...FOUNDER_MOVES].sort().join()
    )
      issues.push(`The founder's card has a choice for each move: ${FOUNDER_MOVES.join(", ")}`);
    if (card.choices.some((c) => c.quarters !== 0))
      issues.push("The founder's moves cost time, not money");
  }
  return issues;
}
/** A reversal's card (GDD v1.49), checked at load. */
function reversalIssues(card: {
  trigger: string;
  reversal: string | null;
  kind: string;
  scope: string;
  anchorOnly: boolean;
  health: readonly string[];
  cooldownQuarters: number | null;
  effects: readonly unknown[];
  defaultChoice: string | null;
  choices: readonly z.infer<typeof choice>[];
}): string[] {
  const issues: string[] = [];
  const told = card.reversal;
  const answers = card.choices.some((c) =>
    c.effects.some((e) => e.type === "reversalAnswer" || e.type === "reversalRenew"),
  );
  if ((card.trigger === "reversal") !== (told !== null) || (answers && told === null))
    issues.push("Reversal cards, and only they, name what they tell and answer it");
  if (told === null) return issues;
  if (
    card.scope !== "campaign" ||
    card.anchorOnly ||
    card.health.length ||
    card.cooldownQuarters !== null ||
    card.effects.length
  )
    issues.push("A reversal's card follows its own fact: campaign scope, no filters or cooldown");
  if (told === "spread" || told === "ended") {
    if (card.kind !== "moment") issues.push("A reversal's spread and end are moments");
    return issues;
  }
  const ids = card.choices.map((c) => c.id);
  if (told === "holding") {
    const keep = card.choices.find((c) => c.id === "keep")?.effects;
    if (ids.join() !== "keep,pull-out" || card.defaultChoice !== "pull-out")
      issues.push("An answered reversal's turning point is keep or pull-out, pull-out by default");
    if (keep?.length !== 1 || keep[0]?.type !== "reversalRenew")
      issues.push("Keeping on has the reversalRenew effect");
    return issues;
  }
  const [first = "", second = "", money, run] = ids;
  if (
    ids.length !== 4 ||
    !ATTENTION.includes(first) ||
    !ATTENTION.includes(second) ||
    first === second ||
    money !== "money" ||
    run !== "let-run" ||
    card.defaultChoice !== "let-run"
  )
    issues.push(
      "A reversal's start offers two attention answers, money and let-run, let-run by default",
    );
  for (const c of card.choices.filter((entry) => entry.id !== "let-run")) {
    const [effect] = c.effects;
    if (c.effects.length !== 1 || effect?.type !== "reversalAnswer" || effect.answer !== c.id)
      issues.push(`The ${c.id} choice gives its own answer and nothing else`);
    if (c.quarters > 0 !== (c.id === "money"))
      issues.push("Only a reversal's money answer has a price");
  }
  return issues;
}
/** A personal story's card (GDD v1.49), checked at load. */
function lifeStoryIssues(card: {
  trigger: string;
  lifeStory: string | null;
  kind: string;
  scope: string;
  anchorOnly: boolean;
  health: readonly string[];
  cooldownQuarters: number | null;
  effects: readonly unknown[];
  defaultChoice: string | null;
  choices: readonly z.infer<typeof choice>[];
}): string[] {
  const issues: string[] = [];
  const told = card.lifeStory;
  const keeps = card.choices.some((c) => c.effects.some((e) => e.type === "keepClose"));
  if ((card.trigger === "lifeStory") !== (told !== null) || (keeps && told === null))
    issues.push("A personal story's cards, and only they, name what they tell and keep someone");
  if (told === null) return issues;
  if (
    card.scope !== "campaign" ||
    card.anchorOnly ||
    card.health.length ||
    card.cooldownQuarters !== null ||
    card.effects.length
  )
    issues.push("A story's card follows its own fact: campaign scope, no filters or cooldown");
  if (told === "return" || told === "end") {
    if (card.kind !== "moment") issues.push("A story's return and end are moments");
    return issues;
  }
  const [keep] = card.choices;
  if (card.choices.map((c) => c.id).join() !== "keep,let-go" || card.defaultChoice !== "let-go")
    issues.push("A story asks keep or let-go, let-go by default");
  if (keep?.quarters !== 0 || keep.effects.map((e) => e.type).join() !== "keepClose")
    issues.push("Keeping someone has the keepClose effect and no price of its own");
  return issues;
}
/** A "How much?" card's spend choices (GDD v1.44), checked at load. */
function spendIssues(choices: readonly z.infer<typeof choice>[]): string[] {
  const issues: string[] = [];
  const spending = choices.filter((c) => c.spend !== null);
  for (const c of choices) {
    if (c.catch.length > 0 && c.spend !== "cheap") issues.push("Only a cheap choice has a catch");
    for (const effect of c.catch) {
      const loss =
        effect.type === "hardcoreDemotion"
          ? effect.share > 0
          : effect.type === "leagueHealth"
            ? effect.steps < 0
            : (effect.type === "conversion" || effect.type === "spread") && effect.factor < 1;
      if (!(CATCH_EFFECTS as readonly string[]).includes(effect.type) || !loss)
        issues.push(`A cheap choice's catch must be a loss: ${effect.type}`);
    }
  }
  if (spending.length === 0) return issues;
  const levels = spending.map((c) => c.spend).sort();
  if (levels.join() !== [...SPEND_LEVELS].sort().join())
    issues.push("A spend card offers exactly one cheap, one standard and one lavish choice");
  const cheap = spending.find((c) => c.spend === "cheap");
  if (cheap && cheap.catch.length === 0) issues.push("A cheap choice names its catch");
  const effects = JSON.stringify(spending[0]?.effects);
  const quarters = spending[0]?.quarters;
  if (spending.some((c) => JSON.stringify(c.effects) !== effects || c.quarters !== quarters))
    issues.push("A card's spend choices share their price and effects; only the level differs");
  const scaled = spending[0]?.effects.some((e) =>
    (SPEND_SCALED_EFFECTS as readonly string[]).includes(e.type),
  );
  if (!scaled) issues.push("A spend choice needs an effect its level scales");
  for (const effect of spending.flatMap((c) => c.effects))
    if (effect.type === "starBack" && effect.weight !== undefined)
      issues.push("A backing's weight comes from settings.spend, never from a card");
  return issues;
}
const spendLevelSchema = z.strictObject({
  /** Multiplier on the choice's price. */
  cost: z.number().positive(),
  /** Multiplier on what the choice's effects do. */
  effect: z.number().positive(),
});
export const eventsFileSchema = z
  .strictObject({
    settings: z
      .strictObject({
        baseMoments: z.int().nonnegative(),
        momentsPerQuarter: z.number().nonnegative(),
        marketsPerExtraMoment: z.int().positive(),
        maxMoments: z.int().positive(),
        maxDecisions: z.int().positive(),
        activeFans: z.int().positive(),
        historyLimit: z.int().positive(),
        minFactor: z.number().positive(),
        maxFactor: z.number().positive(),
        /**
         * At these tiers, a season's champion moment is a headline when the season tells one of
         * `headlineStories` (GDD v1.32: rare stories only).
         */
        flagshipHeadlineTiers: z.array(leagueTierSchema),
        headlineStories: z.array(z.enum(SEASON_STORIES)),
        /**
         * Late card rewards by kind (GDD v1.39): from this PP tier a card's PP is paid in what
         * its story is about instead, by family. Season, business and star: cashQuarters of the
         * flagship league's running cost into its cash; rival and sport: the same for the
         * league of the card's country. Tradition and hall: traditionStrength added to a
         * tradition at home in the card's country. The PP the cards stop paying becomes base PP
         * income × (1 + incomeShare).
         */
        /** Rival news toasts (GDD v1.47 topic 5): at most this many a year. */
        rivalNews: z.strictObject({
          perYear: z.int().positive(),
          /** People a country needs for first place lost there to be a front page (GDD v1.55). */
          bigMarketPopulation: z.int().positive(),
        }),
        lateRewards: z.strictObject({
          fromTier: z.int().positive(),
          cashQuarters: z.number().positive(),
          traditionStrength: z.number().gt(0).max(1),
          incomeShare: z.number().min(0).max(1),
        }),
        /**
         * "How much?" cards (GDD v1.44): per spend level, multipliers on a choice's price and on
         * its effects. Standard is the choice as written; cheap spends and does less; lavish does
         * more for less per dollar.
         */
        spend: z
          .strictObject({
            cheap: spendLevelSchema,
            standard: spendLevelSchema,
            lavish: spendLevelSchema,
          })
          .superRefine((spend, ctx) => {
            const issue = (message: string) => ctx.addIssue({ code: "custom", message });
            const { cheap, standard, lavish } = spend;
            if (standard.cost !== 1 || standard.effect !== 1)
              issue("Standard spend is the choice as written: cost 1, effect 1");
            if (!(cheap.cost < 1 && cheap.effect < 1))
              issue("Cheap spend costs less and does less than standard");
            if (!(lavish.cost > 1 && lavish.effect > 1))
              issue("Lavish spend costs more and does more than standard");
            if (lavish.effect / lavish.cost >= 1)
              issue("Lavish spend gives less effect per dollar than standard");
          }),
      })
      .refine((s) => s.minFactor <= 1 && s.maxFactor >= 1, "Factor bounds must include 1"),
    cards: z.array(template),
  })
  .superRefine((data, ctx) => {
    if (new Set(data.cards.map((c) => c.id)).size !== data.cards.length)
      ctx.addIssue({ code: "custom", path: ["cards"], message: "Duplicate event id" });
    const stories = data.cards.flatMap((c) => (c.story === null ? [] : [c.story]));
    if (new Set(stories).size !== stories.length)
      ctx.addIssue({
        code: "custom",
        path: ["cards"],
        message: "Two cards tell the same season story",
      });
    // Every race card and both founder cards must exist, once (GDD v1.54).
    for (const told of RACE_CARDS)
      if (data.cards.filter((c) => c.race === told).length !== 1)
        ctx.addIssue({
          code: "custom",
          path: ["cards"],
          message: `Exactly one card tells the race's "${told}"`,
        });
    for (const trigger of ["founder", "founderReturn"])
      if (data.cards.filter((c) => c.trigger === trigger).length !== 1)
        ctx.addIssue({
          code: "custom",
          path: ["cards"],
          message: `Exactly one card has the ${trigger} trigger`,
        });
    // Tradition cards are picked by id (GDD v1.35): every card the sim asks for must exist and
    // tell its fact.
    for (const [id, fact] of TRADITION_CARD_IDS) {
      const card = data.cards.find((c) => c.id === id);
      if (card?.tradition !== fact)
        ctx.addIssue({
          code: "custom",
          path: ["cards"],
          message: `Card "${id}" must exist and tell a tradition ${fact}`,
        });
    }
    // Rival news cards are picked by id (GDD v1.47 topic 5): each must exist.
    for (const id of RIVAL_NEWS_CARDS)
      if (data.cards.find((c) => c.id === id)?.trigger !== "rivalNews")
        ctx.addIssue({
          code: "custom",
          path: ["cards"],
          message: `Card "${id}" must exist with the rivalNews trigger`,
        });
    if (data.cards.filter((c) => c.trigger === "hall").length > 1)
      ctx.addIssue({ code: "custom", path: ["cards"], message: "Only one Hall of Fame card" });
    if (data.cards.filter((c) => c.trigger === "legacy").length > 1)
      ctx.addIssue({ code: "custom", path: ["cards"], message: "Only one legacy card" });
    if (data.cards.filter((c) => c.trigger === "award").length > 1)
      ctx.addIssue({ code: "custom", path: ["cards"], message: "Only one award card" });
    const cups = data.cards.flatMap((c) => (c.championship === null ? [] : [c.championship]));
    if (new Set(cups).size !== cups.length)
      ctx.addIssue({
        code: "custom",
        path: ["cards"],
        message: "Two cards tell the same championship story",
      });
    const stars = data.cards.flatMap((c) => (c.star === null ? [] : [c.star]));
    if (new Set(stars).size !== stars.length)
      ctx.addIssue({
        code: "custom",
        path: ["cards"],
        message: "Two cards tell the same star fact",
      });
  });
export type EventsContent = z.infer<typeof eventsFileSchema>;
export type EventTemplate = EventsContent["cards"][number];
export type EventChoice = EventTemplate["choices"][number];
export type EventEffect = z.infer<typeof eventEffectSchema>;
export type TimedEventEffect = z.infer<typeof timedEventEffectSchema>;
