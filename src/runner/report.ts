import {
  AXIS_IDS,
  type AxisId,
  COUNTERMOVES,
  type CountermoveKind,
  type EscalationLevel,
  GENOME_AXES,
  type Genome,
  LEAGUE_TIERS,
  type LeagueTierId,
  SPEND_LEVELS,
  type SpendLevel,
  TRADITION_TYPES,
} from "../content";
import { type HealthLevel, MIN_WAGES, type MinWage, type SportTotals } from "../sim";
import type { DriftFacts } from "./drift-facts";
import type { BotId } from "./policy";
import type { ReversalFacts, ReversalTally, storyTally } from "./reversal-facts";
import type { RivalLeagueTally } from "./rival-league-facts";
import type { RivalStarTally } from "./rival-star-facts";
import type { RivalTraditionTally } from "./rival-tradition-facts";
import type { StarTally } from "./star-story-facts";
import type { SwingTally } from "./swing-facts";
import type { TraditionTally } from "./tradition-facts";
import type { WindowTally } from "./window-facts";

/** Turns at which PP banked and spent are sampled for the growth tree report. */
export const GROWTH_TIMELINE_TURNS = [10, 20, 50, 100, 150, 200];

/** A value with the country and turn where it was seen. */
export interface WhereAndWhen {
  value: number;
  countryId: string;
  turn: number;
}

/** What one rival did and how it held up over a campaign (GDD Rival AI; tech plan 2.1). */
/**
 * The combined-defense watch (GDD v1.45 topic 8): the most countermoves (reclaim and the timed
 * ones; rule copying is not aimed at a country) bought in one country in one quarter, across
 * all rivals, and how many rivals bought them. The first such peak in the campaign.
 */
export interface CombinedDefensePeak {
  countermoves: number;
  rivals: number;
  countryId: string;
  turn: number;
  quarter: number;
}

export interface RivalCampaignReport {
  sportId: string;
  budgetSpent: number;
  budgetLeft: number;
  escalations: number;
  deescalations: number;
  countermoves: Record<CountermoveKind, number>;
  countermovesTotal: number;
  /** Against other rivals (GDD v1.47 topic 2): its fronts' escalations and its countermoves. */
  contestEscalations: number;
  contestCountermoves: number;
  /** Countermoves other rivals bought against it. */
  contestTargeted: number;
  /** Genome axes that differ from the rival's content genome at the end (rule copying). */
  finalGenomeChanges: number;
  peakAnchorLevel: EscalationLevel;
  anchorHardcoreShareStart: number;
  anchorHardcoreShareEnd: number;
  /** Lowest hardcore share of any country's population, observed after every turn. */
  lowestHardcoreShare: WhereAndWhen;
  /** Lowest hardcore count relative to the rival's starting count in that country. */
  lowestRetained: WhereAndWhen;
  lowestGlobalHardcoreShare: number;
  /** Countries where the rival's hardcore fans reached zero. */
  eliminatedFrom: string[];
}

