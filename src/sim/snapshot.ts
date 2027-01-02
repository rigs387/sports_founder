import type { NodeEffect } from "../content";
import { focusCostFromExposure } from "./actions";
import { type AgreementSnapshot, agreementSnapshot } from "./agreement";
import { type BudgetSnapshot, budgetSnapshot } from "./budget";
import { offseasonOpen, turnLengthQuarters, turnsFor, yearOfQuarter } from "./calendar";
import { type CultureSnapshot, cultureSnapshot } from "./culture";
import { leagueIncomePerQuarter } from "./deals";
import { type DirectorsSnapshot, directorsSnapshot } from "./directors";
import { type EliteSnapshot, type EliteStanding, eliteSnapshot, eliteStandings } from "./elite";
import { briefIds, type EventSnapshot, eventSnapshots } from "./events";
import type { EventState } from "./events-state";
import {
  type FamilyHeadSnapshot,
  type FamilyViewSnapshot,
  familySnapshot,
  familyViewSnapshot,
} from "./family";
import { type FanVoiceSnapshot, fanVoicesSnapshot } from "./fan-voices";
import { fandomScore, localRank, type SportTotals, sportTotals } from "./fandom";
import { activeClubs, broadcastEffects, type FlagshipSnapshot, flagshipSnapshot } from "./flagship";
import { dominantRival, leverMultipliers, similarityEffect } from "./genome";
import {
  categoryUnlockTier,
  effectValue,
  efficiencyUnits,
  GROWTH_TRACKS,
  type GrowthFactors,
  growthFactors,
  growthNode,
  heldForTier,
  type LevelStatus,
  levelStatus,
  levelTier,
  nextLevel,
  trackLevels,
  trackOpen,
} from "./growth";
import { type HallSnapshot, hallSnapshot } from "./hall-of-fame";
import { type IdentitySnapshot, identitySnapshot } from "./identity";
import { lateIncomeFactor } from "./late-rewards";
import { bulkPromotable, type LeagueActions, leagueActions } from "./league-actions";
import { type LeagueCosts, leagueCosts, leagueReserve } from "./league-costs";
import { type LegacySnapshot, legacySnapshot } from "./legacy";
import {
  type FitReason,
  fitReasons,
  type LeagueTrouble,
  leagueTrouble,
  type SpreadSnapshot,
  spreadSnapshots,
} from "./lens-facts";
import { type LifeStorySnapshot, lifeStoriesSnapshot } from "./life-stories";
import { type NationalTeamSnapshot, nationalTeamSnapshots } from "./national-teams";
import { ppWeights, priceIncome, quarterPpIncome } from "./prices";
import { recapSnapshot } from "./recap";
import { type ResentmentSnapshot, resentmentSnapshot } from "./resentment";
import { type RetrospectiveSnapshot, retrospectiveSnapshot } from "./retrospective";
import { type ReversalSnapshot, reversalsSnapshot } from "./reversal-snapshot";
import { type RivalLeagueSnapshot, rivalLeagueSnapshots } from "./rival-leagues";
import {
  type RivalChampionshipSnapshot,
  type RivalLegendSnapshot,
  type RivalStarSnapshot,
  rivalChampionshipsSnapshot,
  rivalLegendsSnapshot,
  rivalStarsSnapshot,
} from "./rival-stars";
import { type RivalTraditionSnapshot, rivalTraditionsSnapshot } from "./rival-traditions";
import { type RulesSnapshot, rulesSnapshot } from "./rules";
import { shapeFactors } from "./shape";
import { computeExposure, outboundStrengths } from "./spread";
import {
  type CountrySportStanding,
  countryDirections,
  countryStandings,
  type Direction,
  leadingSport,
  type StandingsSnapshot,
  standingsSnapshot,
} from "./standings";
import { standoutsIn } from "./standouts";
import { type StoryBookSnapshot, storyBookSnapshot } from "./story-book";
import { grudgeUntil, type SwingSnapshot, swingLength, swingsSnapshot } from "./swings";
import { tierStatus } from "./tiers";
import { trackShares } from "./tracks";
import {
  type EscalationLevel,
  type FederationState,
  type GameOutcome,
  type GameState,
  type Genome,
  type GrowthCategory,
  type HealthLevel,
  LEAGUE_TIERS,
  type LeagueTierId,
  type PendingTierUp,
  PLAYER_INDEX,
  type PlayerOfYear,
  type Recap,
  type ReversalMark,
  type TimedCountermoveKind,
  type World,
} from "./types";
import { groundSize, matchCrowd, seasonMatchCrowd, seatedCrowd, venueCapacity } from "./venues";
import { countsTowardHold, holdTurns, standing } from "./win";
import { type ChampionshipSnapshot, championshipSnapshot } from "./world-championship";
import { type YouthRow, youthRows } from "./youth";

