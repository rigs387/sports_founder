import { AXIS_IDS, GENOME_AXES, type GrowthCategory, type TicketStance } from "../content";
import { agreementBlocker, proposeAgreement } from "./agreement";
import {
  foundLeague,
  foundLeagueBlocker,
  pinLeague,
  programBlocker,
  setLeagueOrder,
  setWorldProgram,
} from "./budget";
import { offseasonOpen } from "./calendar";
import { playAndTell } from "./championship-cards";
import { askMore, dealAskBlocker } from "./championship-deals";
import { type PlayTo, playBlocker } from "./championship-play";
import {
  betrayGround,
  nameTrophy,
  nameTrophyBlocker,
  renameTrophy,
  renameTrophyBlocker,
} from "./culture";
import { breakDeals, signBlocker, signDeal } from "./deals";
import { replaceBlocker, replaceDirector } from "./directors";
import { eventBlocker, minorMomentIds, momentIds, resolveEvent } from "./events";
import { stepDown } from "./family";
import { marketPrice, pay, purseCash } from "./federation";
import {
  backBlocker,
  backStar,
  dropBlocker,
  dropStar,
  seatBlocker,
  seatLost,
  settleOrphanedSeat,
} from "./flagship";
import { GROWTH_TRACKS, growthFactorsAt } from "./growth";
import { offerForkCards } from "./growth-cards";
import { bulkPromotable, leagueActionReason, leagueActions } from "./league-actions";
import {
  bailoutTerms,
  demoteHardcore,
  leagueTierIndex,
  promotionTerms,
  runningCostPerQuarter,
} from "./leagues";
import { landmarks } from "./records";
import { focusHeld } from "./reversals";
import { amendBlocker, amendRule } from "./rules";
import { puristBacklash } from "./shape";
import { computeExposure } from "./spread";
import { setTickets, ticketsBlocker } from "./tickets";
import { dialsBlocker, setDials } from "./tracks";
import { offerTraditionQuestion } from "./tradition-cards";
import { askGround } from "./tradition-stories";
import {
  type AgreementTerms,
  type AxisId,
  type BroadcasterKind,
  type ChampionshipFormat,
  type GameState,
  LEAGUE_ORDERS,
  LEAGUE_TIERS,
  type LeagueOrder,
  type LeagueTierId,
  PLAYER_INDEX,
  PROGRAM_LEVELS,
  type ProgramLevel,
  type SponsorKind,
  type World,
} from "./types";
import { buildVenue, venueBlocker, venueTerms } from "./venue-actions";
import {
  callOff,
  callOffBlocker,
  foundBlocker,
  foundChampionship,
  foundingPrice,
  hostBlocker,
  pickHost,
} from "./world-championship";
import { buildYouth, youthBlocker } from "./youth";

// The player's legal actions. Every action, from the UI or a bot, goes through applyAction, which
// validates legality first, so nothing can bypass the rules.
//   collectMinorMoments  collect every minor moment waiting, in order (the game does it as they come)
//   collectMoments       collect every moment waiting, in order (the news page's Continue, GDD v1.51)
//   assignFocus     point a focus slot at a country (GDD Spread Model: focus slots, cold launches)
//   dropFocusSlot   give up a slot owed after a PP tier demotion
//   promoteLeague   promote a qualifying league, in the offseason only (GDD League tiers)
//   stepDownLeague  restructure a Near-Collapse league one tier down
//   bailoutLeague   the federation fund's cash for a league in trouble, with a cooldown
//   setDials        split Prestige income across the growth tracks (GDD v1.44)
//   moveSeat        ask to move the commissioner's seat to a Minor Pro or Professional league, in the
//                   offseason; it moves when the offseason closes (GDD v1.13, v1.24). Asking for
//                   the current seat's country cancels a pending move.
//   backStar        back a flagship star, in the offseason, for a one-time PP price
//   dropStar        drop a backed star, in the offseason; their influence is lost
//   amendRule       change one rule trait, in the offseason, once a year (GDD v1.20)
//   nameTrophy      name the flagship's newborn trophy, free, while its champion card is open
//                   (GDD v1.22)
//   foundChampionship  found and name the World Championship in the offseason, for PP
//   askChampionshipDeal  ask one of its broadcasters or sponsors for more, once
//   playChampionship  play the World Championship under way: a round, to the final, or to its end
//   pickHost        pick the next World Championship's host from the bids, in the offseason
//   renameTrophy    rename the seat's trophy in the offseason: the old trophy tradition
//                   ends and its followers' purists turn casual (GDD v1.22)
//   signDeal        sign a flagship deal offer, in the offseason; the slot's other offers are
//                   withdrawn (GDD v1.28)
//   buildVenue      start building the seat's next venue level with league cash, in the
//                   offseason, one level at a time (GDD v1.30)
//   buildYouth      start setting up a league's next youth program level with its cash, in the
//                   offseason, at the seat or a focus country, one level at a time (GDD v1.40)
//   setTickets      next season's ticket stance at the seat, in the offseason (GDD v1.40); a
//                   raise turns some hardcore fans casual when the offseason closes
//   proposeAgreement  put a players' agreement to the union, in the offseason while talks are
//                   open (GDD v1.39); one roll against the union's read, a stoppage if refused
//   replaceDirector  replace a focus country's league director with one of this offseason's
//                   candidates; severance from league cash (GDD v1.40)
//   retire          end the campaign, at any time after the win (GDD v1.38); it cannot be undone

