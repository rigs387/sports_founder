import type {
  AxisId,
  DealClause,
  DealDemand,
  DealSlot,
  DirectorAsk,
  EscalationLevel,
  FanMood,
  FanTie,
  FanTopic,
  FinalKind,
  Genome,
  GrowthCategory,
  HealthLevel,
  LeagueTierId,
  LifeStoryKind,
  ReversalAnswerKind,
  StarAnswer,
  StarOutcome,
  StarStoryKind,
  SwingCause,
  TicketStance,
  TimedCountermoveKind,
  TopFightCause,
  TraditionAnswer,
  TraditionAsk,
  TraditionMode,
  TraditionOutcome,
  TraditionType,
} from "../content";
import type { EventState, Farewell, FounderOffer, SwingFacts } from "./events-state";

export type {
  AxisId,
  BreadthCondition,
  Climate,
  Config,
  Continent,
  CountermoveKind,
  Country,
  CountryDerived,
  DealClause,
  DealDemand,
  DealSlot,
  EscalationLevel,
  Genome,
  GrowthCategory,
  HealthLevel,
  LeagueTierId,
  Names,
  PpTier,
  RivalSport,
  SpreadLink,
  TimedCountermoveKind,
  TraditionType,
  World,
} from "../content";
export {
  COUNTERMOVES,
  ESCALATION_LEVELS,
  HEALTH_LEVELS,
  LEAGUE_TIERS,
  OTHER_SPORT_ID,
  PLAYER_SPORT_ID,
} from "../content";

import { LEGACY_GOAL_IDS } from "./events-state";

/** "other" is the passive bucket of every unmodeled sport's hardcore fans (GDD Rival AI). */
export type SportKind = "player" | "rival" | "other";

export interface SportState {
  id: string;
  kind: SportKind;
}

/**
 * One sport's fans in one country (GDD Fan Model). Every person is in exactly one bucket per
 * sport: uninterested = population - casual - hardcore, derived rather than stored so it can
 * never disagree. Casual is non-exclusive across sports; hardcore is exclusive, so the sum of
 * hardcore across all sports in a country never exceeds its population.
 */
export interface SportFans {
  sportId: string;
  casual: number;
  hardcore: number;
}

/** A country's single top league (GDD League tiers). Abstract: numbers only, no players. */
export interface LeagueState {
  tier: LeagueTierId;
  health: HealthLevel;
  /** League cash. May go below zero, which is what collapse means. */
  cash: number;
  /** Profit paid out to the clubs since the last health evaluation (GDD v1.39). */
  paidOut: number;
  /** Operating cash flow per quarter over the last evaluated turn; null before the first. */
  lastFlowPerQuarter: number | null;
  /** Relative change in hardcore fans a quarter at the last evaluation; null before the first. */
  lastHardcoreRate: number | null;
  /** Player hardcore fans in the country at the last health evaluation (before demotions). */
  hardcoreAtLastEval: number;
  formedQuarter: number;
  /** Earliest quarter a PP bailout is legal again. */
  bailoutReadyQuarter: number;
  /** The league's venue (GDD v1.30). Only the flagship's league builds; others stay at level 1. */
  venue: VenueState;
  /** The league's youth program (GDD v1.40): level 0 is none. */
  youth: YouthState;
}

/** A league's youth program (GDD v1.40, v1.42): a level, no individual academies. */
export interface YouthState {
  /** 0–5; the league's tier caps it. */
  level: number;
  /** A level being set up, opening when the offseason before `opensSeason` closes. */
  building: { level: number; opensSeason: number } | null;
  /** The flagship season each open level opened in, level 1 first. */
  opened: number[];
}

/** A league's venue capacity level (GDD v1.30): no individual stadiums. */
export interface VenueState {
  /** 1–5. Capacity caps the flagship's gate. */
  level: number;
  /** A level under construction, opening when the offseason before `opensSeason` closes. */
  building: { level: number; opensSeason: number } | null;
  /** The best season crowd at this league's flagship seasons; null before the first. */
  record: number | null;
}

/** One rival's defense posture in one country (GDD Rival AI escalation ladder). */
export interface RivalFront {
  sportId: string;
  level: EscalationLevel;
  /**
   * The player's hardcore gains here as a share of the population per year, smoothed; near #1, at
   * least a share of the player's hardcore share here (rivals defending their position).
   */
  pressure: number;
  /** Quarters at the current level. */
  quartersAtLevel: number;
  /** Consecutive quarters calm enough to count toward de-escalation. */
  calmQuarters: number;
}

/**
 * One rival's front against another rival in one country (GDD v1.47 topic 2.2): it escalates
 * against `targetId` gaining hardcore fans on its ground, by the same ladder as its front against
 * the player. Kept only while escalated or under pressure (CountryState.contests is sparse).
 */
export interface ContestFront extends RivalFront {
  targetId: string;
}

/** A rival countermove with a lasting effect in one country. */
export interface ActiveCountermove {
  kind: TimedCountermoveKind;
  sportId: string;
  /** The rival it was bought against (GDD v1.47 topic 2.3); absent when aimed at the player. */
  targetId?: string;
  /** The last quarter the effect applies to. */
  endQuarter: number;
}

/** A rival sport's campaign state (GDD Rival AI). */
export interface RivalState {
  sportId: string;
  /** Starts from content; rule copying changes its rule traits. Identity traits never change. */
  genome: Genome;
  /** Unspent defense budget. Hidden from the player (GDD: budgets are hidden). */
  budget: number;
  /** Budget spent so far, for balance reports. */
  budgetSpent: number;
  /** Earliest quarter the rival may copy another rule. */
  ruleCopyReadyQuarter: number;
}

export interface CountryState {
  countryId: string;
  /** Same order as GameState.sports. */
  fans: SportFans[];
  league: LeagueState | null;
  /** How many leagues have folded here. */
  leaguesFolded: number;
  /** Earliest quarter a league may form (after a fold). */
  formationReadyQuarter: number;
  /** Each rival's escalation against the player here, same order as GameState.rivals. */
  defense: RivalFront[];
  /** Rivals' fronts against other rivals here (GDD v1.47), only those escalated or pressed. */
  contests: ContestFront[];
  /** Rival countermoves in effect here. */
  countermoves: ActiveCountermove[];
}

export interface PendingTierUp {
  tier: number;
  /** Turns until the tier-up happens. */
  turnsLeft: number;
}

export interface TierTrack {
  /** Highest PP tier ever reached. */
  peakTier: number;
  /** Turn of the last tier change, or null if none yet. */
  lastChangeTurn: number | null;
  /** An announced tier-up. It happens when turnsLeft runs out, whatever the player does. */
  pendingTierUp: PendingTierUp | null;
  /** Consecutive turns at risk of demotion. */
  turnsBelowLine: number;
  /** Focus slots the player must drop after a demotion. */
  slotsToDrop: number;
}

/**
 * Progress toward the win (GDD Win condition, Post-win play). Deliberately separate from
 * GameState.outcome: an outcome ends the campaign, and winning never does.
 */
export interface WinTrack {
  /** The last turn ended with the player's sport #1 by global Fandom Score, at any PP tier. */
  atTop: boolean;
  /** Consecutive turns ended at #1 and at the win's required PP tier or above: the win hold. */
  turnsHeld: number;
  /** When the win landed, or null before it. Never cleared: losing #1 later does not undo it. */
  won: { turn: number; quarter: number } | null;
}

/** How the flagship crowns its champion, chosen at creation (GDD v1.14). */
export type SeasonFormat = "european" | "american";
export const SEASON_FORMATS: readonly SeasonFormat[] = ["european", "american"];

/** A flagship club. Clubs are never deleted, so history can always name them. */
export interface Club {
  /** Unique within the campaign. */
  id: number;
  /** The country whose flagship league the club plays in. */
  countryId: string;
  place: string;
  nickname: string;
  rating: number;
  /** Whether the club plays in its country's flagship league now. */
  active: boolean;
  /** The season the club first played. */
  firstSeason: number;
}

/**
 * A club's leading player (GDD v1.16): the one named person per club who stands in for the squad.
 * Born in a real place of the club's market. Skill is hidden from the player.
 */
export interface Player {
  /** Unique within the campaign. */
  id: number;
  name: string;
  /** Where the player was born: a market and one of its real places (places.yaml). */
  countryId: string;
  birthplace: string;
  clubId: number;
  /** The flagship season the player was born in: their age in season s is s − birthSeason. */
  birthSeason: number;
  peakSkill: number;
  skill: number;
  /** The season the player became a star, or null. A star stays a star until retirement. */
  starSince: number | null;
  /** Whether the season being played (or the next, at a season's end) is their last. */
  finalSeason: boolean;
  /** The last season the player played, once retired; null while playing. */
  retiredSeason: number | null;
  /** Where the player went when the flagship lost its Elite place (GDD v1.56); null for the rest. */
  leftFor: string | null;
  /**
   * The player's backing (GDD v1.16): the season it began and influence, 0–1. A star retired with
   * honors keeps a fading backing (the afterglow); `mentee` is the successor a backed star in their
   * final season is mentoring.
   */
  backing: {
    season: number;
    influence: number;
    /**
     * What the influence does, as a multiple (GDD v1.44): the spend level's effect multiplier
     * when backed from a "How much?" card, 1 otherwise; a mentee inherits it.
     */
    weight: number;
    honors: boolean;
    mentee: number | null;
    /** What it cost (GDD v1.59). */
    paid: number;
    /** Casual fans won and still following, at the seat and in their home country, and money earned. */
    fans: { seat: number; home: number };
    income: number;
  } | null;
  /**
   * A star's contract (GDD v1.59): the last season it covers and its pay, as a multiple of a new
   * star's. Null for everyone else.
   */
  contract: { until: number; pay: number } | null;
  /** One permanent line per finished flagship season the player played in, oldest first. */
  career: CareerLine[];
}