const QUARTERS_PER_YEAR = 4;

export interface LeagueSnapshot {
  actions: LeagueActions;
  tier: LeagueTierId;
  health: HealthLevel;
  cash: number;
  revenuePerQuarter: number;
  /** Every cost a quarter: running cost, payroll, star wages and venue upkeep. */
  runningCostPerQuarter: number;
  /** The cost lines (GDD v1.30): payroll and wages only at the seat. */
  costs: LeagueCosts;
  lastFlowPerQuarter: number | null;
  /** The cash it keeps (GDD v1.39); profit above it is paid out to the clubs. */
  reserve: number;
  /** What a quarter at today's income and costs would pay out to the clubs. */
  paidOutPerQuarter: number;
  /** What it pays the federation fund a quarter. */
  fund: { dues: number };
  /** Why it is in trouble or worth watching (GDD v1.48, the league health lens). */
  trouble: LeagueTrouble;
  /** The venue (GDD v1.30): capacity caps the gate only at the seat. */
  venue: {
    level: number;
    capacity: number;
    /** Hardcore fans seated now. */
    seated: number;
    building: { level: number; opensSeason: number } | null;
    record: number | null;
    /** What the screen shows (GDD v1.34): each club's ground, a game's crowd and a season's. */
    groundSize: number;
    matchCrowd: number;
    seasonAttendance: number;
    /** Hardcore fans with no seat: the cap on the gate. */
    turnedAway: number;
    /** The best crowd a game in this country's recorded seasons. */
    recordMatchCrowd: number | null;
  };
}

/** One country as the UI sees it: the player's standing there and why it is moving. */
export interface CountrySnapshot {
  countryId: string;
  population: number;
  /** The market's wealth level id (GDD v1.21): what its fans can spend on sport. */
  wealthLevel: string;
  /**
   * Every modeled sport's fans here, best first (GDD v1.35 standings), and which way each has gone
   * here over the direction window (GDD v1.47 topic 5.3; null until there are enough records).
   */
  sports: (CountrySportStanding & { change: number | null; direction: Direction | null })[];
  /** The player's place among the modeled sports here, 1 = first. */
  localRank: number;
  /** The sport leading here, if any has fans. */
  leaderSportId: string | null;
  /** The highest league tier the market can hold unless it has the seat (GDD v1.35). */
  maxTier: LeagueTierId;
  /**
   * The league's named standouts, best first (GDD v1.37): none at the seat or below Minor Pro.
   * Skill stays out of the snapshot; the order is all that shows.
   */
  standouts: StandoutSnapshot[];
  /**
   * Players born here who lead a flagship club abroad (GDD v1.37), by name: the broadcast reaches
   * further into their home while they play.
   */
  atFlagship: string[];
  casual: number;
  hardcore: number;
  fandomScore: number;
  /** Fandom Score ÷ population. */
  share: number;
  focused: boolean;
  /** Current PP price of assigning a slot here, computed from organic exposure. */
  focusCost: number;
  exposure: number;
  /** How the sport reaches the country and whom it feeds (GDD v1.48, the spread lens). */
  spread: SpreadSnapshot;
  /** The flagship broadcast's lift on media reach here, 0 where it does not air (GDD v1.27). */
  broadcastLift: number;
  /** Casual fans lost here each quarter to a Near-Collapse flagship's troubles (GDD v1.23). */
  broadcastRipple: number;
  affinity: number;
  /** What each rule adds to affinity here, largest first (GDD v1.48, the affinity lens). */
  fitReasons: FitReason[];
  accessibility: number;
  depth: number;
  /** Similarity to the country's dominant rival, 0–1. */
  rivalSimilarity: number;
  /**
   * The rival similarity reads here: the one with the most hardcore fans (GDD v1.45 topic 9 labels
   * it on the country card), or null where no rival has hardcore fans.
   */
  dominantRivalId: string | null;
  league: LeagueSnapshot | null;
  /** Each rival's escalation here and its countermoves in effect. Budgets stay hidden. */
  rivals: RivalDefenseSnapshot[];
  /** The rivals' leagues here (GDD v1.50 topic 2). */
  rivalLeagues: RivalLeagueSnapshot[];
  /** Where the player's league here stands among its sport's (GDD v1.56); null without one. */
  elite: EliteStanding | null;
}