export interface CampaignResult {
  /** The world without the player, for the drift check (the `none` bot only; null otherwise). */
  drift: DriftFacts | null;
  /** The region of a forced reversal (CampaignPlan.reversal only; null otherwise). */
  reversal: ReversalFacts | null;
  /** Every reversal the campaign saw (GDD v1.49). */
  reversals: ReversalTally;
  /** The personal stories it told (GDD v1.49, step 6). */
  stories: ReturnType<typeof storyTally>;
  /** Rivals' leagues: troubles, collapses and returns (GDD v1.50). */
  rivalLeagues: RivalLeagueTally;
  /** Rival sports' stars and their honors (GDD v1.50 topic 3). */
  /** Rivals' booms and slumps (GDD v1.57). */
  swings: SwingTally;
  starStories: StarTally;
  traditionStories: TraditionTally;
  rivalStars: RivalStarTally;
  /** Rival sports' traditions, born and lost (GDD v1.50 topic 4). */
  rivalTraditions: RivalTraditionTally;
  /** What opened over the map after each turn, and the marks on it (GDD v1.51). */
  windows: WindowTally;
  seed: number;
  anchorCountryId: string;
  genome: Genome;
  genomeLabel: string;
  bot: BotId;
  /** Turns actually played (fewer than planned if the campaign ended). */
  turnsPlayed: number;
  quartersElapsed: number;
  finalYear: number;
  /** The anchor league collapsed and the campaign ended. */
  collapsed: boolean;
  collapseTurn: number | null;
  /** Quarters elapsed when it collapsed (early collapses are judged in quarters, GDD v1.45). */
  collapseQuarter: number | null;
  /** The first turn that ended with the player's sport #1 by global Fandom Score. */
  firstTopTurn: number | null;
  /** The turn the win landed (GDD Win condition), and in-game years elapsed by then. */
  wonTurn: number | null;
  wonYears: number | null;
  /** Longest win hold: consecutive turns ended at #1 at the win's required PP tier. */
  longestTopStreak: number;
  /** Times the player's sport fell from #1. */
  rankOneLosses: number;
  /** The player's sport fell from #1 at least once before the win (or with no win): the hold was contested. */
  rankOneLostBeforeWin: boolean;
  /** Turns from the win to the first fall from #1 after it; null with no win or no fall. */
  firstLossAfterWin: number | null;
  /** Turns played after the win, and the share of them ended at #1 (null when none). */
  afterWinTurns: number;
  afterWinTopShare: number | null;
  /** Anchor league collapses after the win (each a Moment, not the end). */
  birthplaceOutlived: number;
  ppTier: number;
  peakTier: number;
  /** Units invested in all growth tracks (GDD v1.44). */
  invested: number;
  focusActions: number;
  bailouts: number;
  promotions: number;
  stepDowns: number;
  leaguesFormed: number;
  leaguesFolded: number;
  tierDemotions: number;
  leaguesAtEnd: number;
  anchorLeagueTier: LeagueTierId | null;
  finalFocus: (string | null)[];
  player: SportTotals & { rank: number };
  rivals: SportTotals[];
  countriesWithFans: number;
  /** Country ids by the player's Fandom Score there, best first. */
  topCountries: string[];
  /** Country ids by Fandom Score ÷ population, best first. */
  topCountriesByShare: string[];
  anchorHardcoreShare: number;
  /** The player's highest hardcore share of any country's population, observed after every turn. */
  peakPlayerHardcoreShare: WhereAndWhen;
  /**
   * The flagship broadcast's share of the player's world media reach exposure (people-weighted),
   * averaged over the turns played (GDD v1.23).
   */
  broadcastShare: number;
  /** The seat's media reached other markets at some point (a seat in a large media market). */
  broadcastReaches: boolean;
  /** In-game years until the player's hardcore fans outnumbered every rival's in the anchor. */
  anchorOvertakeYears: number | null;
  /** Growth levels opened (GDD v1.44), in order, with the turn. */
  levelsOpened: { nodeId: string; turn: number }[];
  /** Decision-card answers by "card/choice"; decisions left to End Turn count as the default. */
  eventAnswers: Record<string, number>;
  /** PP paid for decision-card choices. */
  ppSpentOnEvents: number;
  /**
   * Late card rewards paid by kind (GDD v1.39): cards that paid one, cash (sim units) into the
   * flagship league and into other leagues, tradition strength; card PP gained from the late
   * tiers (none by design) and the PP the late income share added in its place.
   */
  lateRewards: {
    cards: number;
    seatCash: number;
    leagueCash: number;
    tradition: number;
    latePP: number;
    incomePP: number;
  };
  /** Flagship seasons finished, how many clubs won one, and the most titles any club won. */
  flagship: {
    seasons: number;
    distinctChampions: number;
    mostTitles: number;
    /** Seasons with a close finish; seasons under a salary cap, and their close finishes. */
    closeFinishes: number;
    cappedSeasons: number;
    cappedClose: number;
    /** Standouts who joined the flagship on their own, and by the signing card. */
    talentsPulled: number;
    talentsSigned: number;
    /** Flagship stars made, and stars the bot backed (GDD v1.16). */
    starsMade: number;
    starsBacked: number;
    /** The first star's season, if any (GDD v1.35: about season 8 at the latest). */
    firstStarSeason: number | null;
    /** Median stars playing a season over the campaign's second half. */
    starsPlaying: number;
    /** Backing slots at the end. */
    backingSlots: number;
    firstBackTurn: number | null;
  };
  /** Flagship deals (GDD v1.28). */
  deals: {
    /** Deals signed by slot, and by the demand they carried ("none" for none). */
    signed: Record<string, number>;
    demandsSigned: Record<string, number>;
    /** Breaches by the demand broken. */
    breaches: Record<string, number>;
    /** Deal income's share of the flagship league's income, averaged over the turns played. */
    incomeShare: number;
    /** The Professional seat's income mix at the top PP tier, averaged over those turns (GDD v1.34). */
    professionalMix: { gate: number; media: number; commercial: number; annual: number } | null;
    /** At each offseason: the seat league's tier and its slate share before and after the cap. */
    slates: { tier: LeagueTierId; before: number; after: number }[];
    /** Share of turns the flagship league spent at Near-Collapse. */
    nearCollapseShare: number;
    /** Clause judgements by kind (GDD v1.29): seasons met and missed, partners who walked. */
    clauses: Record<string, { met: number; missed: number; walked: number }>;
  };
  /** Venues and payroll at the seat (GDD v1.30), averaged over the turns the seat had a league. */
  venues: {
    /** Share of the seat's gate lost to the cap (hardcore fans without a seat). */
    gateLost: number;
    /** Payroll baseline and star wages as shares of the seat league's costs. */
    payrollShare: number;
    wagesShare: number;
    /** At each offseason: the seat league's tier and venue level. */
    levels: { tier: LeagueTierId; level: number }[];
    opened: number;
    modernized: number;
    records: number;
  };
  /** League money at the end (GDD v1.39). */
  money: {
    /** Every league's cash, and cash in years of its costs. */
    cashYears: { tier: LeagueTierId; cash: number; years: number }[];
    seatCash: number;
    folds: number;
    /** Share of every league's turns spent at Near-Collapse. */
    nearCollapseShare: number;
    /**
     * Seasons lost to a stoppage (GDD v1.39): the seat league's cash in years of costs and health
     * as each began and once it was over (null if the league was gone, or it had not ended).
     */
    stoppages: {
      season: number;
      before: { years: number; health: HealthLevel } | null;
      after: { years: number; health: HealthLevel } | null;
    }[];
    /** Players' agreements signed at the flagship, in order (GDD v1.39). */
    agreements: {
      share: number;
      term: number;
      cap: boolean;
      minWage: MinWage;
      proposed: boolean;
      stoppage: boolean;
    }[];
  };
  /** Ticket pricing (GDD v1.40): quarters at each stance, raises and the fans they turned casual. */
  tickets: { quarters: Record<string, number>; raises: number; demoted: number };
  /**
   * Youth programs (GDD v1.40): levels opened and lost, open levels at the end, and the upkeep,
   * all costs and conversion lift summed over quarters at leagues with a level open.
   */
  youth: {
    opened: number;
    lostUpkeep: number;
    lostTier: number;
    levels: number[];
    cash: number;
    upkeep: number;
    costs: number;
    lift: number;
    quarters: number;
    homegrown: {
      ranks: { with: number[]; without: number[] };
      skill: { with: number[]; without: number[] };
      fields: number;
      fieldsWith: number;
      titles: number;
      titlesWith: number;
    };
  };
  /**
   * Anchor resentment (GDD v1.40): its peak and value at the end, turns played, turns with a
   * focus slot on the anchor and with a health drag, and whether the anchor collapsed.
   */
  resentment: {
    peak: number;
    end: number;
    turns: number;
    focusTurns: number;
    dragTurns: number;
    anchorCollapse: boolean;
  };
  /** Club relocation (GDD v1.41): asks, moves, and the owners' losses paid for staying (cash). */
  relocation: { asks: number; moves: number; ownersLoss: number };
  /** League directors (GDD v1.40). */
  directors: {
    /** Terms served, finished or not. */
    served: number;
    /** Terms by trait. */
    traits: Record<string, number>;
    /** Salary paid by every league over the campaign. */
    salaryPaid: number;
    /** League cash at the end, every league but the seat's. */
    leagueCash: number;
    replaced: number;
    scandals: number;
    /** Asks made, by ask (GDD v1.41), how many were granted, and resignations. */
    asks: Record<string, number>;
    granted: number;
    resigned: number;
    /** Deal partners' rule proposals (GDD v1.41): made and accepted. */
    proposals: number;
    proposalsAccepted: number;
  };
  /** Elite places (GDD v1.56): the flagship's turns on the last step and with a place, and news. */
  elite: {
    able: number;
    held: number;
    rank: number | null;
    won: number;
    noticed: number;
    lost: number;
    playersLeft: number;
  };
  /** The federation fund (GDD v1.44): income by source, balances by turn, focus pace. */
  federation: {
    dues: number;
    championship: number;
    /** Sent back to the leagues above the savings limit (GDD v1.53). */
    returned: number;
    waiting: Record<number, number>;
    carried: Record<number, number>;
    peakWaiting: number;
    unpaidTurns: number;
    droppedTurns: number;
    supportCuts: number;
    calledOff: number;
    tournamentSizes: number[];
    balances: Record<number, number>;
    end: number;
    secondFocusTurn: number | null;
    thirdFocusTurn: number | null;
    /** Priced choices the payer could not afford when their card arrived (GDD v1.44). */
    unaffordable: { fund: number; seat: number };
  };
  /**
   * "How much?" cards (GDD v1.44): by card, how many were answered at each spend level or left
   * to the default ("declined"), and what they cost in sim cash.
   */
  spend: Record<string, Partial<Record<SpendLevel | "declined", { count: number; cost: number }>>>;
  /** The World Championship (GDD v1.37). */
  championship: {
    /** The turn it was founded, if it was. */
    foundedTurn: number | null;
    tournaments: number;
    /** Tournaments won by the country holding the seat at the campaign's end. */
    seatTitles: number;
    /** Different champions. */
    champions: number;
    /** Tournaments won by one of the top four seeds. */
    topSeedTitles: number;
  };
  /** What the sport remembers (GDD v1.31): the Hall of Fame, chants, Culture nodes. */
  remembers: {
    players: number;
    /** Flagship seasons since its league first turned Minor Pro. */
    proSeasons: number;
    /** The turn of the first player induction, if any. */
    firstPlayerTurn: number | null;
    /** Builders wing inductees (GDD v1.40). */
    builders: number;
    /** Points of each director's best finished term that can earn. */
    builderPoints: number[];
    /** Finished terms at least hallOfFame.builders.minQuarters long. */
    longTerms: number;
    chants: number;
    /** Chants that reached a country abroad (each tells it once). */
    chantsSpread: number;
    /** The anchor's shrine weight at the end. */
    anchorShrine: number;
    cultureNodes: number;
    /** Traditions born by type (GDD v1.35). */
    traditionsBorn: Record<string, number>;
    /** Flagship seasons played, for the births-per-season rate. */
    seasons: number;
  };
  /** Rule amendments made (GDD v1.20): when, which change, hardcore fans who turned casual. */
  amendments: { turn: number; change: string; demoted: number }[];
  /** Per fork id: the node chosen, or null if the fork was never decided. */
  forkChoices: Record<string, string | null>;
  /** Units invested in all tracks and levels open after the sampled turns that were played. */
  growthTimeline: { turn: number; invested: number; levels: number }[];
  rivalReports: RivalCampaignReport[];
  /** The most countermoves rivals bought in one country in one quarter (GDD v1.45 topic 8). */
  combinedDefense: CombinedDefensePeak | null;
  landmarks: number;
  /** First time each tier was reached: turns completed and quarters elapsed at that moment. */
  tierReached: Record<string, { turnsCompleted: number; quartersElapsed: number }>;
  invariantViolations: string[];
}