/**
 * A leading player's tally for one season (GDD v1.16). Every match counts, playoffs included;
 * playoff scores are part of scores and final scores part of playoff scores.
 */
export interface SeasonTally {
  matches: number;
  scores: number;
  playoffScores: number;
  finalScores: number;
}

/** A leading player's season in progress. */
export interface PlayerTally extends SeasonTally {
  playerId: number;
}

/** A finished season of a leading player's career. */
export interface CareerLine extends SeasonTally {
  season: number;
  clubId: number;
}

/** The leading player with the most scores in a season (fewer matches, then lower id, on ties). */
export interface TopScorer {
  playerId: number;
  clubId: number;
  scores: number;
}

/** One club's line in a season table. */
export interface TableRow {
  clubId: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;
  scoreAgainst: number;
  points: number;
}

export interface MatchResult {
  homeId: number;
  awayId: number;
  homeScore: number;
  awayScore: number;
  /** A drawn playoff settled by deciders: the club that went through. */
  decidedFor: number | null;
}

/** A club's rating at a moment in time. */
export interface ClubRating {
  clubId: number;
  rating: number;
}

/** A finished flagship season (GDD History & Records: per-league season summaries). */
export interface SeasonSummary {
  season: number;
  /** The quarter the season ended. */
  quarter: number;
  countryId: string;
  format: SeasonFormat;
  /** The scoring rule the season was played under (medium for seasons before format 10). */
  scoring: ScoringOption;
  championId: number;
  runnerUpId: number;
  /** Final regular-season table, best first. */
  standings: TableRow[];
  /** American format: every playoff match in order, the final last. Empty for European. */
  playoffs: MatchResult[];
  /**
   * Every club's rating when the season began, by club id (underdog stories, GDD v1.15). Empty
   * for seasons that ended before save format 9.
   */
  startRatings: ClubRating[];
  /** Null when nobody scored or the season was not tallied (before save format 12). */
  topScorer: TopScorer | null;
  /** The player the season made a star, if any (null before save format 13). */
  /** Stars made by this season, best first (GDD v1.35: several a season). */
  newStarIds: number[];
  /** Hardcore fans seated at the season's end (GDD v1.30); null before save format 22. */
  crowd: number | null;
  /** Whether the crowd set the league's attendance record: a fame fact for a ground. */
  recordCrowd: boolean;
  /** The seat's venue level at the season's end (GDD v1.34), for its crowd a game; absent before. */
  venueLevel?: number | null;
  /** The season's Player of the Season (GDD v1.33); null before save format 24 or untallied. */
  playerOfSeason: number | null;
}

/**
 * The flagship league the player runs as commissioner (GDD v1.11, v1.13, v1.14). Its matches roll
 * on their own random stream (`rng`), so the world's sequence never depends on them.
 */
/** The genome's scoring frequency, which sets the flagship's match rule (GDD v1.16). */
export type ScoringOption = Genome["scoring"];

export interface FlagshipState {
  /** The country holding the seat. Seasons pause while it has no league. */
  countryId: string;
  /** A seat move requested in the offseason; it happens when the offseason closes. */
  pendingCountryId: string | null;
  /**
   * The offseason (GDD v1.24): open from the season's end until the next turn ends. No matches are
   * played; closing it applies a seat move, fits the clubs and starts the next season.
   */
  offseason: boolean;
  rng: number[];
  /** The season being played (1 for the first). */
  season: number;
  /** The scoring rule the current season plays, fixed when it starts. */
  scoring: ScoringOption;
  /** Quarters this season lasts, and how many have been played. */
  seasonQuarters: number;
  quartersPlayed: number;
  /** Rounds played this season. */
  round: number;
  clubs: Club[];
  nextClubId: number;
  /** Every club's leading player, active or dormant, in id order. */
  players: Player[];
  nextPlayerId: number;
  /**
   * The active clubs' leading players' tallies this season, in club order. Null for a season
   * already under way when an older save was made: it is never tallied.
   */
  tallies: PlayerTally[] | null;
  /** The current season's table, in club order (not ranked). */
  table: TableRow[];
  /** The active clubs' ratings when the current season began, in club order. */
  startRatings: ClubRating[];
  /** The most recent round's results (disposable: replaced every round). */
  lastRound: MatchResult[];
  seasons: SeasonSummary[];
  /** Sponsor and TV deals (GDD v1.28). */
  deals: DealsState;
  /**
   * The birthplace outlived (GDD v1.40): the seat is dark at an anchor with no league after the
   * win, and a card offers these leagues (most hardcore fans first). Null otherwise.
   */
  orphan: { quarter: number; candidates: string[] } | null;
  /**
   * The last relocation ask (GDD v1.41): the club, its old and new town, the quarter asked and the
   * last bad season it was asked on; open until its answer is read when End Turn starts.
   */
  /**
   * Ticket pricing (GDD v1.40): the stance in force at `countryId` (a seat elsewhere plays at
   * standard) and the stance asked for next season, applied when the offseason closes.
   */
  tickets: { countryId: string; stance: TicketStance; pending: TicketStance | null };
  /**
   * What one backed star at full influence would bring now (GDD v1.59), a quarter: casual fans at the
   * seat and in each country a star comes from, the share of them who fade, and money. Read by the
   * Stars panel only.
   */
  starWorth: { income: number; markets: { countryId: string; fans: number; fade: number }[] };
  relocation: {
    clubId: number;
    from: string;
    to: string;
    quarter: number;
    season: number;
    open: boolean;
  } | null;
}

/** What a deal demands (GDD v1.28). Demands never block: doing the thing breaks the deal. */
export type DealDemandTerms =
  /** The flagship league stays at this tier or above. */
  | { kind: "tierFloor"; tier: LeagueTierId }
  /** The seat stays in this country. */
  | { kind: "seatLock"; countryId: string }
  /** Pay-TV exclusivity: the broadcast's lift is cut while it runs. */
  | { kind: "exclusivity" }
  /** One step of a rule trait, amended by the close of the offseason before `dueSeason`. */
  | { kind: "ruleChange"; axis: AxisId; option: string; dueSeason: number }
  /** Clauses (GDD v1.29), judged at each season's end: no runaway or foregone season (TV). */
  | { kind: "balance" }
  /** A star playing at the seat (sponsors). */
  | { kind: "star" }
  /** The seat country's fans no fewer than at the last judgement (any partner). */
  | { kind: "fans" };

export interface DealTerms {
  slot: DealSlot;
  /** The sponsor slot (0 is the main sponsor), the named ground's club id, or 0 for TV. */
  position: number;
  /** A partner id from names.yaml, or GEAR_BRAND_ID for the homegrown gear brand. */
  partnerId: string;
  /** Cash a season, locked for the term. */
  annualValue: number;
  seasons: number;
  demand: DealDemandTerms | null;
  /** Offered by the partner whose deal in this slot just ended. */
  renewal: boolean;
}

export interface DealOffer extends DealTerms {
  id: number;
}

export interface Deal extends DealTerms {
  id: number;
  /** The first and last flagship seasons it pays for. */
  firstSeason: number;
  lastSeason: number;
  /** The seat's country when it was signed. */
  countryId: string;
  /** Its clause's record (GDD v1.29): seasons met, misses in a row. */
  clauseMet: number;
  clauseMisses: number;
  /** The seat country's player fans at the last judgement (at signing before the first). */
  fansMark: number;
}

/**
 * The flagship's deals (GDD v1.28). Offers are made once an offseason, on the deals' own random
 * stream, and lapse when it closes.
 */
export interface DealsState {
  rng: number[];
  signed: Deal[];
  offers: DealOffer[];
  /** Partners who will not deal until after `untilSeason` (a breach). */
  shunned: { partnerId: string; untilSeason: number }[];
  nextId: number;
  /**
   * The flagship season whose offseason last made offers, or null before the first. The media
   * baseline cut applies once offers have been made.
   */
  offeredSeason: number | null;
}