/** What the map shows of one rival in one country (GDD Rival AI: budgets are hidden). */
export interface RivalDefenseSnapshot {
  sportId: string;
  level: EscalationLevel;
  countermoves: TimedCountermoveKind[];
  /** The rivals it is fighting here (GDD v1.47 topic 5.2): its escalated fronts' targets. */
  contesting: string[];
  /** Until when it defends harder since the player went after it in a slump (GDD v1.57). */
  grudgeUntil: number | null;
}

export interface TierTrackSnapshot {
  peakTier: number;
  /** An announced tier-up ("Approaching National Pastime"). */
  pendingTierUp: PendingTierUp | null;
  /** Turns at risk so far, and turns left before demotion; null when not at risk. */
  atRisk: { turnsBelowLine: number; turnsUntilDemotion: number } | null;
  slotsToDrop: number;
  next: { tier: number; scoreProgress: number; breadthProgress: number } | null;
}

/** The race for #1 (GDD Win condition). */
export interface WinSnapshot {
  /** The player's rank by global Fandom Score among modeled sports, 1 = first. */
  rank: number;
  /** The rival with the highest Fandom Score. */
  leadingRivalId: string | null;
  /** Consecutive turns ended at #1 at the required PP tier so far: the win hold. */
  turnsHeld: number;
  /** Turns the hold must last to win, and the PP tier it must be held at. */
  holdTurns: number;
  requiredTier: number;
  /** Whether this turn's standing counts toward the hold (#1 at the required tier). */
  holding: boolean;
  /** When the win landed, or null before it. Stays set if #1 is lost later. */
  won: { turn: number; quarter: number } | null;
}

/** One growth tree node as the UI sees it (GDD PP Growth Tree). No text: the UI names it. */
/**
 * What a level would do, in concrete terms (GDD v1.35): each country effect's value in the
 * player's top markets, and the flagship's club count and star places before and after.
 */
export interface GrowthPreview {
  /** Per top market: each effect's value there (0 for global effects), in effect order. */
  markets: { countryId: string; values: number[] }[];
  clubs: { from: number; to: number } | null;
  starPlaces: { from: number; to: number } | null;
}

/**
 * What the tracks have done so far (GDD v1.35): their factors in the player's top markets. The
 * sport's shape stays in the simulation (it carries flagship club parity, which stays hidden).
 */
export interface GrowthDone {
  markets: { countryId: string; factors: GrowthFactors }[];
}

export interface GrowthNodeSnapshot {
  nodeId: string;
  category: GrowthCategory;
  /** The level on its track, 1–12; a fork's sides share one. */
  level: number;
  /** The fork this node is a side of, if any. */
  forkId: string | null;
  /** Either of these opens this level (the fork before it). */
  requiresAny: string[];
  preview: GrowthPreview;
  /** How the level stands (GDD v1.44): open, excluded, next, waiting (a fork's card) or locked. */
  status: LevelStatus;
  /** The investment that opens it, in quarters of base Prestige income (GDD v1.44). */
  threshold: number;
  requires: string[];
  /** Fork siblings this node would lock out, or that lock it out. */
  forkSiblings: string[];
  /** Base modifiers; country conditions and stacking still apply in the simulation. */
  effects: NodeEffect[];
  unlockTier: number;
}

/** A growth track's investment (GDD v1.44). Units are quarters of base Prestige income. */
export interface TrackSnapshot {
  track: GrowthCategory;
  /** The dial, a whole percent; every track's add up to 100. */
  dial: number;
  /** The track's share of Prestige income now (0 while closed). */
  share: number;
  open: boolean;
  unlockTier: number;
  /** The PP tier the track waits for before its next level (GDD v1.54), or null. */
  heldForTier: number | null;
  units: number;
  levelsOpen: number;
  levels: number;
  /** Units toward the next level, and its threshold (null once every level is open). */
  sinceLevel: number;
  threshold: number | null;
  /** The next level's node ids (a fork's two sides), or null. */
  next: string[] | null;
  /** The fork the track waits on, and its card on the board (null when none). */
  waiting: string | null;
  forkEventId: number | null;
  /** Turns to the next level at today's income and dials, or null when nothing flows. */
  turnsToNext: number | null;
  /** Efficiency in units, and what it adds now (each effect at its full size). */
  efficiency: number;
  efficiencyEffects: NodeEffect[];
}

