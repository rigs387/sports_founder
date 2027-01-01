import { performance } from "node:perf_hooks";
import { type GrowthCategory, TICKET_STANCES } from "../content";
import {
  type Action,
  awaitsLeague,
  broadcastEffects,
  builderTerms,
  COUNTERMOVES,
  type CountermoveKind,
  carried,
  checkInvariants,
  clauseMet,
  computeExposure,
  createCampaign,
  dealIncomePerQuarter,
  dealSlateShare,
  ESCALATION_LEVELS,
  eliteSnapshot,
  endTurn,
  escalationIndex,
  eventBlocker,
  eventChoicePayer,
  flagshipIsElite,
  type GameState,
  type Genome,
  type Landmark,
  LEAGUE_TIERS,
  leagueCosts,
  leagueIncomePerQuarter,
  mediaReachFrom,
  nationalTeams,
  PLAYER_INDEX,
  payingDeals,
  QUARTERS_PER_YEAR,
  resentmentDrag,
  revenuePerQuarter,
  seasonStories,
  seatedCrowd,
  shrineWeights,
  snapshot,
  startReversal,
  ticketFactors,
  ticketStance,
  turnLengthQuarters,
  type World,
  youthConversion,
} from "../sim";
import { withoutReversals, withoutSwings } from "./content-from-disk";
import { driftFacts } from "./drift-facts";
import { type BotId, type ForkSide, runBot } from "./policy";
import {
  type CampaignResult,
  type CombinedDefensePeak,
  type CountryRow,
  GROWTH_TIMELINE_TURNS,
  type RivalCampaignReport,
  type TurnRow,
  type WhereAndWhen,
} from "./report";
import {
  type AnswersGiven,
  type ForcedReversal,
  forceAnswer,
  gatherAnswers,
  newReversalFacts,
  recordReversal,
  reversalTally,
  storyTally,
} from "./reversal-facts";
import { rivalLeagueTally } from "./rival-league-facts";
import { rivalStarTally } from "./rival-star-facts";
import { rivalTraditionTally } from "./rival-tradition-facts";
import { starTally } from "./star-story-facts";
import { swingTally } from "./swing-facts";
import { traditionTally } from "./tradition-facts";
import { newWindowTally, recordWindows } from "./window-facts";

/** Turns at which the runner records the federation fund's balance (GDD v1.44). */
const FUND_CHECKPOINTS = [20, 50, 100, 200];

export interface CampaignPlan {
  seed: number;
  anchorCountryId: string;
  genome: Genome;
  genomeLabel: string;
  bot: BotId;
  /** Maximum turns; the campaign stops early if it ends. */
  turns: number;
  /** Whether the bot may amend rules (default true). */
  amend?: boolean;
  /** Dials the bot holds all campaign in place of its own (the dial check; builder only). */
  dials?: Record<GrowthCategory, number>;
  /** Stops the campaign once it is won (the dial check reads nothing after the win). */
  stopAtWin?: boolean;
  /** Fork sides the builder must take (the forced-side fork measurement, tech plan 2.34). */
  forkSides?: Record<string, ForkSide>;
  /**
   * No player at all (the drift check, GDD v1.47 topic 3): no founding fans, no focus slot and no
   * anchor league, so the world moves only by itself. An inert player still spreads from its
   * founding fans and starting slot (measured 2026-12-06: about 5 billion fans in 85 years).
   */
  noPlayer?: boolean;
  /** No rival booms or slumps by itself (GDD v1.57). */
  noSwings?: boolean;
  /** A reversal forced on a turn, or its region watched without one (reversal.ts). */
  reversal?: ForcedReversal;
}

export interface PlayedCampaign {
  result: CampaignResult;
  turnRows: TurnRow[];
  countryRows: CountryRow[];
  finalState: GameState;
}