/** A permanent history fact (GDD History & Records). Plain data: no text. */
export type Landmark =
  | { kind: "leagueFormed"; turn: number; quarter: number; countryId: string; reformed: boolean }
  | {
      kind: "leaguePromoted" | "leagueSteppedDown";
      turn: number;
      quarter: number;
      countryId: string;
      from: LeagueTierId;
      to: LeagueTierId;
    }
  | {
      /** birthplaceOutlived: the anchor's league collapsed after the win (GDD Post-win play). */
      kind: "leagueFolded" | "anchorCollapse" | "birthplaceOutlived";
      turn: number;
      quarter: number;
      countryId: string;
      leagueTier: LeagueTierId;
    }
  | { kind: "ppTierUp" | "ppTierDown"; turn: number; quarter: number; from: number; to: number }
  /** A growth level opened by investment, or a fork side taken on its card (GDD v1.44). */
  | { kind: "levelOpened"; turn: number; quarter: number; nodeId: string }
  /** The player's sport became #1 by global Fandom Score; the win hold starts (or #1 is regained). */
  | { kind: "rankOneTaken"; turn: number; quarter: number }
  /** The player's sport fell from #1; `sportId` is the rival now first. */
  | { kind: "rankOneLost"; turn: number; quarter: number; sportId: string }
  /** The win: #1 at the required tier held for `heldTurns` consecutive turns. Recorded once. */
  | { kind: "won"; turn: number; quarter: number; heldTurns: number }
  | {
      kind: "rivalEscalated" | "rivalDeescalated";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      from: EscalationLevel;
      to: EscalationLevel;
    }
  /** A rival's world championship began (GDD v1.17): it lifts the rival everywhere for a while. */
  | { kind: "rivalTournament"; turn: number; quarter: number; sportId: string; year: number }
  /** A rival became a country's #1 by Fandom Score (GDD v1.47 topic 5), read at a year's end. */
  | {
      kind: "rivalLeads";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      /** The sport that led the year before, or null where none had fans. */
      fromId: string | null;
    }
  /** A rival's hardcore share reached the meaningful share for the first time (GDD v1.47). */
  | { kind: "rivalBreaksIn"; turn: number; quarter: number; countryId: string; sportId: string }
  /** A rival's league fell from Healthy, collapsed a tier, or is back where it fell from (GDD v1.50). */
  | {
      kind: "rivalLeagueTroubled" | "rivalLeagueReturned";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      tier: LeagueTierId;
    }
  | {
      kind: "rivalLeagueCollapsed";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      from: LeagueTierId;
      /** The same tier for an Amateur league, which has nowhere lower to go. */
      to: LeagueTierId;
    }
  /** A rival tradition was lost with its league or its fans (GDD v1.50 topic 4). */
  | {
      kind: "rivalTraditionLost";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      traditionId: number;
      reason: "collapse" | "fans";
    }
  /** A rival sport's star retired a legend (GDD v1.50 topic 3). */
  | {
      kind: "rivalLegendRetired";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      starId: number;
    }
  /** A sport passed another in world Fandom Score (GDD v1.47 topic 5), read at a year's end. */
  | {
      kind: "sportPassed";
      turn: number;
      quarter: number;
      sportId: string;
      passedId: string;
      year: number;
    }
  /** A reversal began or ended (GDD v1.49); `countryId` is where it started, `sportId` its rival. */
  | {
      kind: "reversalStarted";
      turn: number;
      quarter: number;
      reversalId: number;
      causeId: string;
      sportId: string | null;
      countryId: string;
      /** The player's fans in the region it could reach. */
      atStake: number;
    }
  | {
      kind: "reversalEnded";
      turn: number;
      quarter: number;
      reversalId: number;
      causeId: string;
      sportId: string | null;
      countryId: string;
      /** The mark it left (tech plan 2.40 step 3); null for none. */
      outcome: ReversalMark["kind"] | null;
    }
  /** A chapter of a rival sport's boom or slump (GDD v1.57); the country is where it comes from. */
  | { kind: "swing"; turn: number; quarter: number; countryId: string; facts: SwingFacts }
  /** It stopped building: the turning point, where the player may step in late or pull out. */
  | {
      kind: "reversalTurned";
      turn: number;
      quarter: number;
      reversalId: number;
      countryId: string;
    }
  /** A personal story's chapter (GDD v1.49): the choice, the return or the end. */
  | {
      kind: "lifeStory";
      turn: number;
      quarter: number;
      countryId: string;
      storyId: number;
      chapter: StoryChapterId;
    }
  /** It reached a neighbor, `countryId`. */
  | {
      kind: "reversalSpread";
      turn: number;
      quarter: number;
      reversalId: number;
      countryId: string;
    }
  /** The player amended a rule (GDD v1.20); `demoted` hardcore fans turned casual in protest. */
  | {
      kind: "ruleAmended";
      turn: number;
      quarter: number;
      axis: AxisId;
      from: string;
      to: string;
      demoted: number;
    }
  | {
      kind: "rivalCountermove";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      move: TimedCountermoveKind;
      endQuarter: number;
    }
  /** A rival's front against another rival changed level (GDD v1.47 topic 2.2). */
  | {
      kind: "contestEscalated" | "contestDeescalated";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      targetId: string;
      from: EscalationLevel;
      to: EscalationLevel;
    }
  /** A rival bought a countermove against another rival (GDD v1.47 topic 2.3). */
  | {
      kind: "contestCountermove";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      targetId: string;
      move: TimedCountermoveKind;
      endQuarter: number;
    }
  /** A flagship season ended with this champion (GDD v1.14). */
  | {
      kind: "seasonChampion";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      clubId: number;
    }
  /** A flagship star was made, retired, or moved clubs (GDD v1.16). */
  | {
      kind: "firstStar" | "starRetired";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      clubId: number;
    }
  | {
      kind: "starMoved";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      from: number;
      to: number;
      /** A backed star's move waits on the keep-or-let-move card. */
      backed: boolean;
    }
  /** A star's contract ended and they signed with an Elite league abroad (GDD v1.59). */
  | {
      kind: "starLeft";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      clubId: number;
      toId: string;
    }
  /** A star story's chapter (GDD v1.59): it asks (no outcome), or what came of it. */
  | {
      kind: "starStory";
      turn: number;
      quarter: number;
      countryId: string;
      storyId: number;
      outcome: StarOutcome | null;
    }
  | {
      kind: "starFinalSeason";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      clubId: number;
      backed: boolean;
    }
  /**
   * A standout from abroad joined a flagship club as its leading player (GDD v1.37). The country
   * is the player's home, the season the one just finished; `signed` is whether the player paid
   * for it on the signing card.
   */
  | {
      /** A league director's ask (GDD v1.41); the standout for keep-our-star. */
      kind: "directorAsk";
      turn: number;
      quarter: number;
      countryId: string;
      directorId: number;
      ask: DirectorAsk;
      standoutId: number | null;
    }
  | {
      /** A flagship deal partner proposed a rule change (GDD v1.41); the country is the seat. */
      kind: "ruleProposed";
      turn: number;
      quarter: number;
      countryId: string;
      dealId: number;
      partnerId: string;
      axis: AxisId;
      to: string;
    }
  | {
      /** The founding family's torch passed (GDD v1.40): `generation` is the new head's index. */
      /** A regular in the stands left at the age they do, and someone they know took over (GDD v1.61). */
      kind: "regularLeft";
      turn: number;
      quarter: number;
      countryId: string;
      farewell: Farewell;
    }
  | {
      kind: "familyHandoff";
      turn: number;
      quarter: number;
      countryId: string;
      generation: number;
    }
  | {
      /** Ticket prices changed at the seat (GDD v1.40); a raise turned `demoted` fans casual. */
      kind: "ticketsSet";
      turn: number;
      quarter: number;
      countryId: string;
      from: TicketStance;
      to: TicketStance;
      demoted: number;
    }
  | {
      /** A seat club moved to a bigger town at its owners' ask (GDD v1.41). */
      kind: "clubMoved";
      turn: number;
      quarter: number;
      countryId: string;
      clubId: number;
      from: string;
      to: string;
    }
  | {
      /** A director resigned after declines in a row (GDD v1.41). */
      kind: "directorResigned";
      turn: number;
      quarter: number;
      countryId: string;
      directorId: number;
    }
  | {
      /** A scandal-prone director's scandal (GDD v1.40): hardcore fans there turned casual. */
      kind: "directorScandal";
      turn: number;
      quarter: number;
      countryId: string;
      directorId: number;
      demoted: number;
    }
  | {
      kind: "talentJoined";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      clubId: number;
      signed: boolean;
    }
  /** A league of the player's took an Elite place or was given a year's notice (GDD v1.56). */
  | {
      kind: "eliteWon" | "eliteNotice";
      turn: number;
      quarter: number;
      countryId: string;
      rank: number | null;
    }
  /** It lost the place, and its best player may have left for another Elite league. */
  | {
      kind: "eliteLost";
      turn: number;
      quarter: number;
      countryId: string;
      rank: number | null;
      player: { name: string; toId: string } | null;
    }
  /** A young league went without the fund's support for the first quarter (GDD v1.53). */
  | { kind: "supportCut"; turn: number; quarter: number; countryId: string }
  /** The next World Championship was called off (GDD v1.53); the country is the seat's. */
  | {
      kind: "championshipCalledOff";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
    }
  /** The player founded the World Championship (GDD v1.37); the country is the seat's. */
  | { kind: "championshipFounded"; turn: number; quarter: number; countryId: string }
  /**
   * A World Championship host was chosen for the tournament after `season`: by the player
   * (`picked`), or the wealthiest bidder when nobody chose.
   */
  | {
      kind: "championshipHost";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      picked: boolean;
    }
  /** A World Championship was played (GDD v1.37): the country is the champion's. */
  | {
      kind: "championshipPlayed";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      hostId: string;
    }
  /** A players' agreement was signed at the flagship (GDD v1.39); the country is the seat. */
  | {
      kind: "agreementSigned";
      turn: number;
      quarter: number;
      countryId: string;
      /** The first season it covers. */
      season: number;
      terms: AgreementTerms;
      /** Proposed by the player (false: the union's ask, taken by End Turn). */
      proposed: boolean;
      /** The talks failed: a stoppage, then the union's ask on the shortest term. */
      stoppage: boolean;
    }
  /**
   * A flagship season lost to a stoppage (GDD v1.39), recorded when it would have started; the
   * country is the seat.
   */
  | { kind: "seasonLost"; turn: number; quarter: number; countryId: string; season: number }
  /** A legacy goal was met (GDD v1.38); the country is the anchor. */
  | { kind: "legacyGoal"; turn: number; quarter: number; countryId: string; goalId: LegacyGoalId }
  /** A player became the league's all-time top scorer. */
  | {
      kind: "scoringRecord";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
      scores: number;
    }
  /** The player dropped a backed star at full influence. */
  | {
      kind: "starDropped";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      playerId: number;
    }
  /**
   * A flagship deal's demand was broken (GDD v1.28): the deal ended, its remaining value lost, a
   * cash penalty paid by the league that signed it, and the partner shuns the sport.
   */
  | {
      kind: "dealBroken";
      turn: number;
      quarter: number;
      countryId: string;
      dealId: number;
      partnerId: string;
      slot: DealSlot;
      demand: DealDemand;
      penalty: number;
    }
  /**
   * A partner walked after its clause was missed too many seasons in a row (GDD v1.29): the rest
   * of the deal is lost, with no penalty and no shunning.
   */
  | {
      kind: "dealWalked";
      turn: number;
      quarter: number;
      countryId: string;
      dealId: number;
      partnerId: string;
      slot: DealSlot;
      clause: DealClause;
    }
  /** A flagship deal ran its term (GDD v1.28); its slot is open in the offseason. */
  | {
      kind: "dealEnded";
      turn: number;
      quarter: number;
      countryId: string;
      dealId: number;
      partnerId: string;
      slot: DealSlot;
    }
  /**
   * The commissioner's seat moved: by the player, home after a flagship folded, abroad from an
   * outlived birthplace (orphaned), or home from a seat league stepped down below Minor Pro
   * (lost, GDD v1.40).
   */
  | {
      kind: "seatMoved";
      turn: number;
      quarter: number;
      from: string;
      countryId: string;
      reason: "moved" | "returned" | "orphaned" | "lost";
    }
  /** A venue level opened (GDD v1.30); at the modernization level it betrayed famous grounds. */
  | {
      kind: "venueOpened";
      turn: number;
      quarter: number;
      countryId: string;
      level: number;
      modernized: boolean;
    }
  /** A youth program level opened (GDD v1.40). */
  | {
      kind: "youthOpened";
      turn: number;
      quarter: number;
      countryId: string;
      level: number;
    }
  /** A youth program lost a level (GDD v1.42): unpaid upkeep, or the league's tier fell. */
  | {
      kind: "youthLost";
      turn: number;
      quarter: number;
      countryId: string;
      level: number;
      reason: "upkeep" | "tier";
    }
  /** A flagship season's crowd set the league's attendance record (GDD v1.30). */
  | {
      kind: "recordCrowd";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      crowd: number;
      /** The ground credited: the final's host, else the champion's. */
      clubId: number;
      level: number;
    }
  /** A tradition was born from recorded facts (GDD v1.22). */
  | {
      kind: "traditionBorn";
      turn: number;
      quarter: number;
      countryId: string;
      traditionId: number;
      type: TraditionType;
    }
  /** A tradition was lost: faded, its league folded, broken by an amendment, or renamed. */
  | {
      kind: "traditionLost";
      turn: number;
      quarter: number;
      countryId: string;
      traditionId: number;
      type: TraditionType;
      reason: TraditionLossReason;
    }
  /** A lost tradition is back because its facts happened again (GDD v1.60). */
  | {
      kind: "traditionReturned";
      turn: number;
      quarter: number;
      countryId: string;
      traditionId: number;
      type: TraditionType;
    }
  /** A tradition story's chapter (GDD v1.60): it asks (no outcome), or what came of it. */
  | {
      kind: "traditionStory";
      turn: number;
      quarter: number;
      countryId: string;
      storyId: number;
      outcome: TraditionOutcome | null;
    }
  /** A chant gained its first follower abroad (GDD v1.31): the country now singing it. */
  | {
      kind: "chantSpread";
      turn: number;
      quarter: number;
      countryId: string;
      traditionId: number;
    }
  /** A Hall of Fame class was inducted at a flagship season's end (GDD v1.31). */
  | {
      kind: "hallOfFameClass";
      turn: number;
      quarter: number;
      countryId: string;
      season: number;
      inductees: number;
      /** The best player on the ballot left out (GDD v1.35), if any. */
      nearMissId: number | null;
      /** Builders inducted in the same class (GDD v1.40). */
      builders: number;
    }
  | {
      kind: "rivalRuleCopied";
      turn: number;
      quarter: number;
      countryId: string;
      sportId: string;
      axis: AxisId;
      from: string;
      to: string;
    };