/** What the UI shows after a turn. Plain data, cheap to send across the worker boundary. */
export interface TurnSnapshot {
  seed: number;
  anchorCountryId: string;
  genome: Genome;
  turn: number;
  quarter: number;
  year: number;
  quarterOfYear: number;
  ppTier: number;
  turnLengthQuarters: number;
  /** PP earned a turn at today's fans, growth tree included, all invested (GDD v1.44). */
  ppIncomePerTurn: number;
  /** The growth tracks' investment, in content order (GDD v1.44). */
  growth: TrackSnapshot[];
  /** Bulk promotion (GDD v1.34): each tier some leagues could be promoted into now, and which. */
  bulkPromotions: { to: LeagueTierId; countryIds: string[] }[];
  /** Dollars per unit of the simulation's cash, for display only (GDD v1.34). */
  dollarsPerCash: number;
  /** The years direction is measured over (GDD v1.47 topic 5.3, config standings). */
  directionYears: number;
  /** The federation fund (GDD v1.44): its cash and what came in last turn, by source. */
  federation: FederationState & { duesShare: number };
  /** How the fund spends its income (GDD v1.53). */
  budget: BudgetSnapshot;
  offseasonOpen: boolean;
  tierTrack: TierTrackSnapshot;
  focus: (string | null)[];
  win: WinSnapshot;
  outcome: GameOutcome | null;
  sports: SportTotals[];
  /** Same order as content. */
  countries: CountrySnapshot[];
  /** Every growth level in content order, with its status and threshold. */
  growthNodes: GrowthNodeSnapshot[];
  /** What the growth tracks have done so far, in the player's top markets (GDD v1.35). */
  growthDone: GrowthDone;
  /** The player's sport against the rival sports (GDD v1.35). */
  standings: StandingsSnapshot;
  /** Rival sports booming or slumping now (GDD v1.57), how long one lasts and how long a rival resents. */
  swings: SwingSnapshot[];
  swingYears: number;
  swingGrudgeYears: number;
  /** The reversals running, and what finished ones left (GDD v1.49). */
  reversals: ReversalSnapshot[];
  reversalMarks: ReversalMark[];
  /** Personal stories, finished then running (GDD v1.49, step 6). */
  lifeStories: LifeStorySnapshot[];
  /** The regulars who speak for their markets now (GDD v1.49, step 7). */
  fanVoices: FanVoiceSnapshot[];
  /** Rival sports' stars playing now (GDD v1.50 topic 3), by sport, the most honored first. */
  rivalStars: RivalStarSnapshot[];
  /** Their retired legends, the latest first, and each rival world championship's MVPs. */
  rivalLegends: RivalLegendSnapshot[];
  rivalChampionships: RivalChampionshipSnapshot[];
  /** Rival sports' traditions, living and lost (GDD v1.50 topic 4), oldest first. */
  rivalTraditions: RivalTraditionSnapshot[];
  /** What the map plays back after a turn (GDD v1.51); null before the first turn ends. */
  recap: Recap | null;
  landmarkCount: number;
  events: EventSnapshot[];
  eventHistory: EventState["history"];
  /** This turn's small stories no mark on the map tells (GDD v1.51), in the history. */
  newsInBrief: number[];
  eventModifiers: EventState["modifiers"];
  /** The league the player runs as commissioner (GDD v1.11, v1.14). */
  flagship: FlagshipSnapshot;
  /** The flagship's Elite place, or how far it is from one (GDD v1.56). */
  elite: EliteSnapshot;
  /** The sport's name, founding club and ground, character, terms and emblem (GDD v1.18). */
  identity: IdentitySnapshot;
  /** The rule traits, their amendment options with price, backlash and hints (GDD v1.20). */
  rules: RulesSnapshot;
  /** Traditions, the trophy's name and rivals' flavor traditions (GDD v1.22). */
  culture: CultureSnapshot;
  /** The Hall of Fame and the Almanac's records (GDD v1.31). */
  hallOfFame: HallSnapshot;
  /**
   * The founding family (GDD v1.40): every head, the founder first, the current head last; those
   * who handed over are the Hall's Family wing.
   */
  family: FamilyHeadSnapshot[];
  /** The relative who is not in charge, and how often the player went against them (GDD v1.61). */
  familyView: FamilyViewSnapshot;
  /**
   * Youth programs (GDD v1.40): the seat, focus countries, then programs kept after focus left.
   * Skill never appears here.
   */
  youth: YouthRow[];
  /** Each season's Player of the Year, oldest first (GDD v1.37); empty until standouts exist. */
  playersOfYear: PlayerOfYear[];
  /** Every national team that could be fielded now, strongest first (GDD v1.37). */
  nationalTeams: NationalTeamSnapshot[];
  /** The World Championship: founding, the next tournament, bids and hosts (GDD v1.37). */
  worldChampionship: ChampionshipSnapshot;
  /** The legacy goals: progress on each, and when it was met (GDD v1.38). */
  legacy: LegacySnapshot;
  /** The players' agreement and, while talks are open, the union's read of every offer. */
  agreement: AgreementSnapshot;
  /** League directors serving, past terms, and this offseason's candidates (GDD v1.40). */
  directors: DirectorsSnapshot;
  /** Anchor resentment and its reasons (GDD v1.40), shown on the anchor's country card. */
  resentment: ResentmentSnapshot;
  /** Whether the player may retire now: after the win, while the campaign runs (GDD v1.38). */
  canRetire: boolean;
  /** What a retired campaign looks back on (GDD v1.38); null until the player retires. */
  retrospective: RetrospectiveSnapshot | null;
  /** The Your Sport page's story, in chapters (GDD v1.63). */
  storyBook: StoryBookSnapshot;
}