export type Action =
  | { type: "collectMoment"; eventId: number }
  | { type: "collectMinorMoments" }
  | { type: "collectMoments" }
  | { type: "chooseEvent"; eventId: number; choiceId: string }
  /** The investment dials (GDD v1.44): whole percents for every track, adding up to 100. */
  | { type: "setDials"; dials: Record<GrowthCategory, number> }
  | { type: "assignFocus"; slot: number; countryId: string }
  | { type: "dropFocusSlot"; slot: number }
  | { type: "promoteLeague"; countryId: string }
  /** Every eligible league but the flagship, into one tier (GDD v1.34). */
  | { type: "promoteLeagues"; to: LeagueTierId }
  | { type: "stepDownLeague"; countryId: string }
  | { type: "bailoutLeague"; countryId: string }
  | { type: "moveSeat"; countryId: string }
  | { type: "backStar"; playerId: number }
  | { type: "dropStar"; playerId: number }
  | { type: "amendRule"; axis: AxisId; option: string }
  | { type: "nameTrophy"; name: string }
  | { type: "renameTrophy"; name: string }
  | { type: "foundChampionship"; name: string }
  /** The next World Championship's host and how many teams it takes (GDD v1.53). */
  | {
      type: "pickHost";
      countryId: string;
      size: number;
      format: ChampionshipFormat;
      broadcaster: BroadcasterKind;
      sponsor: SponsorKind | null;
    }
  | { type: "askChampionshipDeal"; kind: BroadcasterKind | SponsorKind }
  | { type: "playChampionship"; to: PlayTo; primeTime: number | null }
  | { type: "callOffChampionship" }
  /** The fund's budget (GDD v1.53): who gets a league first, pins, and the world program. */
  | { type: "setLeagueOrder"; order: LeagueOrder }
  | { type: "pinLeague"; countryId: string; pinned: boolean }
  /** Found a waiting country's league now, out of the fund's own cash (GDD v1.53). */
  | { type: "foundLeague"; countryId: string }
  | { type: "setWorldProgram"; level: ProgramLevel }
  | { type: "signDeal"; offerId: number }
  | { type: "buildVenue" }
  | { type: "buildYouth"; countryId: string }
  | { type: "setTickets"; stance: TicketStance }
  | { type: "proposeAgreement"; terms: AgreementTerms }
  | { type: "replaceDirector"; countryId: string; candidate: number }
  | { type: "retire" };

export class IllegalActionError extends Error {
  override name = "IllegalActionError";
  readonly action: Action;

  constructor(action: Action, reason: string) {
    super(`Illegal action ${JSON.stringify(action)}: ${reason}`);
    this.action = action;
  }
}