export interface YearlySnapshot {
  year: number;
  /** Per country (content order), per sport (state order): casual, then hardcore. */
  fans: number[];
}

/**
 * How a campaign ended: an anchor collapse before the win, or the player retiring after it
 * (GDD v1.38). Winning is not an ending (see WinTrack). The country is the anchor.
 */
export interface GameOutcome {
  kind: "anchorCollapse" | "retired";
  turn: number;
  quarter: number;
  countryId: string;
}

/** The complete, serializable state of a campaign. Plain data only. */
// ---- Sport identity (GDD v1.18; src/sim/identity.ts) ----------------------------------------

/** The sport's terms: what a score, a match and a season are called (ids from content). */
export interface SportTerms {
  score: string;
  match: string;
  season: string;
}

/** A preset emblem: a shape, an icon and two colors, all ids from content. */
export interface Emblem {
  shape: string;
  icon: string;
  primary: string;
  secondary: string;
}

/** What the player chooses at setup. */
export interface IdentitySetup {
  sportName: string;
  /** The founder's given name and the family name (GDD v1.40). */
  founderName: string;
  familyName: string;
  /** A real place of the anchor (places.yaml) where the founding club is based. */
  foundingPlace: string;
  clubName: string;
  groundName: string;
  birthplace: string;
  ethos: string;
  terms: SportTerms;
  emblem: Emblem;
}

/** One head of the founding family (GDD v1.40). */
export interface FamilyHead {
  given: string;
  /** Daughters take the feminine family name where the language has one. */
  daughter: boolean;
  /** The quarter they took over, and the one they handed over (null while they lead). */
  tookOver: number;
  handedOver: number | null;
}

/** The founding family (GDD v1.40): the family name and its heads, the founder first. */
export interface FoundingFamily {
  name: string;
  heads: FamilyHead[];
}

/** The sport's identity in a campaign. The founding club's place and name live on the club. */
export interface SportIdentity {
  sportName: string;
  /** A flagship club at the anchor. */
  foundingClubId: number;
  groundName: string;
  birthplace: string;
  ethos: string;
  terms: SportTerms;
  emblem: Emblem;
  family: FoundingFamily;
}

// ---- Rules evolution (GDD v1.20; src/sim/rules.ts) -------------------------------------------

/** One amendment to the rulebook: a rule trait changed from one option to another. */
export interface Amendment {
  turn: number;
  /** The quarter it was made in (the rule's age counts from here). */
  quarter: number;
  year: number;
  axis: AxisId;
  from: string;
  to: string;
  jump: number;
  /** Hardcore fans who turned casual in protest. */
  demoted: number;
}

export interface RulesState {
  /** Every amendment made, oldest first. */
  amendments: Amendment[];
  /**
   * The last deal partner's rule proposal (GDD v1.41): the flagship season of its offseason, the
   * quarter it came, the deal, and whether its answer is still to be read.
   */
  proposal: { season: number; quarter: number; dealId: number; open: boolean } | null;
}

// ---- Culture (GDD v1.22; src/sim/culture.ts) -------------------------------------------------

export type TraditionLossReason =
  | "faded"
  | "folded"
  | "broken"
  | "renamed"
  | "lifted"
  | "sold"
  | "modernized";

/**
 * A tradition: born only from recorded facts, held by the player's fans in its follower countries
 * (home first). Name parts are facts: the clubs (derby: two; rite and venue: one), the star (star
 * legacy), or a name (the trophy's, given by the player; a rite's or national name's, from a pool).
 */