/** Attendance and max capacity as the venue card shows them (GDD v1.34). */
function venueDisplay(
  state: GameState,
  world: World,
  index: number,
  level: number,
  hardcore: number,
) {
  const countryId = world.countries[index]?.id;
  const clubs = state.flagship.clubs.filter((c) => c.active && c.countryId === countryId).length;
  const seated = seatedCrowd(world, index, level, hardcore);
  const crowd = matchCrowd(world, index, level, seated, Math.max(1, clubs));
  // A season is a double round robin: every club hosts every other once.
  const games = clubs * Math.max(0, clubs - 1);
  let record: number | null = null;
  for (const season of state.flagship.seasons) {
    if (season.countryId !== countryId) continue;
    const drew = seasonMatchCrowd(state, world, season);
    if (drew !== null && (record === null || drew > record)) record = drew;
  }
  return {
    groundSize: groundSize(world, level),
    matchCrowd: crowd,
    seasonAttendance: crowd * games,
    turnedAway: Math.max(0, hardcore - venueCapacity(world, index, level)),
    recordMatchCrowd: record,
  };
}

/** The player's top markets by Fandom Score, the ones previews are read in. */
function topMarkets(state: GameState, world: World, count = 3): number[] {
  const { casualWeight } = world.config.fandomScore;
  return state.countries
    .map((country, index) => {
      const fans = country.fans[PLAYER_INDEX];
      return { index, score: fans ? fandomScore(fans.casual, fans.hardcore, casualWeight) : 0 };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count)
    .map((entry) => entry.index);
}

/** What the growth tracks have done so far (GDD v1.35). */
export function growthDone(state: GameState, world: World): GrowthDone {
  const factors = growthFactors(world, state);
  return {
    markets: topMarkets(state, world).map((index) => ({
      countryId: world.countries[index]?.id ?? "",
      factors: factors[index] ?? growthFactors(world, [])[0] ?? ({} as GrowthFactors),
    })),
  };
}

export function growthNodeSnapshots(state: GameState, world: World): GrowthNodeSnapshot[] {
  const top = topMarkets(state, world);
  const seat = state.countries.find((c) => c.countryId === state.flagship.countryId)?.league;
  const now = shapeFactors(world, state);
  return world.growthTree.nodes.map((node): GrowthNodeSnapshot => {
    const fork = world.growthTree.forks.find((candidate) => candidate.nodes.includes(node.id));
    // Only a level that moves the club count or star places needs its shape after.
    const discreteEffect = node.effects.some(
      (e) => e.type === "flagshipClubs" || e.type === "starPlaces",
    );
    const after = discreteEffect
      ? shapeFactors(world, [...state.growthNodes.filter((id) => id !== node.id), node.id])
      : now;
    const discrete = (base: number, from: number, to: number, extra = false) => {
      const before = extra ? base + Math.round(from - 1) : Math.round(base * from);
      const next = extra ? base + Math.round(to - 1) : Math.round(base * to);
      return before === next ? null : { from: before, to: next };
    };
    const preview: GrowthPreview = {
      markets: top.map((index) => ({
        countryId: world.countries[index]?.id ?? "",
        values: node.effects.map((effect) =>
          world.derived[index] ? effectValue(effect, world.derived[index]) : 0,
        ),
      })),
      clubs: seat
        ? discrete(world.config.flagship.clubs[seat.tier], now.flagshipClubs, after.flagshipClubs)
        : null,
      starPlaces: seat
        ? discrete(
            world.config.flagship.stars.places[seat.tier],
            now.starPlaces,
            after.starPlaces,
            true,
          )
        : null,
    };
    return {
      nodeId: node.id,
      category: node.category,
      level: node.level,
      forkId: fork?.id ?? null,
      requiresAny: [...node.requiresAny],
      preview,
      status: levelStatus(state, world, node.id),
      threshold: node.quarters,
      requires: [...node.requires],
      forkSiblings: fork ? fork.nodes.filter((id) => id !== node.id) : [],
      effects: node.effects,
      unlockTier: Math.max(
        levelTier(world, node.level),
        categoryUnlockTier(world, node.category) ?? 1,
      ),
    };
  });
}

/** The tracks' investment, levels and efficiency (GDD v1.44). */
export function trackSnapshots(state: GameState, world: World): TrackSnapshot[] {
  const shares = trackShares(state, world);
  const unitsPerTurn =
    (quarterPpIncome(state.countries, growthFactors(world, state), world.config, ppWeights(world)) *
      lateIncomeFactor(state, world) *
      turnLengthQuarters(state.ppTier, world.config)) /
    priceIncome(state, world);
  const units = efficiencyUnits(world, state);
  return GROWTH_TRACKS.map((track): TrackSnapshot => {
    const here = state.growth[track];
    const next = nextLevel(state, world, track);
    const first = next?.[0];
    const threshold = first ? growthNode(world, first).quarters : null;
    const flow = unitsPerTurn * shares[track];
    const levels = trackLevels(world, track);
    return {
      track,
      dial: here.dial,
      share: shares[track],
      open: trackOpen(state, world, track),
      unlockTier: categoryUnlockTier(world, track) ?? 1,
      heldForTier: heldForTier(state, world, track),
      units: here.units,
      levelsOpen: levels.filter((ids) => ids.some((id) => state.growthNodes.includes(id))).length,
      levels: levels.length,
      sinceLevel: here.sinceLevel,
      threshold,
      next,
      waiting: here.waiting,
      forkEventId:
        state.events.pending.find((event) => event.facts.growth?.forkId === here.waiting)?.id ??
        null,
      turnsToNext:
        threshold === null ||
        here.waiting !== null ||
        heldForTier(state, world, track) !== null ||
        flow <= 0
          ? null
          : Math.max(0, threshold - here.sinceLevel) / flow,
      efficiency: here.efficiency,
      efficiencyEffects: (world.growthTree.efficiency.tracks[track] ?? []).map((effect) => ({
        ...effect,
        amount: effect.amount * units[track],
      })),
    };
  });
}

/** A league standout as the UI names them: recorded facts only. */
export interface StandoutSnapshot {
  playerId: number;
  name: string;
  birthplace: string;
  age: number;
  finalSeason: boolean;
}

export function snapshot(state: GameState, world: World): TurnSnapshot {
  const exposure = computeExposure(state, world);
  const spread = spreadSnapshots(world, outboundStrengths(state, world), exposure);
  const broadcast = broadcastEffects(state, world);
  const { casualWeight } = world.config.fandomScore;
  const shape = shapeFactors(world, state);
  // Leading players of the seat's active clubs who were born in another market (GDD v1.37).
  const seatClubs = new Set(activeClubs(state.flagship).map((club) => club.id));
  const abroad = state.flagship.players.filter(
    (player) =>
      player.retiredSeason === null &&
      seatClubs.has(player.clubId) &&
      player.countryId !== state.flagship.countryId,
  );
  const rivalLeagues = rivalLeagueSnapshots(state, world);
  const elite = eliteStandings(state, world);
  const countries = state.countries.map((countryState, index): CountrySnapshot => {
    const country = world.countries[index];
    const fans = countryState.fans[PLAYER_INDEX];
    if (!country || !fans) throw new Error(`Country #${index} is missing from content or state`);
    const levers = leverMultipliers(world, state.genome, index, shape.climateFit);
    const score = fandomScore(fans.casual, fans.hardcore, casualWeight);
    const directions = countryDirections(state, world, index);
    const league = countryState.league;
    const costs = leagueCosts(state, world, index);
    const income = leagueIncomePerQuarter(state, world, index);
    const reserve = leagueReserve(state, world, index);
    const paidOut = league
      ? Math.max(0, Math.min(income - costs.total, league.cash + income - costs.total - reserve))
      : 0;
    return {
      countryId: country.id,
      population: country.population,
      wealthLevel:
        world.config.wealthLevels.levels[world.derived[index]?.wealthLevel ?? 0]?.id ?? "",
      maxTier: world.derived[index]?.maxTier ?? "professional",
      standouts: standoutsIn(state, country.id).map((player) => ({
        playerId: player.id,
        name: player.name,
        birthplace: player.birthplace,
        age: state.flagship.season - player.birthSeason,
        finalSeason: player.finalSeason,
      })),
      atFlagship: abroad.filter((player) => player.countryId === country.id).map((p) => p.name),
      sports: countryStandings(state, world, index).map((sport) => ({
        ...sport,
        change: directions[sport.sportId]?.change ?? null,
        direction: directions[sport.sportId]?.direction ?? null,
      })),
      localRank: localRank(state, world, index),
      leaderSportId: leadingSport(state, world, index),
      casual: fans.casual,
      hardcore: fans.hardcore,
      fandomScore: score,
      share: score / country.population,
      focused: exposure[index]?.focused ?? false,
      focusCost: focusCostFromExposure(exposure[index]?.organic ?? 0, state, world, index),
      exposure: exposure[index]?.total ?? 0,
      spread: spread[index] as SpreadSnapshot,
      broadcastLift: broadcast.boost * (broadcast.reach.get(index) ?? 0),
      broadcastRipple: broadcast.ripple.get(index) ?? 0,
      affinity: levers.affinity,
      fitReasons: fitReasons(state, world, index, shape.climateFit),
      accessibility: levers.accessibility,
      depth: levers.depth,
      rivalSimilarity: similarityEffect(
        world,
        state.genome,
        countryState,
        state.sports,
        country.population,
        state.rivals,
      ).similarity,
      dominantRivalId:
        state.sports[dominantRival(countryState, state.sports, country.population).sportIndex]
          ?.id ?? null,
      league: league
        ? {
            tier: league.tier,
            actions: leagueActions(state, world, index) as LeagueActions,
            health: league.health,
            cash: league.cash,
            revenuePerQuarter: income,
            runningCostPerQuarter: costs.total,
            costs,
            lastFlowPerQuarter: league.lastFlowPerQuarter,
            reserve,
            paidOutPerQuarter: paidOut,
            fund: { dues: costs.dues },
            trouble: leagueTrouble(state, world, country.id, league, income - costs.total),
            venue: {
              level: league.venue.level,
              capacity: venueCapacity(world, index, league.venue.level),
              seated: seatedCrowd(world, index, league.venue.level, fans.hardcore),
              building: league.venue.building,
              record: league.venue.record,
              ...venueDisplay(state, world, index, league.venue.level, fans.hardcore),
            },
          }
        : null,
      rivals: countryState.defense.map((front) => ({
        sportId: front.sportId,
        level: front.level,
        countermoves: countryState.countermoves
          .filter((move) => move.sportId === front.sportId)
          .map((move) => move.kind),
        grudgeUntil: grudgeUntil(state, world, country.id, front.sportId),
        contesting: countryState.contests
          .filter((contest) => contest.sportId === front.sportId && contest.level !== "none")
          .map((contest) => contest.targetId),
      })),
      rivalLeagues: rivalLeagues[index] ?? [],
      elite: elite[index] ?? null,
    };
  });
  const track = state.tierTrack;
  const { demotionQuarters } = world.config.tierTrack;
  return {
    seed: state.seed,
    events: eventSnapshots(state, world),
    eventHistory: state.events.history,
    newsInBrief: briefIds(state, world),
    eventModifiers: state.events.modifiers,
    anchorCountryId: state.anchorCountryId,
    genome: state.genome,
    turn: state.turn,
    quarter: state.quarter,
    year: yearOfQuarter(state.quarter, world.config),
    quarterOfYear: (state.quarter % QUARTERS_PER_YEAR) + 1,
    ppTier: state.ppTier,
    turnLengthQuarters: turnLengthQuarters(state.ppTier, world.config),
    dollarsPerCash: world.config.money.dollarsPerCash,
    directionYears: world.config.standings.directionYears,
    federation: { ...state.federation, duesShare: world.config.federation.duesShare },
    budget: budgetSnapshot(state, world),
    bulkPromotions: offseasonOpen(state)
      ? LEAGUE_TIERS.slice(1)
          .map((to) => ({ to, countryIds: bulkPromotable(state, world, to) }))
          .filter((entry) => entry.countryIds.length > 0)
      : [],
    ppIncomePerTurn:
      quarterPpIncome(
        state.countries,
        growthFactors(world, state),
        world.config,
        ppWeights(world),
      ) *
      lateIncomeFactor(state, world) *
      turnLengthQuarters(state.ppTier, world.config),
    growth: trackSnapshots(state, world),
    offseasonOpen: offseasonOpen(state),
    tierTrack: {
      peakTier: track.peakTier,
      pendingTierUp: track.pendingTierUp,
      atRisk:
        track.turnsBelowLine > 0
          ? {
              turnsBelowLine: track.turnsBelowLine,
              turnsUntilDemotion:
                turnsFor(demotionQuarters, state.ppTier, world.config) - track.turnsBelowLine,
            }
          : null,
      slotsToDrop: track.slotsToDrop,
      next: tierStatus(state, world).next,
    },
    focus: [...state.focus],
    win: (() => {
      const { rank, leadingRivalId } = standing(state, world);
      return {
        rank,
        leadingRivalId,
        turnsHeld: state.win.turnsHeld,
        holdTurns: holdTurns(state, world),
        requiredTier: world.config.win.requiredTier,
        holding: countsTowardHold(rank, state.ppTier, world),
        won: state.win.won,
      };
    })(),
    outcome: state.outcome,
    sports: sportTotals(state, world),
    countries,
    growthNodes: growthNodeSnapshots(state, world),
    growthDone: growthDone(state, world),
    standings: standingsSnapshot(state, world),
    swings: swingsSnapshot(state, world),
    swingYears: swingLength(world.config) / QUARTERS_PER_YEAR,
    swingGrudgeYears: world.config.swings.grudge.quarters / QUARTERS_PER_YEAR,
    reversals: reversalsSnapshot(state, world),
    reversalMarks: state.reversals.marks.map((mark) => ({ ...mark })),
    lifeStories: lifeStoriesSnapshot(state, world),
    fanVoices: fanVoicesSnapshot(state, world),
    rivalStars: rivalStarsSnapshot(state, world),
    rivalLegends: rivalLegendsSnapshot(state, world),
    rivalChampionships: rivalChampionshipsSnapshot(state, world),
    rivalTraditions: rivalTraditionsSnapshot(state, world),
    recap: recapSnapshot(state),
    landmarkCount: state.landmarks.length,
    flagship: flagshipSnapshot(state, world),
    identity: identitySnapshot(state, world),
    rules: rulesSnapshot(state, world),
    culture: cultureSnapshot(state, world, offseasonOpen(state)),
    hallOfFame: hallSnapshot(state, world),
    family: familySnapshot(state, world),
    familyView: familyViewSnapshot(state, world),
    youth: youthRows(state, world),
    playersOfYear: state.standouts.playersOfYear,
    nationalTeams: nationalTeamSnapshots(state, world),
    worldChampionship: championshipSnapshot(state, world),
    legacy: legacySnapshot(state, world),
    elite: eliteSnapshot(state, world),
    agreement: agreementSnapshot(state, world),
    directors: directorsSnapshot(state, world),
    resentment: resentmentSnapshot(state, world),
    canRetire: state.outcome === null && state.win.won !== null,
    retrospective: retrospectiveSnapshot(state, world),
    storyBook: storyBookSnapshot(state, world),
  };
}