/**
 * The fund's price for pointing a focus slot at a country (GDD v1.44 item 12): quarters of the
 * running cost of that country's league (Amateur where there is none). A cold launch (no exposure) costs the most; existing organic exposure makes it cheaper, down to
 * exposedQuarters once exposure reaches costSaturationExposure. The cold-launch premium (the part
 * above exposedQuarters) is scaled by the growth tree's factor in that country.
 */
export function focusCostFromExposure(
  organicExposure: number,
  state: Pick<GameState, "countries" | "growthNodes" | "growth">,
  world: World,
  countryIndex: number,
): number {
  const { focus } = world.config;
  const level = Math.min(1, organicExposure / focus.costSaturationExposure);
  const premium = growthFactorsAt(world, state, countryIndex).coldLaunchPremium;
  const quarters =
    focus.exposedQuarters +
    (focus.coldLaunchQuarters - focus.exposedQuarters) * (1 - level) * premium;
  return marketPrice(state, world, countryIndex, quarters);
}

export function focusCost(state: GameState, world: World, countryId: string): number {
  const index = countryIndexOf(world, countryId);
  if (index < 0) throw new Error(`Unknown country "${countryId}"`);
  const exposure = computeExposure(state, world)[index];
  return focusCostFromExposure(exposure?.organic ?? 0, state, world, index);
}

function countryIndexOf(world: World, countryId: string): number {
  return world.countries.findIndex((country) => country.id === countryId);
}

const money = (value: number) => value.toFixed(1);