export interface Tradition {
  id: number;
  type: TraditionType;
  /** Its home country. */
  countryId: string;
  clubIds: number[];
  playerId: number | null;
  name: string | null;
  /** The flagship seasons whose facts made it, oldest first (empty for a national name). */
  seasons: number[];
  /** The rule traits it was born under: amendments away from them offend it. */
  rules: Partial<Record<AxisId, string>>;
  bornTurn: number;
  bornQuarter: number;
  /** 0–1. Renewed by new facts, decaying each year without one; lost at 0. */
  strength: number;
  /** The last in-game year a fact renewed it (its birth year at first). */
  renewedYear: number;
  /** Countries whose fans hold it, home first. Abroad they hold it at reach.followerShare. */
  followers: string[];
  /** With the hardcore fans who turned casual over it (GDD v1.60). */
  lost: { turn: number; quarter: number; reason: TraditionLossReason; fans: number } | null;
  /** When it was gone and came back (GDD v1.60), by quarter. */
  lapses: { from: number; to: number }[];
  /** What the player's answer makes of it while that holds. */
  mode: TraditionMode | null;
  brought: TraditionBrought;
}

/**
 * What a tradition has done so far, counted quarter by quarter (GDD v1.60), against the same quarters
 * without it: a derby's casual fans and money, the hardcore fans a ground kept, a chant won or a curse
 * cost. `now` is the season under way, `last` the one before.
 */
export interface TraditionBrought {
  fans: number;
  income: number;
  now: { fans: number; income: number };
  last: { fans: number; income: number };
}

/** A question a tradition's story asked, and what came of it (GDD v1.60; src/sim/tradition-stories.ts). */
export interface TraditionStory {
  id: number;
  traditionId: number;
  ask: TraditionAsk;
  /** When it was asked. */
  quarter: number;
  answer: TraditionAnswer | null;
  /** The season whose end brings the next chapter. */
  dueSeason: number | null;
  outcome: TraditionOutcome | null;
  /** The club it is about: the one falling, the cursed one, the ground's or the song's. */
  clubId: number;
  /** That club's place in the table, when asked and then when it ended. */
  place: number;
  /** What was paid, or offered, in cash. */
  cash: number;
  /** Fans won or lost by how it ended. */
  moved: number;
}

export interface TraditionStoriesState {
  nextId: number;
  /** The flagship season the last question was asked before: one a season. */
  askedSeason: number;
  /** Oldest first. */
  running: TraditionStory[];
  finished: TraditionStory[];
}

/** A "Stoke it" answer on the repeat-final card: one extra meeting toward a derby. */
export interface DerbyStoke {
  clubIds: number[];
  season: number;
}

export interface CultureState {
  /** Facts count from this flagship season on (no retroactive history for older saves). */
  startSeason: number;
  /** Landmarks before this index have been read. */
  landmarkCursor: number;
  /** The last in-game year whose decay and reach rolls have run. */
  year: number;
  /** Culture's own random stream (reach rolls), so the world's sequence never depends on it. */
  rng: number[];
  traditions: Tradition[];
  nextId: number;
  stokes: DerbyStoke[];
  /** The trophy the player may name for free (born on the champion card now open), or null. */
  naming: number | null;
}

/** One growth track's investment (GDD v1.44). Units are quarters of base Prestige income. */
export interface TrackState {
  /** Units invested in all. */
  units: number;
  /** Efficiency units: a unit counts `afterLastLevel` of one once the last level is open. */
  efficiency: number;
  /** Units toward the next level since the last one opened (held while a fork waits). */
  sinceLevel: number;
  /** The track's dial, a whole percent; every track's dials add up to 100. */
  dial: number;
  /** The fork the track waits on, its card offered and unanswered; null when none. */
  waiting: string | null;
}
export type GrowthState = Record<GrowthCategory, TrackState>;

export interface GameState {
  seed: number;
  /** Seeded generator state; part of the save so a resumed game rolls identically. */
  rng: number[];
  anchorCountryId: string;
  /** The player's sport genome (GDD Sport Genome). Identity axes never change. */
  genome: Genome;
  /** The turn the player is on. Starts at 1. */
  turn: number;
  /** Quarters simulated since the campaign began. */
  quarter: number;
  ppTier: number;
  tierTrack: TierTrack;
  /** Focus slots: the country each slot is on, or null if empty. */
  focus: (string | null)[];
  /** Growth levels open, in the order they opened (GDD v1.35, v1.44). Permanent. */
  growthNodes: string[];
  /** The growth tracks' investment and dials (GDD v1.44). */
  growth: GrowthState;
  win: WinTrack;
  /** Set once the campaign has ended; nothing may be played after that. */
  outcome: GameOutcome | null;
  /** The player's sport first, then rivals in content order, then the "other" bucket. */
  sports: SportState[];
  /** Rivals in content order (GameState.sports without the player and "other"). */
  rivals: RivalState[];
  /** Same order as World.countries. */
  countries: CountryState[];
  landmarks: Landmark[];
  yearly: YearlySnapshot[];
  events: EventState;
  seasonFormat: SeasonFormat;
  flagship: FlagshipState;
  /** The sport's name, founding club and ground, founding character, terms and emblem. */
  identity: SportIdentity;
  /** The rulebook's amendments (GDD v1.20). */
  rules: RulesState;
  /** Traditions and what makes them (GDD v1.22). */
  culture: CultureState;
  /** The Hall of Fame's inductees (GDD v1.31). */
  hallOfFame: HallOfFameState;
  /** Named standouts in leagues other than the flagship (GDD v1.37). */
  standouts: StandoutsState;
  /** The sport's World Championship: its founding, calendar and hosts (GDD v1.37). */
  worldChampionship: WorldChampionshipState;
  /** Legacy goals met so far, in the order they were met (GDD v1.38). */
  legacy: { done: { goalId: LegacyGoalId; turn: number; year: number }[] };
  /** The players' agreement at the flagship (GDD v1.39). */
  agreement: AgreementState;
  /** League directors in focus countries' leagues, and every past term (GDD v1.40). */
  directors: DirectorsState;
  /** Anchor resentment (GDD v1.40, tech plan 2.32). */
  resentment: ResentmentState;
  /** The federation fund (GDD v1.44, tech plan 2.35). */
  federation: FederationState;
  /** How the fund spends its income (GDD v1.53, tech plan 2.45). */
  budget: BudgetState;
  /** The Elite places of every sport (GDD v1.56, build plan 2.48). */
  elite: EliteState;
  /** Reversals running now (GDD v1.49, tech plan 2.40). */
  /** Rival sports' booms and slumps (GDD v1.57). */
  swings: SwingsState;
  reversals: ReversalsState;
  /** Personal stories, running and finished (GDD v1.49, tech plan 2.40 step 6). */
  lifeStories: LifeStoriesState;
  /** Stories about the flagship's stars, running and finished (GDD v1.59). */
  starStories: StarStoriesState;
  /** What the traditions' stories asked (GDD v1.60). */
  traditionStories: TraditionStoriesState;
  /** The regulars who speak for their markets (GDD v1.49, tech plan 2.40 step 7): no rule reads them. */
  fanVoices: FanVoicesState;
  /** How the founder has spent their time (GDD v1.54, src/sim/founder.ts). */
  founder: FounderState;
  /** Every rival's league in each country, countries then sports in order (GDD v1.50). */
  rivalLeagues: RivalLeague[];
  /** Rival sports' named stars and their honors (GDD v1.50 topic 3): no rule reads them. */
  rivalStars: RivalStarsState;
  /** Rival sports' traditions, living and lost (GDD v1.50 topic 4). */
  rivalTraditions: RivalTraditionsState;
  /** What the turn recap shows, and what the next one compares with (GDD v1.51): no rule reads it. */
  recap: RecapState;
  /** What moved first place, the last year's quarters, oldest first (build plan 2.54). */
  topFight: TopFightQuarter[];
}

/** The turn recap (GDD v1.51; src/sim/recap.ts). Lists are in content's country order. */
export interface TopFightQuarter {
  quarter: number;
  /** The rival with the biggest Fandom Score that quarter. */
  rivalId: string;
  causes: { id: TopFightCause; casual: number; hardcore: number; countries: string[] }[];
}

export interface RecapState {
  /** Landmarks already told. */
  landmarksRead: number;
  /** The player's fans in the world at the last recap. */
  fans: number;
  /** Each country's fandom level (config `fandomLevels`) and #1 sport at the last recap. */
  levels: number[];
  leaders: (string | null)[];
  /** The quarter each country's #1 sport last changed; null for never. */
  leaderChanged: (number | null)[];
  /** The last turn's recap; null before the first turn ends. */
  last: Recap | null;
}

export interface Recap {
  quarter: number;
  /** The change in the player's fans in the world since the recap before. */
  fansChange: number;
  counts: {
    ground: number;
    /** Countries where the player's sport became #1, and where a rival did. */
    taken: number;
    rivalLeads: number;
    following: number;
    league: number;
  };
  /** The most important first, at most `recap.maxMarks`; `hidden` counts the rest. */
  marks: RecapMark[];
  hidden: number;
}

export type RecapMarkKind = "ground" | "leader" | "following" | "league";