export interface TurnRow {
  seed: number;
  genome: string;
  bot: BotId;
  turn: number;
  year: number;
  quarterOfYear: number;
  ppTier: number;
  /** Units invested in all growth tracks (GDD v1.44). */
  invested: number;
  focus: string;
  countriesWithFans: number;
  leagues: number;
  anchorLeagueTier: string;
  anchorHealth: string;
  anchorCash: number;
  playerCasual: number;
  playerHardcore: number;
  playerFandomScore: number;
  anchorPlayerHardcoreShare: number;
  /** The player's rank by global Fandom Score, and the win hold so far. */
  playerRank: number;
  turnsHeld: number;
  nodesOwned: number;
  /** Each rival's hardcore share and escalation level in the anchor. */
  rivals: { sportId: string; anchorHardcoreShare: number; anchorLevel: EscalationLevel }[];
}

export interface CountryRow {
  seed: number;
  genome: string;
  bot: BotId;
  countryId: string;
  population: number;
  casual: number;
  hardcore: number;
  fandomScore: number;
  share: number;
  rank: number;
  focused: boolean;
  exposure: number;
  affinity: number;
  accessibility: number;
  depth: number;
  rivalSimilarity: number;
  leagueTier: string;
  leagueHealth: string;
  leagueCash: number;
  leaguesFolded: number;
  /** Each rival's escalation level here at the end, "|"-separated in rival order. */
  rivalLevels: string;
  /** Countermoves in effect here at the end. */
  rivalCountermoves: string;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[mid - 1] ?? 0) + upper) / 2;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The value at quantile `q` (nearest rank), or null for no values. */
export function quantile(values: number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))] ?? null;
}

export function distribution(values: number[]) {
  return {
    min: quantile(values, 0),
    p10: quantile(values, 0.1),
    median: median(values),
    p90: quantile(values, 0.9),
    max: values.length > 0 ? Math.max(...values) : null,
  };
}