/** Returns why an action is illegal, or null if it is legal. */
export function checkAction(state: GameState, world: World, action: Action): string | null {
  if (state.outcome !== null) return "the campaign has ended";
  if (action.type === "retire")
    return state.win.won === null ? "you can retire only after the win" : null;
  if (action.type === "collectMinorMoments")
    return minorMomentIds(state, world).length === 0 ? "no minor moment waits" : null;
  if (action.type === "collectMoments")
    return momentIds(state, world).length === 0 ? "no moment waits" : null;
  if (action.type === "collectMoment" || action.type === "chooseEvent")
    return eventBlocker(
      state,
      world,
      action.eventId,
      action.type === "chooseEvent" ? action.choiceId : null,
    );

  if (action.type === "setDials") return dialsBlocker(action.dials);

  if (action.type === "dropFocusSlot") {
    if (state.tierTrack.slotsToDrop <= 0) return "no focus slot needs to be dropped";
    if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= state.focus.length) {
      return `slot ${action.slot} does not exist`;
    }
    // A reversal's answer holds its slot (GDD v1.49) while another can go.
    if (
      focusHeld(state, world, state.focus[action.slot] ?? null) &&
      state.focus.some((id) => !focusHeld(state, world, id))
    )
      return `slot ${action.slot} is held by an answer to a reversal`;
    return null;
  }

  if (action.type === "assignFocus") {
    if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= state.focus.length) {
      return `slot ${action.slot} does not exist (you have ${state.focus.length} focus slot(s) at PP tier ${state.ppTier})`;
    }
    if (countryIndexOf(world, action.countryId) < 0) {
      return `unknown country "${action.countryId}"`;
    }
    if (state.focus.includes(action.countryId)) {
      return `"${action.countryId}" already has a focus slot`;
    }
    if (focusHeld(state, world, state.focus[action.slot] ?? null))
      return `slot ${action.slot} is held by an answer to a reversal`;
    const cost = focusCost(state, world, action.countryId);
    if (purseCash(state, "fund") < cost)
      return `the federation fund is short: costs ${money(cost)}, it has ${money(purseCash(state, "fund"))}`;
    return null;
  }

  if (action.type === "amendRule") {
    if (!(AXIS_IDS as readonly string[]).includes(action.axis))
      return `unknown trait "${action.axis}"`;
    if (!(GENOME_AXES[action.axis].options as readonly string[]).includes(action.option))
      return `"${action.option}" is not an option of ${action.axis}`;
    switch (amendBlocker(state, world, action.axis, action.option)) {
      case "window":
        return "rules can only be amended in the offseason";
      case "thisYear":
        return "the rules have already been amended this year";
      case "identity":
        return `${action.axis} is an identity trait and never changes`;
      case "same":
        return `${action.axis} is already ${action.option}`;
      case null:
        return null;
    }
  }
  if (action.type === "nameTrophy") {
    switch (nameTrophyBlocker(state, world, action.name)) {
      case "none":
        return "there is no newborn trophy to name";
      case "name":
        return "the trophy's name is too short or too long";
      case null:
        return null;
    }
  }
  if (action.type === "foundChampionship") {
    switch (foundBlocker(state, world, action.name)) {
      case "founded":
        return "the World Championship is already founded";
      case "window":
        return "the World Championship can only be founded in the offseason";
      case "teams":
        return "too few countries can field a national team";
      case "name":
        return "the championship's name is too short or too long";
      case "fund":
        return `the federation fund is short: costs ${money(foundingPrice(state, world))}, it has ${money(state.federation.cash)}`;
      case null:
        return null;
    }
  }
  if (action.type === "callOffChampionship") {
    switch (callOffBlocker(state)) {
      case "none":
        return "no World Championship is waiting for a host";
      case "chosen":
        return "the next World Championship already has its host";
      case "window":
        return "a World Championship can only be called off in the offseason";
      case null:
        return null;
    }
  }
  if (action.type === "setLeagueOrder")
    return LEAGUE_ORDERS.includes(action.order) ? null : `unknown order "${action.order}"`;
  if (action.type === "foundLeague") {
    switch (foundLeagueBlocker(state, world, action.countryId)) {
      case "waiting":
        return `"${action.countryId}" is not waiting for a league`;
      case "fund":
        return "the federation fund cannot pay for a league there";
      case null:
        return null;
    }
  }
  if (action.type === "pinLeague") {
    if (countryIndexOf(world, action.countryId) < 0) return `unknown country "${action.countryId}"`;
    return state.budget.pins.includes(action.countryId) === action.pinned
      ? `"${action.countryId}" is ${action.pinned ? "already" : "not"} pinned`
      : null;
  }
  if (action.type === "setWorldProgram") {
    if (!PROGRAM_LEVELS.includes(action.level)) return `unknown program level "${action.level}"`;
    switch (programBlocker(state, world)) {
      case "tier":
        return "the world program has not started";
      case "window":
        return "the world program can only be changed in the offseason";
      case null:
        return null;
    }
  }
  if (action.type === "pickHost") {
    switch (
      hostBlocker(
        state,
        world,
        action.countryId,
        action.size,
        action.format,
        action.broadcaster,
        action.sponsor,
      )
    ) {
      case "none":
        return "no bids to host the World Championship are on the table";
      case "window":
        return "a host can only be picked in the offseason";
      case "chosen":
        return "the next World Championship already has its host";
      case "bidder":
        return `"${action.countryId}" did not bid to host`;
      case "size":
        return `a tournament of ${action.size} teams cannot be played`;
      case "deal":
        return "that broadcaster or sponsor is not on the table";
      case "format":
        return `a tournament of ${action.size} teams cannot start with groups`;
      case "fund":
        return "the federation fund cannot pay its share of the tournament";
      case null:
        return null;
    }
  }
  if (action.type === "askChampionshipDeal") {
    switch (dealAskBlocker(state, action.kind)) {
      case "none":
        return "that offer is not on the table";
      case "asked":
        return "that offer was already asked for more";
      case "public":
        return "the public broadcaster never pays more";
      case null:
        return null;
    }
  }
  if (action.type === "playChampionship") {
    switch (playBlocker(state, action.primeTime)) {
      case "none":
        return "no World Championship is being played";
      case "match":
        return "there is no such match to put in prime time";
      case "network":
        return "the network picks the prime-time match";
      case null:
        return null;
    }
  }
  if (action.type === "renameTrophy") {
    const open = offseasonOpen(state);
    switch (renameTrophyBlocker(state, world, action.name, open)) {
      case "trophy":
        return "the league at the seat has no trophy";
      case "naming":
        return "the newborn trophy is named for free (nameTrophy)";
      case "window":
        return "the trophy can only be renamed in the offseason";
      case "name":
        return "the trophy's name is too short or too long";
      case "same":
        return "the trophy already has that name";
      case null:
        return null;
    }
  }
  if (action.type === "proposeAgreement") {
    switch (agreementBlocker(state, world, action.terms)) {
      case "window":
        return "an agreement is negotiated only in the offseason";
      case "union":
        return "there is no union before the seat's league is Minor Pro";
      case "inForce":
        return "the agreement in force still covers next season";
      case "terms":
        return "those terms are not on the table";
      case null:
        return null;
    }
  }
  if (action.type === "replaceDirector") {
    switch (replaceBlocker(state, world, action.countryId, action.candidate)) {
      case "offseason":
        return "a director is replaced only in the offseason";
      case "noDirector":
        return "that league has no director";
      case "candidate":
        return "no such candidate this offseason";
      case "cash":
        return "the league cannot pay the severance";
      case null:
        return null;
    }
  }
  if (action.type === "backStar") return backBlocker(state, world, action.playerId);
  if (action.type === "signDeal") {
    switch (signBlocker(state, action.offerId)) {
      case "window":
        return "deals are signed only in the offseason";
      case "offer":
        return `no deal offer #${action.offerId} is on the table`;
      case null:
        return null;
    }
  }
  if (action.type === "dropStar") return dropBlocker(state, world, action.playerId);
  if (action.type === "setTickets") {
    switch (ticketsBlocker(state, world, action.stance)) {
      case "window":
        return "ticket prices are set only in the offseason";
      case "league":
        return "the seat has no league or the stance is unknown";
      case null:
        return null;
    }
  }
  if (action.type === "buildYouth") {
    switch (youthBlocker(state, world, action.countryId)) {
      case "window":
        return "youth programs are built only in the offseason";
      case "league":
        return "that country has no league";
      case "focus":
        return "only the seat and focus countries can build youth programs";
      case "cap":
        return "the youth program is at the top level for its league tier";
      case "building":
        return "a youth level is already being set up";
      case "cash":
        return "the league cannot afford the next youth level";
      case null:
        return null;
    }
  }
  if (action.type === "buildVenue") {
    switch (venueBlocker(state, world)) {
      case "window":
        return "venues are built only in the offseason";
      case "league":
        return "the seat's country has no league";
      case "top":
        return "the venue is already at the top level";
      case "building":
        return "a venue level is already being built";
      case "cash":
        return "the league cannot afford the next venue level";
      case null:
        return null;
    }
  }

  if (action.type === "moveSeat") {
    if (countryIndexOf(world, action.countryId) < 0) return `unknown country "${action.countryId}"`;
    if (action.countryId === state.flagship.countryId) {
      // A seat league stepped down below Minor Pro cannot keep the seat (GDD v1.40).
      if (seatLost(state, world))
        return "the seat's league is below Minor Pro: the seat must leave";
      return state.flagship.pendingCountryId !== null ? null : "the seat is already there";
    }
    switch (seatBlocker(state, world, action.countryId, offseasonOpen(state))) {
      case "window":
        return "the seat can only move in the offseason";
      case "same":
        return "the seat is already there";
      case "league":
        return `"${action.countryId}" has no league`;
      case "tier":
        return "only a Minor Pro or Professional league can take the seat";
      case null:
        return null;
    }
  }

  if (action.type === "promoteLeagues") {
    if (!offseasonOpen(state)) return "leagues can only be promoted in the offseason";
    if (bulkPromotable(state, world, action.to).length === 0)
      return `no league can be promoted to ${action.to} now`;
    return null;
  }

  if (
    action.type !== "promoteLeague" &&
    action.type !== "stepDownLeague" &&
    action.type !== "bailoutLeague"
  ) {
    return `unknown action type "${String((action as { type: unknown }).type)}"`;
  }
  const index = countryIndexOf(world, action.countryId);
  if (index < 0) return `unknown country "${action.countryId}"`;
  const country = state.countries[index];
  const league = country?.league ?? null;
  if (!country || league === null) return `"${action.countryId}" has no league`;

  const options = leagueActions(state, world, index);
  if (!options) throw new Error("unreachable: league was checked");
  return leagueActionReason(options[action.type].blocker);
}