export interface RecapMark {
  kind: RecapMarkKind;
  countryId: string;
  reason:
    | "reversalStarted"
    | "reversalSpread"
    | "leagueSteppedDown"
    | "leagueFolded"
    | "levelLost"
    | "leaderChanged"
    | "firstFollowing"
    | "leagueFormed"
    | "leaguePromoted";
  /** The #1 sport before and now, for a leader mark. */
  fromId: string | null;
  toId: string | null;
  /** The tier a league moved to; null where none did. */
  tier: LeagueTierId | null;
  /** The card that tells its story; null for none. */
  eventId: number | null;
}

/** What made a rival tradition; "start" for the ones the campaign began with. */
export type RivalTraditionMoment = "start" | "home" | "legend" | "retook";

/** One rival tradition (GDD v1.50; src/sim/rival-traditions.ts). */
export interface RivalTradition {
  id: number;
  sportId: string;
  countryId: string;
  type: TraditionType;
  moment: RivalTraditionMoment;
  /** Its name; for a legend's, the family name it is called after. */
  name: string;
  /** Null for a starting one. */
  bornQuarter: number | null;
  /** The last time the same moment happened there again. */
  renewedQuarter: number | null;
  /** Its sport's most hardcore fans there since it began, read at each year's end. */
  peakHardcore: number;
  /** "faded": pushed out by a newer one. */
  lost: { quarter: number; reason: "collapse" | "fans" | "faded" } | null;
}

export interface RivalTraditionsState {
  nextId: number;
  list: RivalTradition[];
}

/** A rival sport's star (GDD v1.50; src/sim/rival-stars.ts): an invented person with a record. */
export interface RivalStar {
  id: number;
  sportId: string;
  countryId: string;
  name: string;
  bornYear: number;
  /** The year they became a star. */
  sinceYear: number;
  peakSkill: number;
  skill: number;
  finalSeason: boolean;
  /** World championships they were MVP of. */
  mvpYears: number[];
  /** Years they were their sport's Player of the Year. */
  awardYears: number[];
  /** The "once-in-a-generation star" reversals they are the star of. */
  reversalIds: number[];
  /** Their last year as a star; null while they play. */
  leftYear: number | null;
}

export interface RivalStarsState {
  /** Their own random stream. */
  rng: number[];
  nextId: number;
  active: RivalStar[];
  /** Everyone who has retired or faded away, in that order. */
  past: RivalStar[];
  /** Rival world championships with a winner on record, oldest first. */
  championships: {
    sportId: string;
    quarter: number;
    /** Null only in saves from before traditions were born from home wins. */
    hostId: string | null;
    championId: string;
    mvpId: number;
    /** Nobody knew the MVP before. */
    breakthrough: boolean;
    /** The final (GDD v1.52); absent in older saves. */
    final?: RivalFinal | undefined;
  }[];
}

/** A rival world championship's final (GDD v1.52; src/sim/rival-finals.ts): the champions' score first. */
export interface RivalFinal {
  runnerUpId: string;
  kind: FinalKind;
  score: [number, number];
}

/** One rival's league in one country (GDD v1.50; src/sim/rival-leagues.ts). */
export interface RivalLeague {
  countryId: string;
  sportId: string;
  tier: LeagueTierId;
  health: HealthLevel;
  /** Running cost per quarter: it follows income, quickly up and slowly down. */
  cost: number;
  cash: number;
  /** Quarters in a row its money has looked better than its health. */
  calmQuarters: number;
  /** The quarter it last turned Healthy, or last changed tier. */
  healthySince: number;
  /** Its best quarter's income, and when. */
  peakIncome: number;
  peakQuarter: number;
  /** Its last collapse, until it is back at `tier`, the highest it fell from; null for none. */
  fell: { tier: LeagueTierId; quarter: number } | null;
}

/** Fan stories (GDD v1.49; src/sim/fan-voices.ts). */
export interface FanVoicesState {
  /** Their own random stream. */
  rng: number[];
  /** One a country, in the order they were met; they stay while their market is quiet. */
  regulars: FanRegular[];
  /** The last bubble on the map: it shows in the turn that begins at this quarter. */
  bubble: { countryId: string; quarter: number } | null;
}

export interface FanRegular {
  countryId: string;
  name: string;
  /** A job id in config `fanVoices.jobs`. */
  job: string;
  place: string;
  ageWhenMet: number;
  metQuarter: number;
  /** The last quarter the player looked after the market. */
  tendedQuarter: number;
  mood: FanMood;
  moodQuarter: number;
  /** The last time they spoke on the map. */
  bubbleQuarter: number | null;
  /** The last thing that happened worth talking about, and what they remember (GDD v1.61). */
  news: FanNews | null;
  memories: readonly FanNews[];
  /** Who stood here before, if the player knew them. */
  before: { name: string; tie: FanTie } | null;
}

/** Something that happened, as a regular tells it (GDD v1.61, src/sim/fan-news.ts). */
export interface FanNews {
  topic: FanTopic;
  quarter: number;
  /** What it is about, where the topic needs it. */
  clubId: number | null;
  name: string | null;
  sportId: string | null;
  countryId: string | null;
}

/** The founder's moves (GDD v1.54). */
export interface FounderState {
  /** Their own random stream: the world's random sequence never depends on them. */
  rng: number[];
  moves: {
    offer: FounderOffer;
    quarter: number;
    /** When it comes back as a story; null when it never does or already has. */
    returnQuarter: number | null;
  }[];
  /** The sport has reached `founder.untilTier` once: no more offers. */
  over: boolean;
}

/** A running story about the flagship's stars (GDD v1.59; src/sim/star-stories.ts). */
export interface StarStory {
  id: number;
  kind: StarStoryKind;
  playerId: number;
  /**
   * The rival, the record's holder, the player who could be taught, or the star whose pay set the
   * price of a contract.
   */
  otherId: number | null;
  /** The star's club when it began. */
  clubId: number;
  /** The finished season it was first told after. */
  season: number;
  /** A rivalry the player sold asks twice. */
  stage: 1 | 2;
  answer: StarAnswer | null;
  /** The season whose end brings the next chapter. */
  dueSeason: number | null;
  outcome: StarOutcome | null;
  /** Rivalry: each star's scores. Record: the star's and the record. Decline: the best and the last. */
  from: number;
  to: number;
  /** Contract: the pay asked for, as a multiple of a new star's. */
  ask: number;
  /** Contract: the country, or the club, that would take them, or did. */
  toId: string | null;
  toClubId: number | null;
  /** Casual fans won or lost by how it ended. */
  moved: number;
}

export interface StarStoriesState {
  /** Their own random stream: the world's random sequence never depends on them. */
  rng: number[];
  nextId: number;
  /** Oldest first. */
  running: StarStory[];
  finished: StarStory[];
}

/** Personal stories (GDD v1.49; src/sim/life-stories.ts, story-turns.ts). */
export interface LifeStoriesState {
  /** Their own random stream: the world's random sequence never depends on them. */
  rng: number[];
  nextId: number;
  /** Oldest first. */
  running: LifeStory[];
  /** Finished lives, for the Almanac, in the order they ended. */
  finished: LifeStory[];
}

/**
 * What a story does once the person comes back: a rival's countermoves and surges in the country
 * are softer or stronger for years, a surge starts, better young players come from there, or
 * the flagship wins more casual fans there.
 */
export type LifeStoryEffect = "softens" | "strengthens" | "starts" | "youth" | "fans";

/** The recorded facts a story is told with; null where they do not apply. */
export interface LifeStoryFacts {
  /** A child of the family who grew up hearing the player went against them (GDD v1.61). */
  distant: boolean;
  /** A regular's job and the years the player has known them (GDD v1.61). */
  job: string | null;
  known: number | null;
  /** The player's hardcore fans when a director arrived and left. */
  hardcoreFrom: number | null;
  hardcoreTo: number | null;
  /** The person's age at the choice. */
  age: number | null;
  /** A player's career when last told. */
  seasons: number | null;
  scores: number | null;
  /** The head of the family whose child it is. */
  parent: string | null;
  /** A player's birthplace. */
  place: string | null;
  /** A child of the family, who may be its next head. */
  child: { given: string; daughter: boolean } | null;
}

/** A story's chapters; "again" asks a distant child a second time (GDD v1.61). */
export type StoryChapterId = "decision" | "again" | "return" | "end";

export interface LifeStory {
  id: number;
  kind: LifeStoryKind;
  name: string;
  /** Where it happens and where its effect falls. */
  countryId: string;
  /** The rival sport in it: the biggest there when it started. */
  sportId: string;
  /** The director's id, the player's, or the parent's place among the family's heads. */
  subjectId: number;
  beganQuarter: number;
  decidedQuarter: number;
  /** Null while the card waits. */
  choice: "kept" | "passed" | null;
  /** The quarter it comes back at the earliest (a player comes back once retired). */
  returnDue: number;
  returnedQuarter: number | null;
  endDue: number | null;
  endedQuarter: number | null;
  effect: LifeStoryEffect | null;
  /** When the effect stops; null for a surge started, which runs its own course. */
  effectUntil: number | null;
  /** On the rival's countermoves and surges in the country until then, softened or strengthened. */
  push: number | null;
  /** The flagship season whose opening day the child runs, and how many in a row. */
  openingSeason: number | null;
  openingDays: number;
  /** A distant child turned the first offer down: when they are asked again, and whether they were. */
  again: { quarter: number; asked: boolean } | null;
  facts: LifeStoryFacts;
}