/** The most countermoves bought in one country in one quarter, across rivals (GDD v1.45). */
export function combinedDefensePeak(landmarks: readonly Landmark[]): CombinedDefensePeak | null {
  const groups = new Map<string, { peak: CombinedDefensePeak; sports: Set<string> }>();
  let best: CombinedDefensePeak | null = null;
  for (const landmark of landmarks) {
    if (landmark.kind !== "rivalCountermove") continue;
    const key = `${landmark.quarter}|${landmark.countryId}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        peak: {
          countermoves: 0,
          rivals: 0,
          countryId: landmark.countryId,
          turn: landmark.turn,
          quarter: landmark.quarter,
        },
        sports: new Set(),
      };
      groups.set(key, group);
    }
    group.sports.add(landmark.sportId);
    group.peak.countermoves += 1;
    group.peak.rivals = group.sports.size;
    if (best === null || group.peak.countermoves > best.countermoves) best = group.peak;
  }
  return best === null ? null : { ...best };
}

/** Lowest points one rival reached over a campaign, observed after every turn. */
interface RivalLows {
  lowestHardcoreShare: WhereAndWhen;
  lowestRetained: WhereAndWhen;
  lowestGlobalHardcoreShare: number;
  eliminatedFrom: Set<string>;
  peakAnchorLevel: number;
}

const lowest = (value: number): WhereAndWhen => ({ value, countryId: "", turn: 0 });

type CampaignListener = (played: PlayedCampaign, ms: number) => void;
let listener: CampaignListener | null = null;

/** Called after every campaign the runner plays: progress and the time budget (budget.ts). */
export function onCampaignPlayed(next: CampaignListener | null): void {
  listener = next;
}

/** Plays one campaign: the bot acts, then the turn ends, until the turn limit or the end. */

const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

export function playCampaign(world: World, plan: CampaignPlan): PlayedCampaign {
  const started = performance.now();
  const played = playOneCampaign(world, plan);
  listener?.(played, performance.now() - started);
  return played;
}

/** Turns from the win to the first fall from #1 after it, or null (none, or no win). */
function firstLossAfterWin(state: GameState): number | null {
  const won = state.win.won?.turn;
  if (won === undefined) return null;
  const loss = state.landmarks.find((l) => l.kind === "rankOneLost" && l.turn > won);
  return loss ? loss.turn - won : null;
}

/** The campaign with the player's sport removed from the world (CampaignPlan.noPlayer). */
function withoutPlayer(state: GameState): GameState {
  return {
    ...state,
    focus: state.focus.map(() => null),
    countries: state.countries.map((country) => ({
      ...country,
      league: null,
      fans: country.fans.map((fans, s) => (s === 0 ? { ...fans, casual: 0, hardcore: 0 } : fans)),
    })),
  };
}

function playOneCampaign(loaded: World, plan: CampaignPlan): PlayedCampaign {
  // A forced reversal is compared with the same campaign without it: no others in either.
  const calm = plan.reversal ? withoutReversals(loaded) : loaded;
  const world = plan.noSwings ? withoutSwings(calm) : calm;
  let state = createCampaign(world, {
    seed: plan.seed,
    anchorCountryId: plan.anchorCountryId,
    genome: plan.genome,
  });
  if (plan.noPlayer) state = withoutPlayer(state);
  const anchorIndex = world.countries.findIndex((c) => c.id === plan.anchorCountryId);
  const anchorPopulation = world.countries[anchorIndex]?.population ?? 1;
  const worldPopulation = world.countries.reduce((sum, country) => sum + country.population, 0);
  const tierReached: CampaignResult["tierReached"] = {};
  const violations = new Set<string>();
  const turnRows: TurnRow[] = [];
  const actions: Action[] = [];

  const rivalSports = state.sports.flatMap((sport, index) =>
    sport.kind === "rival" ? [{ id: sport.id, index }] : [],
  );
  const startHardcore = state.countries.map((country) => country.fans.map((fans) => fans.hardcore));
  const lows: RivalLows[] = rivalSports.map(() => ({
    lowestHardcoreShare: lowest(1),
    lowestRetained: lowest(1),
    lowestGlobalHardcoreShare: 1,
    eliminatedFrom: new Set<string>(),
    peakAnchorLevel: 0,
  }));
  let peakPlayerShare = lowest(0);
  const levelsOpened: CampaignResult["levelsOpened"] = [];
  /** Decision answers by "card/choice"; a decision left to End Turn counts as its default. */
  const eventAnswers: Record<string, number> = {};
  let ppSpentOnEvents = 0;
  const eliteTurns = { able: 0, held: 0 };
  // Late card rewards by kind (GDD v1.39), read once from each card as it is settled.
  const lateRewards = {
    cards: 0,
    seatCash: 0,
    leagueCash: 0,
    tradition: 0,
    latePP: 0,
    incomePP: 0,
  };
  const settledIds = new Set<number>();
  const windows = newWindowTally();
  const lateTier = (at: GameState) => at.ppTier >= world.events.settings.lateRewards.fromTier;
  const tallyRewards = (settled: GameState, late: boolean) => {
    for (const event of settled.events.history) {
      if (settledIds.has(event.id)) continue;
      settledIds.add(event.id);
      const reward = event.resolution?.reward;
      if (reward) {
        lateRewards.cards += 1;
        lateRewards[reward.kind] += reward.amount;
      }
      if (late) lateRewards.latePP += event.resolution?.ppGained ?? 0;
    }
  };
  const growthTimeline: CampaignResult["growthTimeline"] = [];
  const invested = (s: GameState) =>
    Object.values(s.growth).reduce((sum, track) => sum + track.units, 0);
  let anchorOvertakeYears: number | null = null;
  let firstTopTurn: number | null = null;
  let longestTopStreak = 0;
  /** Turns played after the win, and those ended at #1 (GDD v1.47 topic 4, reported only). */
  let afterWinTurns = 0;
  let afterWinTopTurns = 0;
  /** Per observed turn: the flagship broadcast's share of world media reach exposure. */
  const broadcastShares: number[] = [];
  let broadcastReaches = false;
  // Flagship deals (GDD v1.28).
  const dealsSigned: Record<string, number> = {};
  const demandsSigned: Record<string, number> = {};
  /** Per offseason, by the seat league's tier: the slate share before and after the cap. */
  const slates: CampaignResult["deals"]["slates"] = [];
  let slateSeason: number | null = null;
  const dealIncomeShares: number[] = [];
  // The Professional seat's income mix at the top PP tier (GDD v1.34, balanceTargets.money).
  const professionalMix: { gate: number; media: number; commercial: number; annual: number }[] = [];
  let nearCollapseTurns = 0;
  /** Clause judgements by kind (GDD v1.29): seasons met, seasons missed, partners who walked. */
  const clauses: CampaignResult["deals"]["clauses"] = {};
  const tallyClause = (kind: string, field: "met" | "missed" | "walked") => {
    const entry = clauses[kind] ?? { met: 0, missed: 0, walked: 0 };
    entry[field] += 1;
    clauses[kind] = entry;
  };
  const CLAUSE_KINDS = ["balance", "star", "fans"];
  let seatTurns = 0;
  // Every league's turns, and those at Near-Collapse (GDD v1.39: the payout must not break them).
  let leagueTurns = 0;
  let leagueNearCollapseTurns = 0;
  // Venues and payroll at the seat (GDD v1.30).
  let gateLost = 0;
  let payrollShare = 0;
  let wagesShare = 0;
  const venueLevels: CampaignResult["venues"]["levels"] = [];
  // Seasons lost to a stoppage (GDD v1.39): the seat league's cash and health as each began and
  // once it was over.
  const stoppages: CampaignResult["money"]["stoppages"] = [];
  const seatMoney = (current: GameState) => {
    const i = world.countries.findIndex((c) => c.id === current.flagship.countryId);
    const league = current.countries[i]?.league ?? null;
    if (!league) return null;
    const costs = leagueCosts(current, world, i).total;
    return { years: costs > 0 ? league.cash / (4 * costs) : 0, health: league.health };
  };
  let levelSeason: number | null = null;
  let directorSalary = 0;
  // Director asks granted (GDD v1.41): each answered card counted once.
  const grantedAsks = new Set<number>();
  // Partner proposals accepted (GDD v1.41).
  const acceptedProposals = new Set<number>();
  // Club relocation asks (GDD v1.41), by event id: the owners' losses staying cost, once answered.
  const relocationAsks = new Map<number, number | null>();
  // Ticket stances at the seat (GDD v1.40): quarters played at each.
  const stanceQuarters: Record<string, number> = { cheap: 0, standard: 0, premium: 0 };
  let lastTurnQuarters = 1;
  // Youth programs (GDD v1.40): upkeep and all costs at leagues with an open level, and the
  // conversion lift there, over the quarters played.
  const youth = { upkeep: 0, costs: 0, lift: 0, quarters: 0 };
  // Anchor resentment (GDD v1.40): its peak, and turns with a focus slot home and with a drag.
  const resentment = { peak: 0, focusTurns: 0, dragTurns: 0, turns: 0 };
  // The federation fund (GDD v1.44): income by source, the balance at checkpoints, and the turns
  // the second and third focus countries were first held.
  const federation = {
    dues: 0,
    championship: 0,
    returned: 0,
    // The budget (GDD v1.53): countries waiting for a league and leagues carried, at checkpoints
    // and at their peak; league-turns without support; turns the program ran below its level.
    waiting: {} as Record<number, number>,
    carried: {} as Record<number, number>,
    peakWaiting: 0,
    unpaidTurns: 0,
    droppedTurns: 0,
    balances: {} as Record<number, number>,
    secondFocusTurn: null as number | null,
    thirdFocusTurn: null as number | null,
    // Priced choices the payer could not afford when their card arrived, by payer.
    unaffordable: { fund: 0, seat: 0 },
  };
  const pricedSeen = new Set<number>();
  // "How much?" cards (GDD v1.44): each answered card's level (or the default) and what it cost,
  // by card.
  const spend: CampaignResult["spend"] = {};
  const spendSeen = new Set<number>();

  /** Tracks peaks and lows after each turn (turn 0 is the starting state). */
  const observe = (current: GameState, turn: number) => {
    // League directors' salaries over the turn just played (GDD v1.40), at today's rate.
    if (turn > 0)
      for (const director of current.directors.serving) {
        const i = world.countries.findIndex((c) => c.id === director.countryId);
        directorSalary += leagueCosts(current, world, i).director * lastTurnQuarters;
      }
    if (turn > 0)
      current.countries.forEach((country, i) => {
        const level = country.league?.youth.level ?? 0;
        if (level === 0) return;
        const costs = leagueCosts(current, world, i);
        youth.upkeep += costs.youth * lastTurnQuarters;
        youth.costs += costs.total * lastTurnQuarters;
        youth.lift += (youthConversion(current, world, i) - 1) * lastTurnQuarters;
        youth.quarters += lastTurnQuarters;
      });
    lastTurnQuarters = turnLengthQuarters(current.ppTier, world.config);
    if (turn > 0) {
      federation.dues += current.federation.last.dues;
      federation.returned += current.budget.returned;
      federation.unpaidTurns += current.budget.unpaid.length;
      if (current.budget.programShort) federation.droppedTurns += 1;
      const waiting = current.countries.filter((_, i) => awaitsLeague(current, world, i)).length;
      federation.peakWaiting = Math.max(federation.peakWaiting, waiting);
      if (FUND_CHECKPOINTS.includes(turn)) {
        const isCarried = carried(current, world);
        federation.waiting[turn] = waiting;
        federation.carried[turn] = current.countries.filter((_, i) => isCarried(i)).length;
      }
    }
    if (FUND_CHECKPOINTS.includes(turn)) federation.balances[turn] = current.federation.cash;
    for (const event of current.events.pending) {
      if (pricedSeen.has(event.id)) continue;
      const card = world.events.cards.find((c) => c.id === event.templateId);
      if (card?.kind !== "decision") continue;
      pricedSeen.add(event.id);
      if (card.choices.some((c) => eventBlocker(current, world, event.id, c.id) === "money"))
        federation.unaffordable[eventChoicePayer(event)] += 1;
    }
    const held = current.focus.filter((id) => id !== null).length;
    if (held >= 2 && federation.secondFocusTurn === null) federation.secondFocusTurn = turn;
    if (held >= 3 && federation.thirdFocusTurn === null) federation.thirdFocusTurn = turn;
    if (turn > 0) {
      resentment.turns += 1;
      resentment.peak = Math.max(resentment.peak, current.resentment.value);
      if (current.focus.includes(current.anchorCountryId)) resentment.focusTurns += 1;
      if (resentmentDrag(current.resentment.value, world) > 0) resentment.dragTurns += 1;
    }
    if (turn > 0) {
      const stance = ticketStance(current);
      stanceQuarters[stance] = (stanceQuarters[stance] ?? 0) + lastTurnQuarters;
    }
    for (const event of [...current.events.pending, ...current.events.history]) {
      const asked = event.facts.relocation;
      if (!asked) continue;
      if (!relocationAsks.has(event.id)) relocationAsks.set(event.id, null);
      if (event.resolution)
        relocationAsks.set(event.id, event.resolution.choiceId === "move" ? 0 : asked.loss);
    }
    for (const event of current.events.history) {
      const card = world.events.cards.find((c) => c.id === event.templateId);
      if (spendSeen.has(event.id) || !event.resolution) continue;
      if (!card?.choices.some((c) => c.spend !== null)) continue;
      spendSeen.add(event.id);
      const chosen = card.choices.find((c) => c.id === event.resolution?.choiceId);
      const level = chosen?.spend ?? "declined";
      const tally = spend[card.id] ?? {};
      const entry = tally[level] ?? { count: 0, cost: 0 };
      tally[level] = { count: entry.count + 1, cost: entry.cost + event.resolution.cost };
      spend[card.id] = tally;
    }
    for (const event of current.events.history)
      if (event.facts.director?.ask && event.resolution?.choiceId?.startsWith("grant"))
        grantedAsks.add(event.id);
      else if (event.facts.proposal && event.resolution?.choiceId === "accept")
        acceptedProposals.add(event.id);
    // Over the next turn's quarters, as the fans stand now: the season-end pulse fades within a
    // turn, and seasons end on turn boundaries at long turns.
    let media = 0;
    let broadcast = 0;
    for (let k = 0; k < turnLengthQuarters(current.ppTier, world.config); k += 1) {
      computeExposure({ ...current, quarter: current.quarter + k }, world).forEach(
        (exposure, i) => {
          const population = world.countries[i]?.population ?? 0;
          media += exposure.media * population;
          broadcast += exposure.broadcast * population;
        },
      );
    }
    broadcastShares.push(media > 0 ? broadcast / media : 0);
    // The seat's own media links only: a player from abroad followed at home (GDD v1.37) does not
    // make a small media market a large one.
    const seatIndex = world.countries.findIndex((c) => c.id === current.flagship.countryId);
    broadcastReaches ||=
      broadcastEffects(current, world).countryId !== null &&
      mediaReachFrom(world, seatIndex).size > 0;
    for (const country of current.countries) {
      if (!country.league) continue;
      leagueTurns += 1;
      if (country.league.health === "near-collapse") leagueNearCollapseTurns += 1;
    }
    const seat = world.countries.findIndex((c) => c.id === current.flagship.countryId);
    const seatLeague = current.countries[seat]?.league ?? null;
    if (seatLeague) {
      seatTurns += 1;
      if (seatLeague.health === "near-collapse") nearCollapseTurns += 1;
      const income = leagueIncomePerQuarter(current, world, seat);
      if (income > 0) dealIncomeShares.push(dealIncomePerQuarter(current.flagship) / income);
      const fans = current.countries[seat]?.fans[PLAYER_INDEX];
      if (
        fans &&
        income > 0 &&
        seatLeague.tier === "professional" &&
        current.ppTier === world.config.ppTiers.length
      ) {
        const seated = seatedCrowd(world, seat, seatLeague.venue.level, fans.hardcore);
        const gate =
          revenuePerQuarter(
            world,
            seat,
            "professional",
            { ...fans, hardcore: seated },
            current.ppTier,
          ).gate * ticketFactors(current, world, current.flagship.countryId).gate;
        const commercial = payingDeals(current.flagship)
          .filter((deal) => deal.slot !== "tv")
          .reduce((sum, deal) => sum + deal.annualValue / 4, 0);
        professionalMix.push({
          gate: gate / income,
          media: (income - gate - commercial) / income,
          commercial: commercial / income,
          annual: income * 4,
        });
      }
      const hardcore = current.countries[seat]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
      if (hardcore > 0) {
        const seated = seatedCrowd(world, seat, seatLeague.venue.level, hardcore);
        gateLost += 1 - seated / hardcore;
      }
      const costs = leagueCosts(current, world, seat);
      if (costs.total > 0) {
        payrollShare += costs.payroll / costs.total;
        wagesShare += costs.wages / costs.total;
      }
      if (current.flagship.offseason && levelSeason !== current.flagship.season) {
        levelSeason = current.flagship.season;
        venueLevels.push({ tier: seatLeague.tier, level: seatLeague.venue.level });
      }
      if (current.flagship.offseason && slateSeason !== current.flagship.season) {
        slateSeason = current.flagship.season;
        const before = dealSlateShare(current, world);
        const after = dealSlateShare(current, world, true);
        if (before !== null && after !== null) {
          slates.push({ tier: seatLeague.tier, before, after });
        }
      }
    }
    const rivalWorldHardcore = rivalSports.map(() => 0);
    current.countries.forEach((country, i) => {
      const population = world.countries[i]?.population ?? 1;
      const playerShare = (country.fans[PLAYER_INDEX]?.hardcore ?? 0) / population;
      if (playerShare > peakPlayerShare.value) {
        peakPlayerShare = { value: playerShare, countryId: country.countryId, turn };
      }
      rivalSports.forEach((sport, r) => {
        const low = lows[r];
        const hardcore = country.fans[sport.index]?.hardcore ?? 0;
        if (!low) return;
        rivalWorldHardcore[r] = (rivalWorldHardcore[r] ?? 0) + hardcore;
        const share = hardcore / population;
        if (share < low.lowestHardcoreShare.value) {
          low.lowestHardcoreShare = { value: share, countryId: country.countryId, turn };
        }
        const started = startHardcore[i]?.[sport.index] ?? 0;
        if (started > 0) {
          const retained = hardcore / started;
          if (retained < low.lowestRetained.value) {
            low.lowestRetained = { value: retained, countryId: country.countryId, turn };
          }
          if (hardcore === 0) low.eliminatedFrom.add(country.countryId);
        }
        if (i === anchorIndex) {
          const level = escalationIndex(country.defense[r]?.level ?? "none");
          low.peakAnchorLevel = Math.max(low.peakAnchorLevel, level);
        }
      });
    });
    rivalSports.forEach((_sport, r) => {
      const low = lows[r];
      if (low) {
        low.lowestGlobalHardcoreShare = Math.min(
          low.lowestGlobalHardcoreShare,
          (rivalWorldHardcore[r] ?? 0) / worldPopulation,
        );
      }
    });
    const anchorFans = current.countries[anchorIndex]?.fans ?? [];
    const leadingRival = Math.max(0, ...rivalSports.map((s) => anchorFans[s.index]?.hardcore ?? 0));
    if (anchorOvertakeYears === null && (anchorFans[PLAYER_INDEX]?.hardcore ?? 0) > leadingRival) {
      anchorOvertakeYears = current.quarter / QUARTERS_PER_YEAR;
    }
  };
  observe(state, 0);

  const region = plan.reversal ? newReversalFacts(plan.reversal) : null;
  const answersGiven: AnswersGiven = new Map();
  let regionFrom: number | null = null;
  let firstBackTurn: number | null = null;
  for (
    let t = 0;
    t < plan.turns && state.outcome === null && !(plan.stopAtWin && state.win.won);
    t += 1
  ) {
    if (region && plan.reversal && state.turn === plan.reversal.turn) {
      regionFrom = state.quarter;
      recordReversal(region, state, world, regionFrom);
      const { causeId, sportId, countryId } = plan.reversal;
      if (plan.reversal.start) state = startReversal(state, world, { causeId, sportId, countryId });
    }
    if (region?.forced.answer) state = forceAnswer(region, state, world);
    const landmarksBefore = state.landmarks.length;
    const step = runBot(plan.bot, state, world, {
      amend: plan.amend ?? true,
      ...(plan.dials ? { dials: plan.dials } : {}),
      ...(plan.forkSides ? { forkSides: plan.forkSides } : {}),
    });
    actions.push(...step.actions);
    // A World Championship is played by the player, before End Turn (GDD v1.58).
    federation.championship += step.state.federation.last.championship;
    const tally = (key: string) => {
      eventAnswers[key] = (eventAnswers[key] ?? 0) + 1;
    };
    let offers = state.flagship.deals.offers;
    for (const action of step.actions) {
      if (action.type === "backStar") firstBackTurn ??= state.turn;
      if (action.type === "signDeal") {
        const offer = offers.find((o) => o.id === action.offerId);
        if (offer) {
          dealsSigned[offer.slot] = (dealsSigned[offer.slot] ?? 0) + 1;
          const demand = offer.demand?.kind ?? "none";
          demandsSigned[demand] = (demandsSigned[demand] ?? 0) + 1;
          offers = offers.filter((o) => o.slot !== offer.slot || o.position !== offer.position);
        }
      }
      if (action.type !== "chooseEvent") continue;
      const event = state.events.pending.find((e) => e.id === action.eventId);
      tally(`${event?.templateId}/${action.choiceId}`);
      const settled = step.state.events.history.find((e) => e.id === action.eventId);
      ppSpentOnEvents += settled?.resolution?.cost ?? 0;
    }
    for (const event of step.state.events.pending) {
      const card = world.events.cards.find((c) => c.id === event.templateId);
      if (card?.kind === "decision") tally(`${card.id}/${card.defaultChoice}`);
    }
    tallyRewards(step.state, lateTier(step.state));
    gatherAnswers(answersGiven, step.state);
    const tierBefore = step.state.ppTier;
    const before = step.state;
    state = endTurn(step.state, world);
    if (region && regionFrom !== null) recordReversal(region, state, world, regionFrom);
    if (
      state.countries.some(
        (c) => c.countryId === state.flagship.countryId && c.league?.tier === LEAGUE_TIERS.at(-1),
      )
    ) {
      eliteTurns.able += 1;
      if (flagshipIsElite(state)) eliteTurns.held += 1;
    }
    // Levels open by investment in the quarters and by fork cards answered (GDD v1.44).
    for (const landmark of state.landmarks.slice(landmarksBefore))
      if (landmark.kind === "levelOpened")
        levelsOpened.push({ nodeId: landmark.nodeId, turn: t + 1 });
    tallyRewards(state, lateTier(before));
    // Clause judgements this turn: changes on deals still running, the final judgement of a
    // deal that ended at its term (judged just before it expired, in the same turn), walks.
    {
      const fresh = state.landmarks.slice(before.landmarks.length);
      for (const lost of fresh)
        if (lost.kind === "seasonLost")
          stoppages.push({ season: lost.season, before: seatMoney(before), after: null });
      const open = stoppages.at(-1);
      if (open && open.after === null && state.flagship.season > open.season)
        open.after = seatMoney(state);
      const now = new Map(state.flagship.deals.signed.map((deal) => [deal.id, deal]));
      const seat = state.countries.find((c) => c.countryId === state.flagship.countryId);
      const fans =
        (seat?.fans[PLAYER_INDEX]?.casual ?? 0) + (seat?.fans[PLAYER_INDEX]?.hardcore ?? 0);
      for (const deal of before.flagship.deals.signed) {
        const kind = deal.demand?.kind ?? "";
        if (!CLAUSE_KINDS.includes(kind)) continue;
        const after = now.get(deal.id);
        if (after) {
          if (after.clauseMet > deal.clauseMet) tallyClause(kind, "met");
          else if (after.clauseMisses > deal.clauseMisses) tallyClause(kind, "missed");
          continue;
        }
        if (fresh.some((l) => l.kind === "dealWalked" && l.dealId === deal.id)) {
          tallyClause(kind, "missed");
          tallyClause(kind, "walked");
        } else if (fresh.some((l) => l.kind === "dealEnded" && l.dealId === deal.id)) {
          tallyClause(kind, clauseMet(state, world, deal, fans) ? "met" : "missed");
        }
      }
    }
    if (state.ppTier > tierBefore && tierReached[state.ppTier] === undefined) {
      tierReached[state.ppTier] = { turnsCompleted: t + 1, quartersElapsed: state.quarter };
    }
    for (const problem of checkInvariants(state, world)) violations.add(problem);
    observe(state, t + 1);
    if (!plan.noPlayer) recordWindows(windows, state, world);
    if (GROWTH_TIMELINE_TURNS.includes(t + 1))
      growthTimeline.push({
        turn: t + 1,
        invested: invested(state),
        levels: state.growthNodes.length,
      });

    const snap = snapshot(state, world);
    // The PP the late income share adds a turn, at this turn's income (GDD v1.39).
    if (lateTier(state)) {
      const share = world.events.settings.lateRewards.incomeShare;
      lateRewards.incomePP += (snap.ppIncomePerTurn * share) / (1 + share);
    }
    const player = snap.sports.find((sport) => sport.kind === "player");
    if (!player) throw new Error("Snapshot has no player sport");
    if (snap.win.rank === 1 && firstTopTurn === null) firstTopTurn = t + 1;
    longestTopStreak = Math.max(longestTopStreak, snap.win.turnsHeld);
    const winTurn = state.win.won?.turn;
    if (winTurn !== undefined && t + 1 > winTurn) {
      afterWinTurns += 1;
      if (snap.win.rank === 1) afterWinTopTurns += 1;
    }
    const anchorSnap = snap.countries[anchorIndex];
    const anchorLeague = anchorSnap?.league ?? null;
    turnRows.push({
      seed: plan.seed,
      genome: plan.genomeLabel,
      bot: plan.bot,
      turn: t + 1,
      year: snap.year,
      quarterOfYear: snap.quarterOfYear,
      ppTier: snap.ppTier,
      invested: invested(state),
      focus: snap.focus.map((id) => id ?? "-").join("|"),
      countriesWithFans: snap.countries.filter((c) => c.casual + c.hardcore > 0).length,
      leagues: snap.countries.filter((c) => c.league !== null).length,
      anchorLeagueTier: anchorLeague?.tier ?? "",
      anchorHealth: anchorLeague?.health ?? "",
      anchorCash: anchorLeague?.cash ?? 0,
      playerCasual: player.casual,
      playerHardcore: player.hardcore,
      playerFandomScore: player.fandomScore,
      anchorPlayerHardcoreShare: (anchorSnap?.hardcore ?? 0) / anchorPopulation,
      playerRank: snap.win.rank,
      turnsHeld: snap.win.turnsHeld,
      nodesOwned: state.growthNodes.length,
      rivals: rivalSports.map((sport, r) => ({
        sportId: sport.id,
        anchorHardcoreShare:
          (state.countries[anchorIndex]?.fans[sport.index]?.hardcore ?? 0) / anchorPopulation,
        anchorLevel: anchorSnap?.rivals[r]?.level ?? "none",
      })),
    });
  }

  const snap = snapshot(state, world);
  const ranked = [...snap.sports]
    .filter((sport) => sport.kind !== "other")
    .sort((a, b) => b.fandomScore - a.fandomScore);
  const player = snap.sports.find((sport) => sport.kind === "player");
  if (!player) throw new Error("Snapshot has no player sport");
  const byScore = [...snap.countries].sort((a, b) => b.fandomScore - a.fandomScore);
  const byShare = [...snap.countries].sort(
    (a, b) => b.share - a.share || b.fandomScore - a.fandomScore,
  );
  const countryRows = snap.countries.map(
    (c): CountryRow => ({
      seed: plan.seed,
      genome: plan.genomeLabel,
      bot: plan.bot,
      countryId: c.countryId,
      population: c.population,
      casual: c.casual,
      hardcore: c.hardcore,
      fandomScore: c.fandomScore,
      share: c.share,
      rank: byScore.indexOf(c) + 1,
      focused: c.focused,
      exposure: c.exposure,
      affinity: c.affinity,
      accessibility: c.accessibility,
      depth: c.depth,
      rivalSimilarity: c.rivalSimilarity,
      leagueTier: c.league?.tier ?? "",
      leagueHealth: c.league?.health ?? "",
      leagueCash: c.league?.cash ?? 0,
      leaguesFolded: state.countries[snap.countries.indexOf(c)]?.leaguesFolded ?? 0,
      rivalLevels: c.rivals.map((rival) => rival.level).join("|"),
      rivalCountermoves: c.rivals.flatMap((rival) => rival.countermoves).join("|"),
    }),
  );
  const count = (kind: string) => state.landmarks.filter((l) => l.kind === kind).length;

  const combinedDefense = combinedDefensePeak(state.landmarks);
  const rivalReports = rivalSports.map((sport, r): RivalCampaignReport => {
    const rival = state.rivals[r];
    const low = lows[r];
    const mine = state.landmarks.filter((l) => "sportId" in l && l.sportId === sport.id);
    const countermoves = Object.fromEntries(COUNTERMOVES.map((kind) => [kind, 0])) as Record<
      CountermoveKind,
      number
    >;
    for (const landmark of mine) {
      if (landmark.kind === "rivalCountermove") countermoves[landmark.move] += 1;
      if (landmark.kind === "rivalRuleCopied") countermoves.ruleCopying += 1;
    }
    return {
      sportId: sport.id,
      budgetSpent: rival?.budgetSpent ?? 0,
      budgetLeft: rival?.budget ?? 0,
      escalations: mine.filter((l) => l.kind === "rivalEscalated").length,
      deescalations: mine.filter((l) => l.kind === "rivalDeescalated").length,
      countermoves,
      countermovesTotal: Object.values(countermoves).reduce((sum, n) => sum + n, 0),
      contestEscalations: mine.filter((l) => l.kind === "contestEscalated").length,
      contestCountermoves: mine.filter((l) => l.kind === "contestCountermove").length,
      contestTargeted: state.landmarks.filter(
        (l) => l.kind === "contestCountermove" && l.targetId === sport.id,
      ).length,
      finalGenomeChanges: rival
        ? Object.entries(rival.genome).filter(
            ([axis, option]) =>
              world.rivals[r]?.genome[axis as keyof Genome] !== (option as string),
          ).length
        : 0,
      peakAnchorLevel: ESCALATION_LEVELS[low?.peakAnchorLevel ?? 0] ?? "none",
      anchorHardcoreShareStart: (startHardcore[anchorIndex]?.[sport.index] ?? 0) / anchorPopulation,
      anchorHardcoreShareEnd:
        (state.countries[anchorIndex]?.fans[sport.index]?.hardcore ?? 0) / anchorPopulation,
      lowestHardcoreShare: low?.lowestHardcoreShare ?? lowest(0),
      lowestRetained: low?.lowestRetained ?? lowest(0),
      lowestGlobalHardcoreShare: low?.lowestGlobalHardcoreShare ?? 0,
      eliminatedFrom: [...(low?.eliminatedFrom ?? [])],
    };
  });

  return {
    result: {
      drift: plan.bot === "none" ? driftFacts(state, world) : null,
      reversal: region,
      reversals: reversalTally(state, world, answersGiven),
      stories: storyTally(state),
      rivalLeagues: rivalLeagueTally(state, world),
      swings: swingTally(state, world),
      starStories: starTally(state),
      traditionStories: traditionTally(state),
      rivalStars: rivalStarTally(state, world),
      rivalTraditions: rivalTraditionTally(state),
      windows,
      seed: plan.seed,
      anchorCountryId: plan.anchorCountryId,
      genome: plan.genome,
      genomeLabel: plan.genomeLabel,
      bot: plan.bot,
      turnsPlayed: state.turn - 1,
      quartersElapsed: state.quarter,
      finalYear: snap.year,
      collapsed: state.outcome !== null,
      collapseTurn: state.outcome?.turn ?? null,
      collapseQuarter: state.outcome?.quarter ?? null,
      firstTopTurn,
      wonTurn: state.win.won?.turn ?? null,
      wonYears: state.win.won ? state.win.won.quarter / QUARTERS_PER_YEAR : null,
      longestTopStreak,
      rankOneLosses: count("rankOneLost"),
      rankOneLostBeforeWin: state.landmarks.some(
        (l) =>
          l.kind === "rankOneLost" && l.turn <= (state.win.won?.turn ?? Number.POSITIVE_INFINITY),
      ),
      firstLossAfterWin: firstLossAfterWin(state),
      afterWinTurns,
      afterWinTopShare: afterWinTurns > 0 ? afterWinTopTurns / afterWinTurns : null,
      birthplaceOutlived: count("birthplaceOutlived"),
      ppTier: state.ppTier,
      peakTier: state.tierTrack.peakTier,
      invested: invested(state),
      focusActions: actions.filter((a) => a.type === "assignFocus").length,
      bailouts: actions.filter((a) => a.type === "bailoutLeague").length,
      promotions: count("leaguePromoted"),
      stepDowns: count("leagueSteppedDown"),
      leaguesFormed: count("leagueFormed"),
      // A post-win anchor collapse folds the anchor's league like any other.
      leaguesFolded: count("leagueFolded") + count("birthplaceOutlived"),
      tierDemotions: count("ppTierDown"),
      leaguesAtEnd: snap.countries.filter((c) => c.league !== null).length,
      anchorLeagueTier: state.countries[anchorIndex]?.league?.tier ?? null,
      finalFocus: snap.focus,
      player: { ...player, rank: ranked.indexOf(player) + 1 },
      rivals: snap.sports.filter((sport) => sport.kind === "rival"),
      countriesWithFans: snap.countries.filter((c) => c.casual + c.hardcore > 0).length,
      topCountries: byScore.slice(0, 10).map((c) => c.countryId),
      topCountriesByShare: byShare.slice(0, 10).map((c) => c.countryId),
      anchorHardcoreShare:
        (state.countries[anchorIndex]?.fans[PLAYER_INDEX]?.hardcore ?? 0) / anchorPopulation,
      peakPlayerHardcoreShare: peakPlayerShare,
      broadcastShare:
        broadcastShares.reduce((sum, share) => sum + share, 0) /
        Math.max(1, broadcastShares.length),
      broadcastReaches,
      anchorOvertakeYears,
      levelsOpened,
      eventAnswers,
      ppSpentOnEvents,
      lateRewards,
      flagship: (() => {
        const titles = new Map<number, number>();
        for (const season of state.flagship.seasons) {
          titles.set(season.championId, (titles.get(season.championId) ?? 0) + 1);
        }
        return {
          seasons: state.flagship.seasons.length,
          distinctChampions: titles.size,
          mostTitles: Math.max(0, ...titles.values()),
          // Close finishes (GDD v1.15 stories), and the seasons played under a salary cap with
          // theirs (GDD v1.39).
          ...(() => {
            const capped = new Set(
              state.landmarks.flatMap((l) =>
                l.kind === "agreementSigned" && l.terms.cap
                  ? Array.from({ length: l.terms.term }, (_, i) => l.season + i)
                  : [],
              ),
            );
            const seasons = state.flagship.seasons;
            const close = seasons.map((_, i) =>
              seasonStories(seasons, i, world).includes("closeFinish"),
            );
            const cappedAt = seasons.map((s) => capped.has(s.season));
            return {
              closeFinishes: close.filter(Boolean).length,
              cappedSeasons: cappedAt.filter(Boolean).length,
              cappedClose: close.filter((c, i) => c && cappedAt[i]).length,
            };
          })(),
          // Standouts who joined the flagship on their own and by the signing card (GDD v1.37).
          talentsPulled: state.landmarks.filter((l) => l.kind === "talentJoined" && !l.signed)
            .length,
          talentsSigned: state.landmarks.filter((l) => l.kind === "talentJoined" && l.signed)
            .length,
          starsMade: state.flagship.players.filter((p) => p.starSince !== null).length,
          // Backed on the offseason screen or from a breakout card (GDD v1.35).
          starsBacked:
            actions.filter((a) => a.type === "backStar").length +
            actions.filter((a) => a.type === "chooseEvent" && a.choiceId === "back").length,
          firstBackTurn,
          firstStarSeason:
            state.flagship.players.reduce<number | null>(
              (first, p) =>
                p.starSince === null ? first : Math.min(first ?? p.starSince, p.starSince),
              null,
            ) ?? null,
          // Stars playing a season, over the second half of the campaign's seasons, and the
          // backing slots at the end (GDD v1.35: one or two more stars than slots).
          starsPlaying: (() => {
            const seasons = state.flagship.seasons.map((s) => s.season);
            const late = seasons.slice(Math.floor(seasons.length / 2));
            const playing = (s: number) =>
              state.flagship.players.filter(
                (p) =>
                  p.starSince !== null &&
                  p.starSince <= s &&
                  (p.retiredSeason === null || p.retiredSeason >= s),
              ).length;
            const counts = late.map(playing).sort((a, b) => a - b);
            return counts[Math.floor(counts.length / 2)] ?? 0;
          })(),
          backingSlots:
            world.config.ppTiers.find((t) => t.tier === state.ppTier)?.backingSlots ?? 0,
        };
      })(),
      deals: {
        signed: dealsSigned,
        demandsSigned,
        breaches: state.landmarks.reduce<Record<string, number>>((counts, landmark) => {
          if (landmark.kind === "dealBroken") {
            counts[landmark.demand] = (counts[landmark.demand] ?? 0) + 1;
          }
          return counts;
        }, {}),
        incomeShare:
          dealIncomeShares.reduce((sum, share) => sum + share, 0) /
          Math.max(1, dealIncomeShares.length),
        professionalMix: professionalMix.length
          ? {
              gate: mean(professionalMix.map((m) => m.gate)),
              media: mean(professionalMix.map((m) => m.media)),
              commercial: mean(professionalMix.map((m) => m.commercial)),
              annual: mean(professionalMix.map((m) => m.annual)),
            }
          : null,
        slates,
        nearCollapseShare: nearCollapseTurns / Math.max(1, seatTurns),
        clauses,
      },
      venues: {
        gateLost: gateLost / Math.max(1, seatTurns),
        payrollShare: payrollShare / Math.max(1, seatTurns),
        wagesShare: wagesShare / Math.max(1, seatTurns),
        levels: venueLevels,
        opened: state.landmarks.filter((l) => l.kind === "venueOpened").length,
        modernized: state.landmarks.filter((l) => l.kind === "venueOpened" && l.modernized).length,
        records: state.landmarks.filter((l) => l.kind === "recordCrowd").length,
      },
      youth: {
        opened: state.landmarks.filter((l) => l.kind === "youthOpened").length,
        lostUpkeep: state.landmarks.filter((l) => l.kind === "youthLost" && l.reason === "upkeep")
          .length,
        lostTier: state.landmarks.filter((l) => l.kind === "youthLost" && l.reason === "tier")
          .length,
        levels: state.countries
          .map((country) => country.league?.youth.level ?? 0)
          .filter((level) => level > 0),
        cash: state.countries.reduce(
          (sum, country) =>
            sum + ((country.league?.youth.level ?? 0) > 0 ? (country.league?.cash ?? 0) : 0),
          0,
        ),
        ...youth,
        // Homegrown quality (step 2): at the end, national team ranks and the peak skill of named
        // players born where a program is open, against the rest; and world titles won by a
        // country whose first level had opened by that tournament's season, against its share of
        // the fields.
        homegrown: (() => {
          const opened = new Map<string, number>();
          for (const country of state.countries) {
            const first = country.league?.youth.opened[0];
            if (first !== undefined && (country.league?.youth.level ?? 0) > 0)
              opened.set(country.countryId, first);
          }
          const teams = nationalTeams(state, world);
          const ranks = { with: [] as number[], without: [] as number[] };
          teams.forEach((team, i) => {
            (opened.has(team.countryId) ? ranks.with : ranks.without).push(i + 1);
          });
          const skill = { with: [] as number[], without: [] as number[] };
          const named = [
            ...state.flagship.players.filter((p) => p.retiredSeason === null),
            ...state.standouts.players,
          ];
          for (const p of named)
            (opened.has(p.countryId) ? skill.with : skill.without).push(p.peakSkill);
          const before = (countryId: string, season: number) =>
            (opened.get(countryId) ?? Number.POSITIVE_INFINITY) <= season;
          let fields = 0;
          let fieldsWith = 0;
          let titlesWith = 0;
          const { tournaments } = state.worldChampionship;
          for (const t of tournaments) {
            fields += t.teams.length;
            fieldsWith += t.teams.filter((team) => before(team.countryId, t.season)).length;
            if (before(t.championId, t.season)) titlesWith += 1;
          }
          return { ranks, skill, fields, fieldsWith, titles: tournaments.length, titlesWith };
        })(),
      },
      // Club relocation (GDD v1.41): asks, moves and the owners' losses paid for staying.
      tickets: {
        quarters: stanceQuarters,
        raises: state.landmarks.filter(
          (l) =>
            l.kind === "ticketsSet" &&
            TICKET_STANCES.indexOf(l.to) > TICKET_STANCES.indexOf(l.from),
        ).length,
        demoted: state.landmarks.reduce(
          (sum, l) => sum + (l.kind === "ticketsSet" ? l.demoted : 0),
          0,
        ),
      },
      resentment: {
        ...resentment,
        end: state.resentment.value,
        anchorCollapse: state.outcome?.kind === "anchorCollapse",
      },
      relocation: {
        asks: relocationAsks.size,
        moves: state.landmarks.filter((l) => l.kind === "clubMoved").length,
        ownersLoss: [...relocationAsks.values()].reduce<number>(
          (sum, loss) => sum + (loss ?? 0),
          0,
        ),
      },
      directors: (() => {
        const terms = [...state.directors.past, ...state.directors.serving];
        const traits: Record<string, number> = {};
        for (const term of terms) traits[term.trait] = (traits[term.trait] ?? 0) + 1;
        return {
          served: terms.length,
          traits,
          salaryPaid: directorSalary,
          leagueCash: state.countries.reduce(
            (sum, c) =>
              c.countryId === state.flagship.countryId
                ? sum
                : sum + Math.max(0, c.league?.cash ?? 0),
            0,
          ),
          replaced: state.directors.past.filter((t) => t.reason === "replaced").length,
          scandals: state.landmarks.filter((l) => l.kind === "directorScandal").length,
          asks: state.landmarks.reduce<Record<string, number>>((all, l) => {
            if (l.kind === "directorAsk") all[l.ask] = (all[l.ask] ?? 0) + 1;
            return all;
          }, {}),
          granted: grantedAsks.size,
          resigned: state.landmarks.filter((l) => l.kind === "directorResigned").length,
          proposals: state.landmarks.filter((l) => l.kind === "ruleProposed").length,
          proposalsAccepted: acceptedProposals.size,
        };
      })(),
      federation: {
        ...federation,
        end: state.federation.cash,
        supportCuts: count("supportCut"),
        calledOff: count("championshipCalledOff"),
        tournamentSizes: state.worldChampionship.tournaments.map((entry) => entry.teams.length),
      },
      spend,
      elite: {
        ...eliteTurns,
        rank: eliteSnapshot(state, world).flagship.rank,
        won: count("eliteWon"),
        noticed: count("eliteNotice"),
        lost: count("eliteLost"),
        playersLeft: state.landmarks.filter((l) => l.kind === "eliteLost" && l.player).length,
      },
      championship: (() => {
        const { founded, tournaments } = state.worldChampionship;
        const seed = (t: (typeof tournaments)[number]) =>
          t.teams.find((team) => team.countryId === t.championId)?.seed ?? 0;
        return {
          foundedTurn: founded?.turn ?? null,
          tournaments: tournaments.length,
          seatTitles: tournaments.filter((t) => t.championId === state.flagship.countryId).length,
          champions: new Set(tournaments.map((t) => t.championId)).size,
          topSeedTitles: tournaments.filter((t) => seed(t) <= 4).length,
        };
      })(),
      money: {
        // Each league's cash at the end in years of its costs, by tier (GDD v1.39).
        cashYears: state.countries.flatMap((country, i) => {
          const league = country.league;
          if (!league) return [];
          const costs = leagueCosts(state, world, i).total;
          return [
            {
              tier: league.tier,
              cash: league.cash,
              years: costs > 0 ? league.cash / (4 * costs) : 0,
            },
          ];
        }),
        seatCash: (() => {
          const i = world.countries.findIndex((c) => c.id === state.flagship.countryId);
          return state.countries[i]?.league?.cash ?? 0;
        })(),
        folds: state.landmarks.filter((l) => l.kind === "leagueFolded").length,
        nearCollapseShare: leagueNearCollapseTurns / Math.max(1, leagueTurns),
        stoppages,
        // The players' agreements signed at the flagship (GDD v1.39).
        agreements: state.landmarks.flatMap((l) =>
          l.kind === "agreementSigned"
            ? [
                {
                  share: l.terms.share,
                  term: l.terms.term,
                  cap: l.terms.cap,
                  minWage: l.terms.minWage,
                  proposed: l.proposed,
                  stoppage: l.stoppage,
                },
              ]
            : [],
        ),
      },
      remembers: {
        players: state.hallOfFame.inductees.length,
        // Seasons since the flagship's league first turned Minor Pro (GDD v1.35: the Hall aims at
        // about one player a season from then on).
        proSeasons: (() => {
          const pro = state.landmarks.find(
            (l) =>
              l.kind === "leaguePromoted" &&
              l.to === "minor-pro" &&
              state.flagship.seasons.some((s) => s.countryId === l.countryId),
          );
          return pro ? state.flagship.seasons.filter((s) => s.quarter >= pro.quarter).length : 0;
        })(),
        firstPlayerTurn: state.hallOfFame.inductees[0]?.turn ?? null,
        // The Builders wing (GDD v1.40): inducted, and the points of every finished term that can
        // earn (wait ignored), with how many terms lasted long enough.
        builders: state.hallOfFame.builders.length,
        builderPoints: builderTerms(state, world, Number.POSITIVE_INFINITY).map((c) => c.points),
        longTerms: state.directors.past.filter(
          (term) =>
            term.toQuarter - term.fromQuarter >= world.config.hallOfFame.builders.minQuarters,
        ).length,
        chants: state.culture.traditions.filter((t) => t.type === "chant").length,
        chantsSpread: state.landmarks.filter((l) => l.kind === "chantSpread").length,
        anchorShrine: shrineWeights(state, world)[anchorIndex] ?? 0,
        cultureNodes: state.growthNodes.filter(
          (id) => world.growthTree.nodes.find((n) => n.id === id)?.category === "culture",
        ).length,
        traditionsBorn: state.landmarks.reduce<Record<string, number>>((counts, l) => {
          if (l.kind === "traditionBorn") counts[l.type] = (counts[l.type] ?? 0) + 1;
          return counts;
        }, {}),
        seasons: state.flagship.seasons.length,
      },
      amendments: state.rules.amendments.map(({ turn, axis, from, to, demoted }) => ({
        turn,
        change: `${axis} ${from}→${to}`,
        demoted,
      })),
      forkChoices: Object.fromEntries(
        world.growthTree.forks.map((fork) => [
          fork.id,
          fork.nodes.find((id) => state.growthNodes.includes(id)) ?? null,
        ]),
      ),
      growthTimeline,
      rivalReports,
      combinedDefense,
      landmarks: state.landmarks.length,
      tierReached,
      invariantViolations: [...violations],
    },
    turnRows,
    countryRows,
    finalState: state,
  };
}