/**
 * Applies a legal action. Throws IllegalActionError otherwise. Pure: returns a new state. A deal
 * whose demand the action breaks (a step-down below a tier floor) ends at once (GDD v1.28).
 */
export function applyAction(state: GameState, world: World, action: Action): GameState {
  const reason = checkAction(state, world, action);
  if (reason !== null) throw new IllegalActionError(action, reason);
  // An orphaned seat moves as soon as its card is answered (GDD v1.40).
  return breakDeals(settleOrphanedSeat(applyLegal(state, world, action), world), world);
}

/** A reward that brings a growth track to its fork offers the fork's card now, not next turn. */
function offerNewForks(before: GameState, after: GameState, world: World): GameState {
  const reached = GROWTH_TRACKS.some(
    (track) =>
      after.growth[track].waiting !== null &&
      after.growth[track].waiting !== before.growth[track].waiting,
  );
  return reached ? { ...after, events: offerForkCards(after, world, after.events) } : after;
}

function applyLegal(state: GameState, world: World, action: Action): GameState {
  switch (action.type) {
    case "collectMoment":
      return resolveEvent(state, world, action.eventId, null);
    case "collectMinorMoments":
    case "collectMoments":
      return offerNewForks(
        state,
        (action.type === "collectMoments" ? momentIds : minorMomentIds)(state, world).reduce(
          (next, eventId) => resolveEvent(next, world, eventId, null),
          state,
        ),
        world,
      );
    case "chooseEvent":
      return resolveEvent(state, world, action.eventId, action.choiceId);
    case "setDials":
      return setDials(state, action.dials);
    case "assignFocus": {
      const cost = focusCost(state, world, action.countryId);
      const focus = [...state.focus];
      focus[action.slot] = action.countryId;
      return { ...pay(state, "fund", cost), focus };
    }
    case "dropFocusSlot":
      return {
        ...state,
        focus: state.focus.filter((_, slot) => slot !== action.slot),
        tierTrack: { ...state.tierTrack, slotsToDrop: state.tierTrack.slotsToDrop - 1 },
      };
    case "promoteLeague":
      return updateLeague(state, world, action.countryId, (country, index) => {
        const league = country.league;
        const terms = league ? promotionTerms(world, index, league.tier, state) : null;
        if (!league || !terms) throw new Error("unreachable: promotion was checked");
        return {
          country: {
            ...country,
            // Investors fund the step up (GDD v1.34).
            league: { ...league, tier: terms.to, cash: league.cash + terms.investment },
          },
          landmark: landmarks.leaguePromoted(
            state.turn,
            state.quarter,
            country.countryId,
            league.tier,
            terms.to,
          ),
        };
      });
    case "promoteLeagues":
      // One promotion each, in content order, as if each were promoted on its own.
      return bulkPromotable(state, world, action.to).reduce(
        (next, countryId) => applyLegal(next, world, { type: "promoteLeague", countryId }),
        state,
      );
    case "stepDownLeague": {
      const stepped = updateLeague(state, world, action.countryId, (country) => {
        const league = country.league;
        const to = league ? LEAGUE_TIERS[leagueTierIndex(league.tier) - 1] : undefined;
        if (!league || to === undefined) throw new Error("unreachable: step-down was checked");
        const fans = country.fans.map((sport, sportIndex) =>
          sportIndex === PLAYER_INDEX
            ? demoteHardcore(sport, world.config.leagues.stepDown.hardcoreDemotionShare)
            : sport,
        );
        return {
          country: {
            ...country,
            fans,
            league: {
              ...league,
              tier: to,
              health: "struggling",
              // A restructure is a clean slate for the hardcore trend.
              hardcoreAtLastEval: fans[PLAYER_INDEX]?.hardcore ?? 0,
            },
          },
          landmark: landmarks.leagueSteppedDown(
            state.turn,
            state.quarter,
            country.countryId,
            league.tier,
            to,
          ),
        };
      });
      // A seat league abroad below Minor Pro loses the seat (GDD v1.40): it goes home when the
      // offseason closes, unless a move to another eligible league is asked for.
      return seatLost(stepped, world) && stepped.flagship.pendingCountryId === null
        ? {
            ...stepped,
            flagship: { ...stepped.flagship, pendingCountryId: stepped.anchorCountryId },
          }
        : stepped;
    }
    case "amendRule":
      return amendRule(state, world, action.axis, action.option);
    case "nameTrophy":
      return nameTrophy(state, action.name);
    case "renameTrophy":
      return renameTrophy(state, world, action.name);
    case "foundChampionship":
      return foundChampionship(state, world, action.name);
    case "pickHost":
      return pickHost(
        state,
        world,
        action.countryId,
        action.size,
        action.format,
        action.broadcaster,
        action.sponsor,
      );
    case "askChampionshipDeal":
      return askMore(state, world, action.kind);
    case "playChampionship":
      return playAndTell(state, world, action.to, action.primeTime);
    case "callOffChampionship":
      return callOff(state, world);
    case "setLeagueOrder":
      return setLeagueOrder(state, action.order);
    case "foundLeague":
      return foundLeague(state, world, action.countryId);
    case "pinLeague":
      return pinLeague(state, action.countryId, action.pinned);
    case "setWorldProgram":
      return setWorldProgram(state, action.level);
    case "backStar":
      return backStar(state, world, action.playerId);
    case "signDeal": {
      // Naming rights on a famous or founding ground betray it (GDD v1.28).
      const offer = state.flagship.deals.offers.find((o) => o.id === action.offerId);
      const signed = signDeal(state, action.offerId);
      return offer?.slot === "namingRights" ? betrayGround(signed, world, offer.position) : signed;
    }
    case "dropStar":
      return dropStar(state, world, action.playerId);
    case "buildVenue": {
      const price = venueTerms(state, world)?.price ?? 0;
      const ordered = buildVenue(state, world);
      // An old ground in the way asks at once (GDD v1.60).
      const asked = askGround(ordered, world, price);
      return asked ? offerTraditionQuestion(asked.state, world, asked.story) : ordered;
    }
    case "buildYouth":
      return buildYouth(state, world, action.countryId);
    case "setTickets":
      return setTickets(state, action.stance);
    case "proposeAgreement":
      return proposeAgreement(state, world, action.terms);
    case "replaceDirector":
      return replaceDirector(state, world, action.countryId, action.candidate);
    case "retire":
      // A World Championship under way is played to its end first (GDD v1.58).
      // Retiring is the family's last head stepping down (GDD v1.40).
      return {
        ...stepDown(playAndTell(state, world, "result")),
        outcome: {
          kind: "retired",
          turn: state.turn,
          quarter: state.quarter,
          countryId: state.anchorCountryId,
        },
      };
    case "moveSeat":
      return {
        ...state,
        flagship: {
          ...state.flagship,
          pendingCountryId: action.countryId === state.flagship.countryId ? null : action.countryId,
        },
      };
    case "bailoutLeague": {
      const index = countryIndexOf(world, action.countryId);
      const terms = bailoutTerms(state, world, index);
      const next = updateLeague(state, world, action.countryId, (country) => {
        const league = country.league;
        if (!league) throw new Error("unreachable: bailout was checked");
        return {
          country: {
            ...country,
            league: {
              ...league,
              cash: league.cash + terms.cash,
              bailoutReadyQuarter: state.quarter + world.config.leagues.bailout.cooldownQuarters,
            },
          },
          landmark: null,
        };
      });
      return pay(next, "fund", terms.cash);
    }
  }
}

function updateLeague(
  state: GameState,
  world: World,
  countryId: string,
  change: (
    country: GameState["countries"][number],
    index: number,
  ) => {
    country: GameState["countries"][number];
    landmark: GameState["landmarks"][number] | null;
  },
): GameState {
  const index = countryIndexOf(world, countryId);
  const country = state.countries[index];
  if (!country) throw new Error(`Unknown country "${countryId}"`);
  const result = change(country, index);
  const countries = [...state.countries];
  countries[index] = result.country;
  return {
    ...state,
    countries,
    landmarks: result.landmark ? [...state.landmarks, result.landmark] : state.landmarks,
  };
}

/** Running cost per quarter of a country's current league, or 0 without one. */
export function leagueRunningCost(state: GameState, world: World, countryId: string): number {
  const index = countryIndexOf(world, countryId);
  const league = state.countries[index]?.league;
  return league ? runningCostPerQuarter(world, index, league.tier, state) : 0;
}