/** Rival sports' booms and slumps (GDD v1.57; src/sim/swings.ts). */
export interface SwingsState {
  /** Their own random stream. */
  rng: number[];
  nextId: number;
  running: Swing[];
  /** Every sport's last finished one. */
  last: {
    sportId: string;
    countryId: string;
    boom: boolean;
    endQuarter: number;
    /** When it stopped building: its leagues' collapses count from here. */
    peakQuarter: number;
  }[];
  /** Causes told, with the quarter: none comes back soon. */
  told: { causeId: SwingCause; quarter: number }[];
  /** Countries a rival defends harder since the player went after it there. */
  grudges: { sportId: string; countryId: string; untilQuarter: number }[];
}

export interface Swing {
  id: number;
  causeId: SwingCause;
  sportId: string;
  boom: boolean;
  /** Where the story comes from; its continent is the home region. */
  countryId: string;
  startQuarter: number;
  /** Natural log of the conversion multiple at the height: at home, and everywhere else. */
  home: number;
  away: number;
  /** The player or legend it is about. */
  star: string | null;
  /** At the start: the sport's world fans and the countries with its Elite places. */
  fans: number;
  elite: string[];
  /** The country where the player went after it. */
  chasedIn: string | null;
}

/** Reversals (GDD v1.49): what takes ground from the player in a region for years. */
export interface ReversalsState {
  /** Their own random stream: the world's random sequence never depends on them. */
  rng: number[];
  nextId: number;
  /** Those running now, oldest first; a finished one is dropped (its landmarks stay). */
  running: Reversal[];
  /** The quarter the last one started or ended: each quiet year since makes one more likely. */
  quietSince: number;
  /** Rivals' championships since reversals began, with who hosted and who won, oldest first. */
  championships: ReversalChampionship[];
  /** What finished ones left where they started: the latest a country. */
  marks: ReversalMark[];
}

/** A rivalry (answered at the start) or a scar (let run), for good. */
export interface ReversalMark {
  countryId: string;
  kind: "rivalry" | "scar";
  sportId: string | null;
  quarter: number;
}

/** The player's answer to a reversal (src/sim/reversal-answers.ts). */
export interface ReversalAnswer {
  kind: ReversalAnswerKind;
  quarter: number;
  /** Given at the turning point. */
  late: boolean;
  /** The first flagship season a flagship or players answer takes; null for the others. */
  season: number | null;
  /** The stars a players answer sent. */
  playerIds: number[];
  /** The quarter the player pulled out, or null. */
  pulledOut: number | null;
}

/** One edition of a rival's championship: its host and finalists, drawn when it starts. */
export interface ReversalChampionship {
  sportId: string;
  quarter: number;
  hostId: string;
  championId: string;
  runnerUpId: string;
  /** The finalist from down the field; null when both were favorites. */
  underdogId: string | null;
}

export interface Reversal {
  id: number;
  /** A cause in config `reversals.causes`. */
  causeId: string;
  /** The rival it is about; null for a cause without one. */
  sportId: string | null;
  /** Where it started. */
  countryId: string;
  startQuarter: number;
  /** Its length as a share of the full curve's (GDD v1.57: a campaign's first ones are shorter). */
  pace: number;
  /** The neighbors it has spread to and when, in the order it reached them. */
  reached: { countryId: string; quarter: number }[];
  /** The player's answer, or null while it runs unanswered. */
  answer: ReversalAnswer | null;
}

/**
 * The federation fund (GDD v1.44): the sport's governing body's money, in the sim's cash unit.
 * `last` is what came in over the last turn played, by source (the ledger; reset as End Turn
 * starts).
 */
export interface FederationState {
  cash: number;
  last: FederationFlows;
}

/** How the fund orders countries for new leagues and for support (GDD v1.53). */
export const LEAGUE_ORDERS = ["cheapest", "fans", "value"] as const;
export type LeagueOrder = (typeof LEAGUE_ORDERS)[number];
/** The world program's levels, lowest first (GDD v1.53). */
export const PROGRAM_LEVELS = ["bare", "standard", "generous"] as const;
export type ProgramLevel = (typeof PROGRAM_LEVELS)[number];

/** A league's place at the top of its sport (GDD v1.56). On `notice` it has a year to recover. */
export interface ElitePlace {
  sportId: string;
  countryId: string;
  sinceYear: number;
  notice: boolean;
}

export interface EliteState {
  places: ElitePlace[];
}

/** The fund's budget (GDD v1.53): the player's choices and the money set aside. */
export interface BudgetState {
  order: LeagueOrder;
  /** Countries pinned to the top of the order, first pinned first. */
  pins: string[];
  program: ProgramLevel;
  /** The program level the last quarter paid for; null before the program opens. */
  programPaid: ProgramLevel | null;
  /** The last quarter could not pay for the level chosen; cleared when the player sets a level. */
  programShort: boolean;
  /** Set aside for the next World Championship and for new leagues, apart from the fund's cash. */
  championshipCash: number;
  leagueCash: number;
  /** Young leagues that went without support, and for how many quarters in a row. */
  unpaid: { countryId: string; quarters: number }[];
  /** Sent back to the leagues over the last turn (the savings limit). */
  returned: number;
}

export interface FederationFlows {
  /** Every league's dues: a share of its income. */
  dues: number;
  /** The fund's share of a World Championship played. */
  championship: number;
}

/**
 * Anchor resentment (GDD v1.40): the anchor's purists feeling abandoned, from 0 to 1.
 * `tendedQuarter` starts the neglect clock: the last quarter the anchor held a focus slot, or
 * the sport had no league abroad.
 */
export interface ResentmentState {
  value: number;
  tendedQuarter: number;
}

/** A league director serving now (GDD v1.40): in a focus country's league, never the seat's. */
export interface Director {
  id: number;
  name: string;
  countryId: string;
  /** A trait id in config `directors.traits`. */
  trait: string;
  /** The quarter the term began. */
  fromQuarter: number;
  tierOnArrival: LeagueTierId;
  /** Asks declined in a row (GDD v1.41); at `directors.patience` they resign. */
  declines: number;
  /** The player's hardcore fans in the country when the term began (the Builders wing). */
  hardcoreOnArrival: number;
}

/** Why a director's term ended. */
export type DirectorLeaving = "focus" | "replaced" | "league" | "seat" | "resigned";

/** A finished term, kept for the Builders wing (GDD v1.40). */
export interface DirectorTerm extends Director {
  toQuarter: number;
  /** The league's tier when the term ended; null if it had folded. */
  tierOnLeaving: LeagueTierId | null;
  /** The league's promotions during the term. */
  promotions: number;
  reason: DirectorLeaving;
  /** The player's hardcore fans in the country when the term ended. */
  hardcoreOnLeaving: number;
  /** The league's health when the term ended; null if it had folded. */
  healthOnLeaving: HealthLevel | null;
}

/** Someone who could replace a director, drawn when the offseason opens. */
export interface DirectorCandidate {
  name: string;
  trait: string;
}

export interface DirectorsState {
  /** The directors' own random stream: names, traits, candidates and scandals. */
  rng: number[];
  nextId: number;
  serving: Director[];
  /** Finished terms, oldest first. */
  past: DirectorTerm[];
  /** This offseason's candidates for each serving director's league; empty outside it. */
  candidates: { countryId: string; options: DirectorCandidate[] }[];
  /** The last ask, by director and the quarter it was asked, until its answer is read (v1.41). */
  openAsk: { directorId: number; quarter: number } | null;
  /** The flagship season of the offseason the last ask came in, so there is one an offseason. */
  askedSeason: number | null;
  /** Standouts the talent pull passes by this offseason (keep-our-star). */
  kept: number[];
  /** Leagues holding their money (hold-the-money): no payout, no promotion until endQuarter. */
  holds: { countryId: string; endQuarter: number }[];
  /** Flagship exhibitions (the exhibition ask): the broadcast reaches there until endQuarter. */
  exhibitions: { countryId: string; endQuarter: number }[];
}

export const MIN_WAGES = ["low", "standard", "high"] as const;
export type MinWage = (typeof MIN_WAGES)[number];

/** The levers of a players' agreement (GDD v1.39). */
export interface AgreementTerms {
  /** The players' share of the seat league's income, in whole percent. */
  share: number;
  /** Seasons it runs. */
  term: number;
  cap: boolean;
  minWage: MinWage;
}

export interface AgreementState {
  /** The talks' own random stream: one roll for each offer confirmed. */
  rng: number[];
  /** The agreement in force and the seasons it covers; null before the union forms. */
  current: (AgreementTerms & { fromSeason: number; throughSeason: number }) | null;
  /** The flagship season the last stoppage lost (GDD v1.39), if talks ever failed. */
  stoppageSeason: number | null;
}

/** The legacy goals (GDD v1.38), in the order the Almanac lists them. */
export const LEGACY_GOALS = LEGACY_GOAL_IDS;
export type LegacyGoalId = (typeof LEGACY_GOALS)[number];