export function countBy(values: (number | string)[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

/** The combined-defense watch across campaigns: the peak per campaign and the highest seen. */
export function combinedDefenseAggregate(results: CampaignResult[]) {
  const peaks = results.map((r) => r.combinedDefense?.countermoves ?? 0);
  const highest = results.reduce<CampaignResult | null>(
    (best, r) =>
      (r.combinedDefense?.countermoves ?? 0) > (best?.combinedDefense?.countermoves ?? 0)
        ? r
        : best,
    null,
  );
  return {
    ...distribution(peaks),
    /** Campaigns whose peak came from two or more rivals at once. */
    severalRivals: results.filter((r) => (r.combinedDefense?.rivals ?? 0) >= 2).length,
    highest:
      highest?.combinedDefense == null
        ? null
        : {
            ...highest.combinedDefense,
            anchor: highest.anchorCountryId,
            bot: highest.bot,
            seed: highest.seed,
          },
  };
}

/** Rival activity across campaigns: medians per campaign, and the lowest points seen anywhere. */
export function rivalAggregate(results: CampaignResult[]) {
  const ids = [...new Set(results.flatMap((r) => r.rivalReports.map((rival) => rival.sportId)))];
  return ids.map((sportId) => {
    const reports = results.flatMap((result) =>
      result.rivalReports
        .filter((rival) => rival.sportId === sportId)
        .map((rival) => ({ result, rival })),
    );
    const of = (pick: (rival: RivalCampaignReport) => number) =>
      median(reports.map(({ rival }) => pick(rival)));
    const lowestShare = reports.reduce<(typeof reports)[number] | null>(
      (best, entry) =>
        best === null ||
        entry.rival.lowestHardcoreShare.value < best.rival.lowestHardcoreShare.value
          ? entry
          : best,
      null,
    );
    const lowestRetained = reports.reduce<(typeof reports)[number] | null>(
      (best, entry) =>
        best === null || entry.rival.lowestRetained.value < best.rival.lowestRetained.value
          ? entry
          : best,
      null,
    );
    const where = (
      entry: (typeof reports)[number] | null,
      pick: "lowestHardcoreShare" | "lowestRetained",
    ) =>
      entry === null
        ? null
        : {
            ...entry.rival[pick],
            anchor: entry.result.anchorCountryId,
            bot: entry.result.bot,
            seed: entry.result.seed,
          };
    return {
      sportId,
      campaigns: reports.length,
      medianPerCampaign: {
        budgetSpent: of((r) => r.budgetSpent),
        escalations: of((r) => r.escalations),
        deescalations: of((r) => r.deescalations),
        countermoves: of((r) => r.countermovesTotal),
        contestEscalations: of((r) => r.contestEscalations),
        contestCountermoves: of((r) => r.contestCountermoves),
        contestTargeted: of((r) => r.contestTargeted),
        ...Object.fromEntries(COUNTERMOVES.map((kind) => [kind, of((r) => r.countermoves[kind])])),
        anchorHardcoreShareStart: of((r) => r.anchorHardcoreShareStart),
        anchorHardcoreShareEnd: of((r) => r.anchorHardcoreShareEnd),
      },
      peakAnchorLevels: countBy(reports.map(({ rival }) => rival.peakAnchorLevel)),
      lowestHardcoreShare: where(lowestShare, "lowestHardcoreShare"),
      lowestRetained: where(lowestRetained, "lowestRetained"),
      campaignsWithEliminations: reports.filter(({ rival }) => rival.eliminatedFrom.length > 0)
        .length,
    };
  });
}

/** Growth tree activity across campaigns (GDD PP Growth Tree). */
export function growthAggregate(
  results: CampaignResult[],
  tree: { nodes: { id: string }[]; forks: { id: string; nodes: string[] }[] },
  levelsAtTarget: {
    tiers: readonly (readonly [number, number])[];
    win: readonly [number, number];
  } = { tiers: [], win: [0, 0] },
) {
  // Levels open at the campaign's milestones (GDD v1.44 item 13): the turn each tier from 2 up
  // was first reached, and the win.
  const at = (
    milestone: number | "win",
    target: readonly [number, number],
    turnOf: (r: CampaignResult) => number | null | undefined,
  ) => {
    const open = results.flatMap((r) => {
      const turn = turnOf(r);
      return turn === undefined || turn === null
        ? []
        : [r.levelsOpened.filter((b) => b.turn <= turn).length];
    });
    const med = open.length ? median(open) : null;
    return {
      tier: milestone,
      campaigns: open.length,
      median: med,
      target,
      within: med !== null && med >= target[0] && med <= target[1],
    };
  };
  const nodesAtTier = [
    ...levelsAtTarget.tiers.map((target, i) =>
      at(i + 2, target, (r) => r.tierReached[i + 2]?.turnsCompleted),
    ),
    ...(results.some((r) => r.wonTurn !== null)
      ? [at("win", levelsAtTarget.win, (r) => r.wonTurn)]
      : []),
  ];
  const nodes = tree.nodes.map((node) => {
    const turns = results.flatMap((r) =>
      r.levelsOpened.filter((opened) => opened.nodeId === node.id).map((opened) => opened.turn),
    );
    return {
      nodeId: node.id,
      boughtIn: turns.length,
      of: results.length,
      medianTurnBought: median(turns),
    };
  });
  const forks = tree.forks.map((fork) => ({
    forkId: fork.id,
    choices: Object.fromEntries(
      [...fork.nodes, "undecided"].map((choice) => [
        choice,
        results.filter((r) => (r.forkChoices[fork.id] ?? "undecided") === choice).length,
      ]),
    ),
  }));
  const timeline = GROWTH_TIMELINE_TURNS.map((turn) => {
    const points = results.flatMap((r) => r.growthTimeline.filter((p) => p.turn === turn));
    return {
      turn,
      campaigns: points.length,
      medianInvested: median(points.map((p) => p.invested)),
      medianLevels: median(points.map((p) => p.levels)),
    };
  });
  return {
    nodesBoughtPerCampaign: distribution(results.map((r) => r.levelsOpened.length)),
    nodesAtTier,
    finalInvested: distribution(results.map((r) => r.invested)),
    nodes,
    forks,
    timeline,
  };
}

/** Flagship history across campaigns (GDD v1.14): how spread out the titles are. */
export function flagshipAggregate(results: CampaignResult[]) {
  const withSeasons = results.filter((r) => r.flagship.seasons > 0);
  return {
    seasons: distribution(results.map((r) => r.flagship.seasons)),
    distinctChampions: distribution(withSeasons.map((r) => r.flagship.distinctChampions)),
    mostTitlesShare: distribution(
      withSeasons.map((r) => r.flagship.mostTitles / r.flagship.seasons),
    ),
    closeShare: distribution(withSeasons.map((r) => r.flagship.closeFinishes / r.flagship.seasons)),
    cappedSeasons: results.reduce((sum, r) => sum + r.flagship.cappedSeasons, 0),
    cappedClose: results.reduce((sum, r) => sum + r.flagship.cappedClose, 0),
    talentsPulled: distribution(results.map((r) => r.flagship.talentsPulled)),
    talentsSigned: distribution(results.map((r) => r.flagship.talentsSigned)),
    starsMade: distribution(results.map((r) => r.flagship.starsMade)),
    starsBacked: distribution(results.map((r) => r.flagship.starsBacked)),
    firstStarSeason: distribution(
      results.flatMap((r) =>
        r.flagship.firstStarSeason === null ? [] : [r.flagship.firstStarSeason],
      ),
    ),
    starsOverSlots: distribution(
      results.map((r) => r.flagship.starsPlaying - r.flagship.backingSlots),
    ),
    backedIn: results.filter((r) => r.flagship.starsBacked > 0).length,
    // Judged where the seat could broadcast: a small media market reaches nowhere by design.
    broadcastShare: distribution(
      results.filter((r) => r.broadcastReaches).map((r) => r.broadcastShare),
    ),
    broadcastReaches: results.filter((r) => r.broadcastReaches).length,
    firstBackTurn: distribution(
      results.flatMap((r) => (r.flagship.firstBackTurn === null ? [] : [r.flagship.firstBackTurn])),
    ),
  };
}

/** The federation fund across campaigns (GDD v1.44). */
export function federationAggregate(results: CampaignResult[]) {
  const total = (pick: (r: CampaignResult) => number) =>
    results.reduce((sum, r) => sum + pick(r), 0);
  const turns = [...new Set(results.flatMap((r) => Object.keys(r.federation.balances)))]
    .map(Number)
    .sort((a, b) => a - b);
  const reached = (pick: (r: CampaignResult) => number | null) =>
    results.flatMap((r) => {
      const turn = pick(r);
      return turn === null ? [] : [turn];
    });
  return {
    dues: total((r) => r.federation.dues),
    returned: total((r) => r.federation.returned),
    leagues: turns.map((turn) => ({
      turn,
      waiting: median(results.flatMap((r) => r.federation.waiting[turn] ?? [])),
      carried: median(results.flatMap((r) => r.federation.carried[turn] ?? [])),
    })),
    peakWaiting: median(results.map((r) => r.federation.peakWaiting)),
    supportCuts: median(results.map((r) => r.federation.supportCuts)),
    unpaidTurns: total((r) => r.federation.unpaidTurns),
    droppedTurns: total((r) => r.federation.droppedTurns),
    calledOff: total((r) => r.federation.calledOff),
    sizes: results.flatMap((r) => r.federation.tournamentSizes),
    championship: total((r) => r.federation.championship),
    balances: turns.map((turn) => ({
      turn,
      median: median(results.flatMap((r) => r.federation.balances[turn] ?? [])),
    })),
    end: median(results.map((r) => r.federation.end)),
    secondFocus: median(reached((r) => r.federation.secondFocusTurn)),
    secondFocusCount: reached((r) => r.federation.secondFocusTurn).length,
    thirdFocus: median(reached((r) => r.federation.thirdFocusTurn)),
    thirdFocusCount: reached((r) => r.federation.thirdFocusTurn).length,
    unaffordableFund: total((r) => r.federation.unaffordable.fund),
    unaffordableSeat: total((r) => r.federation.unaffordable.seat),
  };
}

/** "How much?" cards across campaigns (GDD v1.44): by card and level, answers and cost. */
export function spendAggregate(results: CampaignResult[]) {
  const levels = [...SPEND_LEVELS, "declined"] as const;
  const cards = [...new Set(results.flatMap((r) => Object.keys(r.spend)))].sort();
  return cards.map((cardId) => ({
    cardId,
    levels: levels.map((level) => ({
      level,
      count: results.reduce((sum, r) => sum + (r.spend[cardId]?.[level]?.count ?? 0), 0),
      cost: results.reduce((sum, r) => sum + (r.spend[cardId]?.[level]?.cost ?? 0), 0),
    })),
  }));
}

/** The World Championship across campaigns (GDD v1.37). */
export function championshipAggregate(results: CampaignResult[]) {
  const founded = results.filter((r) => r.championship.foundedTurn !== null);
  const total = (pick: (r: CampaignResult) => number) =>
    results.reduce((sum, r) => sum + pick(r), 0);
  return {
    founded: founded.length,
    foundedTurn: median(founded.map((r) => r.championship.foundedTurn ?? 0)),
    tournaments: median(founded.map((r) => r.championship.tournaments)),
    played: total((r) => r.championship.tournaments),
    seatTitles: total((r) => r.championship.seatTitles),
    topSeedTitles: total((r) => r.championship.topSeedTitles),
    champions: median(founded.map((r) => r.championship.champions)),
  };
}

/** League directors across campaigns (GDD v1.40). */
export function directorsAggregate(results: CampaignResult[]) {
  const total = (pick: (r: CampaignResult) => number) =>
    results.reduce((sum, r) => sum + pick(r), 0);
  const traits: Record<string, number> = {};
  for (const r of results)
    for (const [trait, count] of Object.entries(r.directors.traits))
      traits[trait] = (traits[trait] ?? 0) + count;
  return {
    served: total((r) => r.directors.served),
    perCampaign: median(results.map((r) => r.directors.served)),
    traits,
    replaced: total((r) => r.directors.replaced),
    scandals: total((r) => r.directors.scandals),
    asks: results.reduce<Record<string, number>>((all, r) => {
      for (const [ask, count] of Object.entries(r.directors.asks))
        all[ask] = (all[ask] ?? 0) + count;
      return all;
    }, {}),
    granted: total((r) => r.directors.granted),
    resigned: total((r) => r.directors.resigned),
    proposals: total((r) => r.directors.proposals),
    proposalsAccepted: total((r) => r.directors.proposalsAccepted),
    salaryPaid: total((r) => r.directors.salaryPaid),
    leagueCash: total((r) => r.directors.leagueCash),
  };
}

/** Ticket pricing across campaigns (GDD v1.40): the share of seat quarters at each stance. */
export function ticketsAggregate(results: CampaignResult[]) {
  const quarters: Record<string, number> = {};
  for (const r of results)
    for (const [stance, n] of Object.entries(r.tickets.quarters))
      quarters[stance] = (quarters[stance] ?? 0) + n;
  const all = Object.values(quarters).reduce((sum, n) => sum + n, 0);
  return {
    shares: Object.fromEntries(
      Object.entries(quarters).map(([stance, n]) => [stance, all > 0 ? n / all : 0]),
    ),
    raises: results.reduce((sum, r) => sum + r.tickets.raises, 0),
    demoted: results.reduce((sum, r) => sum + r.tickets.demoted, 0),
  };
}

/** Youth programs across campaigns (GDD v1.40). */
export function youthAggregate(results: CampaignResult[]) {
  const total = (f: (r: CampaignResult) => number) => results.reduce((sum, r) => sum + f(r), 0);
  const quarters = total((r) => r.youth.quarters);
  const costs = total((r) => r.youth.costs);
  return {
    opened: total((r) => r.youth.opened),
    lostUpkeep: total((r) => r.youth.lostUpkeep),
    lostTier: total((r) => r.youth.lostTier),
    programs: total((r) => r.youth.levels.length),
    levels: total((r) => r.youth.levels.reduce((sum, level) => sum + level, 0)),
    cash: total((r) => r.youth.cash),
    upkeep: total((r) => r.youth.upkeep),
    upkeepShare: costs > 0 ? total((r) => r.youth.upkeep) / costs : 0,
    lift: quarters > 0 ? total((r) => r.youth.lift) / quarters : 0,
    homegrown: {
      rankWith: meanOf(results.flatMap((r) => r.youth.homegrown.ranks.with)),
      rankWithout: meanOf(results.flatMap((r) => r.youth.homegrown.ranks.without)),
      teamsWith: total((r) => r.youth.homegrown.ranks.with.length),
      teamsWithout: total((r) => r.youth.homegrown.ranks.without.length),
      skillWith: meanOf(results.flatMap((r) => r.youth.homegrown.skill.with)),
      skillWithout: meanOf(results.flatMap((r) => r.youth.homegrown.skill.without)),
      fieldShare:
        total((r) => r.youth.homegrown.fieldsWith) /
        Math.max(
          1,
          total((r) => r.youth.homegrown.fields),
        ),
      titles: total((r) => r.youth.homegrown.titles),
      titlesWith: total((r) => r.youth.homegrown.titlesWith),
    },
  };
}

function meanOf(values: number[]): number | null {
  return values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

/** Club relocation across campaigns (GDD v1.41). */
/** Reversals across campaigns (GDD v1.49). */
export function reversalsAggregate(results: CampaignResult[]) {
  const all = results.flatMap((r) => r.reversals.starts);
  const tally = (read: (start: ReversalTally["starts"][number]) => string) => {
    const counts: Record<string, number> = {};
    for (const start of all) counts[read(start)] = (counts[read(start)] ?? 0) + 1;
    return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
  };
  const spans = results.reduce((sum, r) => sum + r.reversals.fiveYears.spans, 0);
  return {
    perCampaign: median(results.map((r) => r.reversals.starts.length)),
    total: all.length,
    causes: tally((s) => s.causeId),
    groups: tally((s) => s.group),
    sports: tally((s) => s.sportId ?? "none"),
    countries: tally((s) => s.countryId),
    firstYear: median(results.flatMap((r) => r.reversals.starts[0]?.year ?? [])),
    reached: median(all.map((s) => s.reached)),
    atHome: all.filter((s) => s.atAnchor).length,
    answers: tally((s) => (s.answer ? `${s.answer}${s.late ? " late" : ""}` : "let run")),
    pulledOut: all.filter((s) => s.pulledOut).length,
    outcomes: tally((s) => s.outcome ?? "still running"),
    mostAtOnce: Math.max(0, ...results.map((r) => r.reversals.mostAtOnce)),
    losingShare:
      results.reduce((sum, r) => sum + r.reversals.fiveYears.losing, 0) / Math.max(1, spans),
    losingCountries: median(results.map((r) => r.reversals.fiveYears.countries)),
  };
}

/** Personal stories across campaigns (GDD v1.49, step 6). */
export function storiesAggregate(results: CampaignResult[]) {
  const all = results.flatMap((r) => r.stories.stories);
  const tally = (read: (story: (typeof all)[number]) => string) => {
    const counts: Record<string, number> = {};
    for (const story of all) counts[read(story)] = (counts[read(story)] ?? 0) + 1;
    return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
  };
  const years = results.reduce((sum, r) => sum + r.stories.years, 0);
  const cards = all.reduce((sum, story) => sum + story.cards, 0);
  return {
    total: all.length,
    perCampaign: median(results.map((r) => r.stories.stories.length)),
    choices: tally((s) => `${s.kind} ${s.choice}`),
    effects: tally((s) => s.effect),
    yearsPerCard: cards > 0 ? years / cards : null,
  };
}

/** Anchor resentment across campaigns (GDD v1.40). */
export function resentmentAggregate(results: CampaignResult[]) {
  const total = (f: (r: CampaignResult) => number) => results.reduce((sum, r) => sum + f(r), 0);
  const turns = Math.max(
    1,
    total((r) => r.resentment.turns),
  );
  return {
    peak: median(results.map((r) => r.resentment.peak)),
    maxPeak: Math.max(0, ...results.map((r) => r.resentment.peak)),
    end: median(results.map((r) => r.resentment.end)),
    focusShare: total((r) => r.resentment.focusTurns) / turns,
    dragShare: total((r) => r.resentment.dragTurns) / turns,
    dragged: results.filter((r) => r.resentment.dragTurns > 0).length,
    collapses: results.filter((r) => r.resentment.anchorCollapse).length,
    campaigns: results.length,
  };
}

export function relocationAggregate(results: CampaignResult[]) {
  const total = (f: (r: CampaignResult) => number) => results.reduce((sum, r) => sum + f(r), 0);
  return {
    asks: total((r) => r.relocation.asks),
    moves: total((r) => r.relocation.moves),
    ownersLoss: total((r) => r.relocation.ownersLoss),
    perCampaign: median(results.map((r) => r.relocation.asks)),
  };
}

/** What the sport remembers across campaigns (GDD v1.31). */
export function remembersAggregate(results: CampaignResult[]) {
  const pick = (f: (r: CampaignResult) => number) => distribution(results.map(f));
  return {
    players: pick((r) => r.remembers.players),
    // Hall players a season from Minor Pro on (GDD v1.35: about one).
    perProSeason: median(
      results
        .filter((r) => r.remembers.proSeasons > 0)
        .map((r) => r.remembers.players / r.remembers.proSeasons),
    ),
    firstPlayerTurn: median(
      results.flatMap((r) =>
        r.remembers.firstPlayerTurn === null ? [] : [r.remembers.firstPlayerTurn],
      ),
    ),
    withPlayers: results.filter((r) => r.remembers.players > 0).length,
    builders: pick((r) => r.remembers.builders),
    withBuilders: results.filter((r) => r.remembers.builders > 0).length,
    builderPoints: distribution(results.flatMap((r) => r.remembers.builderPoints)),
    builderTerms: results.reduce((sum, r) => sum + r.remembers.builderPoints.length, 0),
    longTerms: results.reduce((sum, r) => sum + r.remembers.longTerms, 0),
    chants: pick((r) => r.remembers.chants),
    chantsSpread: results.reduce((sum, r) => sum + r.remembers.chantsSpread, 0),
    anchorShrine: pick((r) => r.remembers.anchorShrine),
    cultureNodes: pick((r) => r.remembers.cultureNodes),
    boughtCulture: results.filter((r) => r.remembers.cultureNodes > 0).length,
    // Traditions by type (GDD v1.35), and births beyond national names per flagship season.
    traditions: TRADITION_TYPES.map((type) => ({
      type,
      born: median(results.map((r) => r.remembers.traditionsBorn[type] ?? 0)),
    })),
    perSeason: median(
      results.map((r) => {
        const beyond = Object.entries(r.remembers.traditionsBorn)
          .filter(([type]) => type !== "nationalName")
          .reduce((sum, [, n]) => sum + n, 0);
        return beyond / Math.max(1, r.remembers.seasons);
      }),
    ),
  };
}

/** Venues and payroll across campaigns (GDD v1.30). */
export function venuesAggregate(results: CampaignResult[]) {
  const levels = LEAGUE_TIERS.map((tier) => {
    const at = results.flatMap((r) => r.venues.levels.filter((l) => l.tier === tier));
    return { tier, level: median(at.map((l) => l.level)), samples: at.length };
  });
  const total = (pick: (r: CampaignResult) => number) =>
    results.reduce((sum, r) => sum + pick(r), 0);
  return {
    gateLost: distribution(results.map((r) => r.venues.gateLost)),
    payrollShare: distribution(results.map((r) => r.venues.payrollShare)),
    wagesShare: distribution(results.map((r) => r.venues.wagesShare)),
    levels,
    opened: total((r) => r.venues.opened),
    modernized: total((r) => r.venues.modernized),
    records: total((r) => r.venues.records),
  };
}

/** League money across campaigns (GDD v1.39): cash by tier at the end, folds, Near-Collapse. */
export function moneyAggregate(results: CampaignResult[]) {
  const tiers = LEAGUE_TIERS.map((tier) => {
    const at = results.flatMap((r) => r.money.cashYears.filter((l) => l.tier === tier));
    return {
      tier,
      leagues: at.length / Math.max(1, results.length),
      years: median(at.map((l) => l.years)),
      cash: at.reduce((sum, l) => sum + l.cash, 0) / Math.max(1, results.length),
    };
  });
  const agreements = results.flatMap((r) => r.money.agreements);
  const stoppages = results.flatMap((r) => r.money.stoppages);
  const healths = (pick: (s: (typeof stoppages)[number]) => { health: HealthLevel } | null) =>
    stoppages.reduce<Record<string, number>>((counts, s) => {
      const key = pick(s)?.health ?? "none";
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    }, {});
  return {
    tiers,
    lost: {
      perCampaign: distribution(results.map((r) => r.money.stoppages.length)),
      total: stoppages.length,
      yearsBefore: median(stoppages.flatMap((s) => (s.before ? [s.before.years] : []))),
      yearsAfter: median(stoppages.flatMap((s) => (s.after ? [s.after.years] : []))),
      healthBefore: healths((s) => s.before),
      healthAfter: healths((s) => s.after),
    },
    agreements: {
      perCampaign: distribution(results.map((r) => r.money.agreements.length)),
      proposed: agreements.filter((a) => a.proposed).length,
      stoppages: agreements.filter((a) => a.stoppage).length,
      total: agreements.length,
      share: median(agreements.map((a) => a.share)),
      term: median(agreements.map((a) => a.term)),
      capped: agreements.filter((a) => a.cap).length,
      minWages: Object.fromEntries(
        MIN_WAGES.map((wage) => [wage, agreements.filter((a) => a.minWage === wage).length]),
      ) as Record<MinWage, number>,
    },
    seatCash: median(results.map((r) => r.money.seatCash)),
    folds: distribution(results.map((r) => r.money.folds)),
    nearCollapseShare: distribution(results.map((r) => r.money.nearCollapseShare)),
  };
}

/** Flagship deals across campaigns (GDD v1.28): signings, breaches, income and the slate guard. */
export function dealsAggregate(results: CampaignResult[], target: readonly [number, number]) {
  const sum = (pick: (r: CampaignResult) => Record<string, number>) => {
    const total: Record<string, number> = {};
    for (const r of results)
      for (const [key, n] of Object.entries(pick(r))) total[key] = (total[key] ?? 0) + n;
    return total;
  };
  const [low, high] = target;
  const slates = LEAGUE_TIERS.map((tier) => {
    const at = results.flatMap((r) => r.deals.slates.filter((s) => s.tier === tier));
    const before = median(at.map((s) => s.before));
    return {
      tier,
      samples: at.length,
      before,
      after: median(at.map((s) => s.after)),
      met: before === null ? null : before >= low && before <= high,
    };
  });
  return {
    signedPerCampaign: distribution(
      results.map((r) => Object.values(r.deals.signed).reduce((a, b) => a + b, 0)),
    ),
    signed: sum((r) => r.deals.signed),
    demandsSigned: sum((r) => r.deals.demandsSigned),
    breaches: sum((r) => r.deals.breaches),
    incomeShare: distribution(results.map((r) => r.deals.incomeShare)),
    professionalMix: (() => {
      const mixes = results.flatMap((r) =>
        r.deals.professionalMix ? [r.deals.professionalMix] : [],
      );
      return {
        campaigns: mixes.length,
        gate: median(mixes.map((m) => m.gate)),
        media: median(mixes.map((m) => m.media)),
        commercial: median(mixes.map((m) => m.commercial)),
        annual: median(mixes.map((m) => m.annual)),
      };
    })(),
    nearCollapseShare: distribution(results.map((r) => r.deals.nearCollapseShare)),
    clauses: results.reduce<Record<string, { met: number; missed: number; walked: number }>>(
      (total, r) => {
        for (const [kind, n] of Object.entries(r.deals.clauses)) {
          const entry = total[kind] ?? { met: 0, missed: 0, walked: 0 };
          entry.met += n.met;
          entry.missed += n.missed;
          entry.walked += n.walked;
          total[kind] = entry;
        }
        return total;
      },
      {},
    ),
    slates,
  };
}

/** Rule amendments across campaigns (GDD v1.20): how many, which, and what they cost in fans. */
export function rulesAggregate(results: CampaignResult[]) {
  const changes: Record<string, number> = {};
  for (const r of results)
    for (const a of r.amendments) changes[a.change] = (changes[a.change] ?? 0) + 1;
  const all = results.flatMap((r) => r.amendments);
  return {
    perCampaign: distribution(results.map((r) => r.amendments.length)),
    amendedIn: results.filter((r) => r.amendments.length > 0).length,
    firstTurn: distribution(
      results.flatMap((r) => (r.amendments[0] ? [r.amendments[0].turn] : [])),
    ),
    demoted: distribution(all.map((a) => a.demoted)),
    changes: Object.entries(changes).sort((a, b) => b[1] - a[1]),
  };
}

/** Decision-card answers across campaigns: how often each choice was taken (GDD Events). */
export function eventAggregate(results: CampaignResult[]) {
  const answers: Record<string, number> = {};
  for (const result of results) {
    for (const [key, n] of Object.entries(result.eventAnswers))
      answers[key] = (answers[key] ?? 0) + n;
  }
  return {
    answers: Object.fromEntries(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))),
    ppSpentOnEvents: distribution(results.map((r) => r.ppSpentOnEvents)),
    lateRewards: {
      cards: distribution(results.map((r) => r.lateRewards.cards)),
      seatCash: distribution(results.map((r) => r.lateRewards.seatCash)),
      leagueCash: distribution(results.map((r) => r.lateRewards.leagueCash)),
      tradition: distribution(results.map((r) => r.lateRewards.tradition)),
      latePP: distribution(results.map((r) => r.lateRewards.latePP)),
      incomePP: distribution(results.map((r) => r.lateRewards.incomePP)),
    },
  };
}

/**
 * One-sided lower confidence bound (Wilson score) of a share observed as `hits` out of `n`; z = 1.645
 * is 95%. An option or node counts as dominant only when even this bound is above the limit, so
 * sampling noise alone cannot fail the no-dominant-genome check (decided 2026-09-14).
 */
export function shareLowerBound(hits: number, n: number, z: number): number {
  if (n <= 0) return 0;
  const p = hits / n;
  const z2 = z * z;
  const centre = p + z2 / (2 * n);
  const spread = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return Math.max(0, (centre - spread) / (1 + z2 / n));
}

/** Per-node ownership among top-quartile campaigns, to spot a dominant node. */
export interface NodeOutcome {
  nodeId: string;
  campaigns: number;
  /** Share of all campaigns that own the node at the end. */
  ownedShare: number | null;
  /** Share of top-quartile campaigns (by Fandom Score) that own it. */
  topQuartileShare: number | null;
  /** Lower confidence bound of that share (see shareLowerBound). */
  topQuartileLowerBound: number | null;
  /** The lower bound is above the dominance limit. */
  exceedsDominanceLimit: boolean;
}

export function nodeOutcomes(
  results: CampaignResult[],
  nodeIds: string[],
  dominanceLimit: number,
  z: number,
): NodeOutcome[] {
  const sorted = [...results].sort((a, b) => b.player.fandomScore - a.player.fandomScore);
  const topQuartile = sorted.slice(0, Math.max(1, Math.floor(sorted.length / 4)));
  const owns = (result: CampaignResult, nodeId: string) =>
    result.levelsOpened.some((opened) => opened.nodeId === nodeId);
  return nodeIds.map((nodeId) => {
    const campaigns = results.filter((result) => owns(result, nodeId)).length;
    const inTop = topQuartile.filter((result) => owns(result, nodeId)).length;
    const topQuartileShare = results.length > 0 ? inTop / topQuartile.length : null;
    const topQuartileLowerBound =
      results.length > 0 ? shareLowerBound(inTop, topQuartile.length, z) : null;
    return {
      nodeId,
      campaigns,
      ownedShare: results.length > 0 ? campaigns / results.length : null,
      topQuartileShare,
      topQuartileLowerBound,
      exceedsDominanceLimit:
        topQuartileLowerBound !== null && topQuartileLowerBound > dominanceLimit,
    };
  });
}

export function nodeOutcomesCsv(anchor: string, outcomes: NodeOutcome[]): string {
  return toCsv(
    [
      "anchor",
      "node",
      "campaigns_owning",
      "owned_share",
      "top_quartile_share",
      "top_quartile_lower_bound",
      "exceeds_dominance_limit",
    ],
    outcomes.map((o) => [
      anchor,
      o.nodeId,
      o.campaigns,
      o.ownedShare === null ? null : round(o.ownedShare, 3),
      o.topQuartileShare === null ? null : round(o.topQuartileShare, 3),
      o.topQuartileLowerBound === null ? null : round(o.topQuartileLowerBound, 3),
      o.exceedsDominanceLimit,
    ]),
  );
}

export function aggregate(results: CampaignResult[], tierCount: number) {
  const scores = results.map((result) => result.player.fandomScore);
  const turnsToTier: Record<string, { reached: number; of: number; medianTurns: number | null }> =
    {};
  for (let tier = 2; tier <= tierCount; tier += 1) {
    const turns = results
      .map((result) => result.tierReached[tier]?.turnsCompleted)
      .filter((value): value is number => value !== undefined);
    turnsToTier[tier] = { reached: turns.length, of: results.length, medianTurns: median(turns) };
  }
  const peaks = results.map((r) => r.peakPlayerHardcoreShare.value);
  const overtakes = results
    .map((r) => r.anchorOvertakeYears)
    .filter((years): years is number => years !== null);
  const present = (values: (number | null)[]) =>
    values.filter((value): value is number => value !== null);
  const wonTurns = present(results.map((r) => r.wonTurn));
  const firstTopTurns = present(results.map((r) => r.firstTopTurn));
  return {
    campaigns: results.length,
    collapsed: results.filter((r) => r.collapsed).length,
    playerFandomScore: {
      min: scores.length ? Math.min(...scores) : null,
      median: median(scores),
      max: scores.length ? Math.max(...scores) : null,
    },
    finalTier: countBy(results.map((result) => result.ppTier)),
    peakTier: countBy(results.map((result) => result.peakTier)),
    countriesWithFans: { median: median(results.map((r) => r.countriesWithFans)) },
    leaguesAtEnd: { median: median(results.map((r) => r.leaguesAtEnd)) },
    turnsToTier,
    wins: {
      won: wonTurns.length,
      of: results.length,
      turn: distribution(wonTurns),
      years: distribution(present(results.map((r) => r.wonYears))),
      reachedFirst: firstTopTurns.length,
      firstTopTurn: distribution(firstTopTurns),
      longestTopStreak: distribution(results.map((r) => r.longestTopStreak)),
      rankOneLosses: results.reduce((sum, r) => sum + r.rankOneLosses, 0),
      lostBeforeWin: results.filter((r) => r.rankOneLostBeforeWin).length,
      afterWin: {
        playedOn: results.filter((r) => r.afterWinTurns > 0).length,
        lost: results.filter((r) => r.firstLossAfterWin !== null).length,
        firstLoss: distribution(present(results.map((r) => r.firstLossAfterWin))),
        topShare: distribution(present(results.map((r) => r.afterWinTopShare))),
      },
      birthplaceOutlived: results.reduce((sum, r) => sum + r.birthplaceOutlived, 0),
    },
    peakPlayerHardcoreShare: {
      ...distribution(peaks),
      above25Percent: peaks.filter((p) => p > 0.25).length,
      above50Percent: peaks.filter((p) => p > 0.5).length,
      countries: countBy(results.map((r) => r.peakPlayerHardcoreShare.countryId)),
    },
    anchorOvertakeYears: {
      overtook: overtakes.length,
      of: results.length,
      ...distribution(overtakes),
    },
    landmarks: distribution(results.map((r) => r.landmarks)),
    rivals: rivalAggregate(results),
    combinedDefense: combinedDefenseAggregate(results),
    campaignsWithInvariantViolations: results.filter((r) => r.invariantViolations.length > 0)
      .length,
  };
}

/** Per-option outcomes across campaigns with varied genomes, to spot a dominant option. */
export interface OptionOutcome {
  axis: AxisId;
  option: string;
  campaigns: number;
  medianFandomScore: number | null;
  /** Share of top-quartile campaigns (by Fandom Score) that use this option. */
  topQuartileShare: number | null;
  /** Lower confidence bound of that share (see shareLowerBound). */
  topQuartileLowerBound: number | null;
  /** The lower bound is above the dominance limit. */
  exceedsDominanceLimit: boolean;
}

export function optionOutcomes(
  results: CampaignResult[],
  dominanceLimit: number,
  z: number,
): OptionOutcome[] {
  const sorted = [...results].sort((a, b) => b.player.fandomScore - a.player.fandomScore);
  const quartileSize = Math.max(1, Math.floor(sorted.length / 4));
  const topQuartile = sorted.slice(0, quartileSize);
  const out: OptionOutcome[] = [];
  for (const axis of AXIS_IDS) {
    for (const option of GENOME_AXES[axis].options) {
      const using = results.filter((result) => result.genome[axis] === option);
      const inTop = topQuartile.filter((result) => result.genome[axis] === option).length;
      const topQuartileShare = results.length > 0 ? inTop / topQuartile.length : null;
      const topQuartileLowerBound =
        results.length > 0 ? shareLowerBound(inTop, topQuartile.length, z) : null;
      out.push({
        axis,
        option,
        campaigns: using.length,
        medianFandomScore: median(using.map((result) => result.player.fandomScore)),
        topQuartileShare,
        topQuartileLowerBound,
        exceedsDominanceLimit:
          topQuartileLowerBound !== null && topQuartileLowerBound > dominanceLimit,
      });
    }
  }
  return out;
}

type Cell = string | number | boolean | null;

const QUOTE = String.fromCharCode(34);

export function toCsv(header: string[], rows: Cell[][]): string {
  const csvCell = (value: Cell) => {
    const text = value === null ? "" : String(value);
    const needsQuotes = text.includes(",") || text.includes("\n") || text.includes(QUOTE);
    return needsQuotes ? QUOTE + text.replaceAll(QUOTE, QUOTE + QUOTE) + QUOTE : text;
  };
  return `${[header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n")}\n`;
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

const snake = (text: string) => text.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

export function campaignsCsv(results: CampaignResult[], tierCount: number): string {
  const tiers = Array.from({ length: tierCount - 1 }, (_, i) => i + 2);
  const rivalIds = results[0]?.rivalReports.map((rival) => rival.sportId) ?? [];
  const forkIds = Object.keys(results[0]?.forkChoices ?? {});
  const rivalColumns = rivalIds.flatMap((id) => [
    `${id}_budget_spent`,
    `${id}_escalations`,
    `${id}_deescalations`,
    `${id}_countermoves`,
    ...COUNTERMOVES.map((kind) => `${id}_${snake(kind)}`),
    `${id}_genome_changes`,
    `${id}_peak_anchor_level`,
    `${id}_anchor_share_start`,
    `${id}_anchor_share_end`,
    `${id}_lowest_share`,
    `${id}_lowest_share_country`,
    `${id}_lowest_retained`,
    `${id}_lowest_retained_country`,
    `${id}_eliminated_from`,
  ]);
  const header = [
    "seed",
    "anchor",
    "genome",
    "bot",
    "turns_played",
    "quarters_elapsed",
    "final_year",
    "collapsed",
    "collapse_turn",
    "first_top_turn",
    "won_turn",
    "won_years",
    "longest_top_streak",
    "rank_one_losses",
    "rank_one_lost_before_win",
    "first_loss_after_win",
    "after_win_turns",
    "after_win_top_share",
    "birthplace_outlived",
    "pp_tier",
    "peak_tier",
    "invested",
    "focus_actions",
    "bailouts",
    "promotions",
    "step_downs",
    "leagues_formed",
    "leagues_folded",
    "tier_demotions",
    "leagues_at_end",
    "anchor_league_tier",
    "anchor_hardcore_share",
    "countries_with_fans",
    "player_casual",
    "player_hardcore",
    "player_fandom_score",
    "player_rank",
    "peak_player_hardcore_share",
    "peak_player_hardcore_country",
    "peak_player_hardcore_turn",
    "broadcast_share",
    "deals_signed",
    "deal_breaches",
    "deal_income_share",
    "flagship_near_collapse_share",
    "anchor_overtake_years",
    "levels_opened",
    "levels",
    ...forkIds.map((id) => `fork_${snake(id).replaceAll("-", "_")}`),
    "landmarks",
    "top_countries_by_share",
    ...AXIS_IDS,
    ...tiers.map((tier) => `turns_to_tier_${tier}`),
    ...rivalColumns,
    "invariant_violations",
  ];
  const rows = results.map((r) => [
    r.seed,
    r.anchorCountryId,
    r.genomeLabel,
    r.bot,
    r.turnsPlayed,
    r.quartersElapsed,
    r.finalYear,
    r.collapsed,
    r.collapseTurn,
    r.firstTopTurn,
    r.wonTurn,
    r.wonYears,
    r.longestTopStreak,
    r.rankOneLosses,
    r.rankOneLostBeforeWin,
    r.firstLossAfterWin,
    r.afterWinTurns,
    r.afterWinTopShare,
    r.birthplaceOutlived,
    r.ppTier,
    r.peakTier,
    round(r.invested, 1),
    r.focusActions,
    r.bailouts,
    r.promotions,
    r.stepDowns,
    r.leaguesFormed,
    r.leaguesFolded,
    r.tierDemotions,
    r.leaguesAtEnd,
    r.anchorLeagueTier,
    round(r.anchorHardcoreShare, 5),
    r.countriesWithFans,
    r.player.casual,
    r.player.hardcore,
    Math.round(r.player.fandomScore),
    r.player.rank,
    round(r.peakPlayerHardcoreShare.value, 5),
    r.peakPlayerHardcoreShare.countryId,
    r.peakPlayerHardcoreShare.turn,
    round(r.broadcastShare, 5),
    Object.values(r.deals.signed).reduce((a, b) => a + b, 0),
    Object.values(r.deals.breaches).reduce((a, b) => a + b, 0),
    round(r.deals.incomeShare, 5),
    round(r.deals.nearCollapseShare, 5),
    r.anchorOvertakeYears,
    r.levelsOpened.length,
    r.levelsOpened.map((opened) => `${opened.nodeId}@${opened.turn}`).join("|"),
    ...forkIds.map((id) => r.forkChoices[id] ?? ""),
    r.landmarks,
    r.topCountriesByShare.join("|"),
    ...AXIS_IDS.map((axis) => r.genome[axis]),
    ...tiers.map((tier) => r.tierReached[tier]?.turnsCompleted ?? null),
    ...rivalIds.flatMap((id) => {
      const rival = r.rivalReports.find((report) => report.sportId === id);
      if (!rival) return rivalColumns.slice(0, 0);
      return [
        Math.round(rival.budgetSpent),
        rival.escalations,
        rival.deescalations,
        rival.countermovesTotal,
        ...COUNTERMOVES.map((kind) => rival.countermoves[kind]),
        rival.finalGenomeChanges,
        rival.peakAnchorLevel,
        round(rival.anchorHardcoreShareStart, 5),
        round(rival.anchorHardcoreShareEnd, 5),
        round(rival.lowestHardcoreShare.value, 6),
        rival.lowestHardcoreShare.countryId,
        round(rival.lowestRetained.value, 4),
        rival.lowestRetained.countryId,
        rival.eliminatedFrom.join("|"),
      ];
    }),
    r.invariantViolations.length,
  ]);
  return toCsv(header, rows);
}

export function turnsCsv(rows: TurnRow[]): string {
  const rivalIds = rows[0]?.rivals.map((rival) => rival.sportId) ?? [];
  const header = [
    "seed",
    "genome",
    "bot",
    "turn",
    "year",
    "quarter_of_year",
    "pp_tier",
    "invested",
    "focus",
    "countries_with_fans",
    "leagues",
    "anchor_league_tier",
    "anchor_health",
    "anchor_cash",
    "player_casual",
    "player_hardcore",
    "player_fandom_score",
    "anchor_player_hardcore_share",
    "player_rank",
    "turns_held",
    "nodes_owned",
    ...rivalIds.flatMap((id) => [`${id}_anchor_hardcore_share`, `${id}_anchor_level`]),
  ];
  return toCsv(
    header,
    rows.map((r) => [
      r.seed,
      r.genome,
      r.bot,
      r.turn,
      r.year,
      r.quarterOfYear,
      r.ppTier,
      round(r.invested, 1),
      r.focus,
      r.countriesWithFans,
      r.leagues,
      r.anchorLeagueTier,
      r.anchorHealth,
      round(r.anchorCash, 1),
      r.playerCasual,
      r.playerHardcore,
      Math.round(r.playerFandomScore),
      round(r.anchorPlayerHardcoreShare, 5),
      r.playerRank,
      r.turnsHeld,
      r.nodesOwned,
      ...rivalIds.flatMap((id) => {
        const rival = r.rivals.find((entry) => entry.sportId === id);
        return [round(rival?.anchorHardcoreShare ?? 0, 5), rival?.anchorLevel ?? ""];
      }),
    ]),
  );
}

export function countriesCsv(rows: CountryRow[]): string {
  const header = [
    "seed",
    "genome",
    "bot",
    "country",
    "population",
    "casual",
    "hardcore",
    "fandom_score",
    "share",
    "rank",
    "focused",
    "exposure",
    "affinity",
    "accessibility",
    "depth",
    "rival_similarity",
    "league_tier",
    "league_health",
    "league_cash",
    "leagues_folded",
    "rival_levels",
    "rival_countermoves",
  ];
  return toCsv(
    header,
    rows.map((r) => [
      r.seed,
      r.genome,
      r.bot,
      r.countryId,
      r.population,
      r.casual,
      r.hardcore,
      Math.round(r.fandomScore),
      round(r.share, 4),
      r.rank,
      r.focused,
      round(r.exposure, 5),
      round(r.affinity, 3),
      round(r.accessibility, 3),
      round(r.depth, 3),
      round(r.rivalSimilarity, 3),
      r.leagueTier,
      r.leagueHealth,
      round(r.leagueCash, 1),
      r.leaguesFolded,
      r.rivalLevels,
      r.rivalCountermoves,
    ]),
  );
}

export function optionOutcomesCsv(anchor: string, outcomes: OptionOutcome[]): string {
  const header = [
    "anchor",
    "axis",
    "option",
    "campaigns",
    "median_fandom_score",
    "top_quartile_share",
    "top_quartile_lower_bound",
    "exceeds_dominance_limit",
  ];
  return toCsv(
    header,
    outcomes.map((o) => [
      anchor,
      o.axis,
      o.option,
      o.campaigns,
      o.medianFandomScore === null ? null : Math.round(o.medianFandomScore),
      o.topQuartileShare === null ? null : round(o.topQuartileShare, 3),
      o.topQuartileLowerBound === null ? null : round(o.topQuartileLowerBound, 3),
      o.exceedsDominanceLimit,
    ]),
  );
}