/** Who shows a World Championship, and who sponsors it (GDD v1.58). */
export type BroadcasterKind = "pay" | "network" | "regional" | "public";
export type SponsorKind = "safe" | "screen" | "drama";

/** An offer on the table; asked for more, it was raised or has left. */
export interface ChampionshipOffer<K> {
  kind: K;
  asked: "raised" | "left" | null;
}

export interface ChampionshipOffers {
  broadcasters: ChampionshipOffer<BroadcasterKind>[];
  /** The continent a regional network reaches. */
  region: string;
  sponsors: ChampionshipOffer<SponsorKind>[];
  /** The country a `screen` sponsor wants in prime time. */
  sponsorCountryId: string;
}

/** The deals signed for a tournament, and the money in them. */
export interface ChampionshipDeals {
  broadcaster: { kind: BroadcasterKind; region: string | null; cash: number };
  sponsor: { kind: SponsorKind; countryId: string | null; cash: number } | null;
}

export interface WorldChampionshipState {
  /** The championship's own random stream (bids now, matches later). */
  rng: number[];
  /** Its name and when the player founded it; null until then. */
  founded: { name: string; turn: number; year: number } | null;
  /** The flagship season whose end the next tournament is played at; null until founded. */
  nextSeason: number | null;
  /** Countries bidding to host the next tournament, in the order drawn; empty once one is chosen. */
  bids: ChampionshipBid[];
  /** The next tournament's host, once chosen. */
  hostId: string | null;
  /** How many teams the next tournament takes, once its host is chosen (GDD v1.53). */
  size: number | null;
  /** How it starts, chosen with its host (GDD v1.58). */
  format: ChampionshipFormat | null;
  /** The next tournament's broadcasters and sponsors, on the table with its bids. */
  offers: ChampionshipOffers | null;
  /** Its deals, once signed with its host. */
  deals: ChampionshipDeals | null;
  /** The tournament being played, if one is. */
  live: LiveChampionship | null;
  /** Past tournaments, oldest first. */
  tournaments: ChampionshipTournament[];
  /** What past tournaments still do to fans where their teams came from. */
  lifts: ChampionshipLift[];
}

/** A country's offer to host (GDD v1.53): what its league would pay toward the bill. */
export interface ChampionshipBid {
  countryId: string;
  cash: number;
}

/** A national team as a tournament recorded it: its seed and the players it was built from. */
export interface ChampionshipTeam {
  countryId: string;
  /** 1 is the strongest team in the field. */
  seed: number;
  players: { playerId: number; name: string }[];
}

/** Straight knockout, or groups of four first (GDD v1.58). */
export type ChampionshipFormat = "knockout" | "groups";

export interface ChampionshipMatch {
  a: string;
  b: string;
  winner: string;
  score: [a: number, b: number];
  /** How it went (GDD v1.58): an upset is the winner's, seeded far below the loser. */
  kind: "upset" | "close" | "plain" | "oneSided";
  /** What prime time did to each side's casual fans, if it was shown there. */
  primeTime: [a: number, b: number] | null;
}

/** A group of four (GDD v1.58): best seed first, and once played, its matches and who went through. */
export interface ChampionshipGroup {
  teams: string[];
  matches: ChampionshipMatch[];
  /** The winner, then the runner-up; empty until played. */
  through: string[];
}

/** How a final went (GDD v1.58): the score after each part, each side's best scorer so far. */
export interface ChampionshipFinal {
  parts: {
    score: [a: number, b: number];
    leaders: [ChampionshipScorer | null, ChampionshipScorer | null];
  }[];
  /** Each score in order, for a low-scoring sport; empty for the rest. */
  goals: { side: 0 | 1; minute: number; name: string | null }[];
}

export interface ChampionshipScorer {
  name: string;
  scores: number;
}

/** A World Championship as far as it has been played. */
export interface ChampionshipDraw {
  /** The flagship season it followed. */
  season: number;
  year: number;
  hostId: string;
  format: ChampionshipFormat;
  deals: ChampionshipDeals;
  /** The field in seed order. */
  teams: ChampionshipTeam[];
  /** Empty for a straight knockout. */
  groups: ChampionshipGroup[];
  /** Each round's matches in bracket order, the first round first, the final last. */
  rounds: ChampionshipMatch[][];
}

/** A World Championship that was played (GDD v1.37): every match is kept. */
export interface ChampionshipTournament extends ChampionshipDraw {
  final: ChampionshipFinal;
  championId: string;
}

/** The tournament being played (GDD v1.58), from the offseason's opening until its final. */
export interface LiveChampionship {
  draw: ChampionshipDraw;
  /** Each team's strength when the field was drawn, in seed order. Never shown. */
  strengths: number[];
}

/** A tournament's effect on the player's fans in one country, until `endQuarter`. */
export interface ChampionshipLift {
  countryId: string;
  /** Multiplies casual conversion. */
  casual: number;
  /** Multiplies hardcore conversion (the host). */
  hardcore: number;
  endQuarter: number;
}

/**
 * A named standout of a Minor Pro or Professional league other than the flagship (GDD v1.37): a
 * person with a career curve and no club, matches or scores.
 */
export interface Standout {
  /** Unique within the campaign, from the same sequence as the flagship's players. */
  id: number;
  name: string;
  /** The league's country. */
  countryId: string;
  /** The country of birth, and one of its real places: elsewhere once they moved (GDD v1.56). */
  bornIn: string;
  birthplace: string;
  /** The flagship season the standout was born in, as for the flagship's players. */
  birthSeason: number;
  peakSkill: number;
  skill: number;
  /** Whether the season being played is their last. */
  finalSeason: boolean;
}

export interface StandoutsState {
  /** The standouts' own random stream, so the world's sequence never depends on them. */
  rng: number[];
  /** The flagship season the standouts were last aged into. */
  season: number;
  /** Everyone playing, in id order. */
  players: Standout[];
  /** Each season's Player of the Year, oldest first (GDD v1.37). */
  playersOfYear: PlayerOfYear[];
}

/**
 * A season's Player of the Year (GDD v1.37), kept by name: a standout leaves the state when they
 * retire. `clubId` is the flagship club of a flagship winner, null for a standout abroad.
 */
export interface PlayerOfYear {
  season: number;
  playerId: number;
  name: string;
  countryId: string;
  clubId: number | null;
}

/** The career facts a player's induction quotes, read from retained records (GDD v1.31). */
export interface InducteeFacts {
  starSeasons: number;
  titles: number;
  topScorerSeasons: number;
  /** Player of the Season awards (GDD v1.33). */
  awards: number;
  /** Whether they ever held the league's all-time scoring record. */
  record: boolean;
  /** Career scores. */
  scores: number;
  /** Career scores in units of each season's rule (scores ÷ scoreUnit), GDD v1.35. */
  careerUnits: number;
  /** Place among every flagship player by career units when the facts were read, 1 = first. */
  allTimeRank: number;
  /** World Championships won with their country while leading a flagship club (GDD v1.37). */
  worldTitles: number;
}

/** One Hall of Fame inductee: a player (GDD v1.35: the Hall is for people). */
export interface Inductee {
  id: number;
  /** The flagship season whose end inducted them (their class). */
  season: number;
  turn: number;
  quarter: number;
  /** Home: the player's birth country. */
  countryId: string;
  playerId: number;
  facts: InducteeFacts;
}

/** A player's standing on the ballot (GDD v1.35): classes they have been passed over in. */
export interface BallotEntry {
  playerId: number;
  classes: number;
}

/** A director's term as the Builders wing reads it (GDD v1.40). */
export interface BuilderFacts {
  tierOnArrival: LeagueTierId;
  tierOnLeaving: LeagueTierId;
  promotions: number;
  /** Whether the league reached Professional during the term. */
  reachedProfessional: boolean;
  hardcoreOnArrival: number;
  hardcoreOnLeaving: number;
  /** Quarters served. */
  quarters: number;
}

/** A Builders wing inductee: a league director, inducted once, plaque only (GDD v1.40). */
export interface BuilderInductee {
  directorId: number;
  name: string;
  countryId: string;
  trait: string;
  fromQuarter: number;
  toQuarter: number;
  /** The flagship season whose end inducted them (their class). */
  season: number;
  turn: number;
  quarter: number;
  facts: BuilderFacts;
}

export interface HallOfFameState {
  /** Only players retiring in this flagship season or later are eligible (no retroactive ones). */
  startSeason: number;
  inductees: Inductee[];
  nextId: number;
  /** Everyone passed over so far; at ballotClasses they are off the ballot for good. */
  ballots: BallotEntry[];
  /** The Builders wing (GDD v1.40), oldest class first. */
  builders: BuilderInductee[];
}

export interface CampaignSetup {
  seed: number;
  anchorCountryId: string;
  genome: Genome;
  /** Defaults to European. */
  seasonFormat?: SeasonFormat;
  /** Defaults to the identity generated from the seed (defaultIdentitySetup). */
  identity?: IdentitySetup;
}

/** Index of the player's sport in GameState.sports and CountryState.fans. */
export const PLAYER_INDEX = 0;
