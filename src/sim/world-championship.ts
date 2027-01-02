import { offseasonOpen, QUARTERS_PER_YEAR, seasonOver, yearOfQuarter } from "./calendar";
import {
  dealAskBlocker,
  drawOffers,
  networkPick,
  offerOf,
  offerWorth,
  paidAtOnce,
  signedDeals,
  sponsorCount,
} from "./championship-deals";
import {
  drawProblems,
  fieldSizes,
  finalNext,
  formatFits,
  nextMatches,
  openChampionship,
  tiredPlayers,
} from "./championship-play";
import { leagueIncomePerQuarter } from "./deals";
import { fundPrice, pay, payFederation } from "./federation";
import { tidyName } from "./identity";
import { demoteCasual, runningCostPerQuarter } from "./leagues";
import { type NationalTeam, nationalTeams } from "./national-teams";
import { landmarks } from "./records";
import { createRngState, nextFloat, restoreRng, saveRng } from "./rng";
import {
  type BroadcasterKind,
  type ChampionshipBid,
  type ChampionshipDeals,
  type ChampionshipDraw,
  type ChampionshipFormat,
  type ChampionshipTournament,
  type GameState,
  PLAYER_INDEX,
  type SponsorKind,
  type World,
  type WorldChampionshipState,
} from "./types";

// The World Championship (GDD v1.37): the sport's own tournament of national teams. This file
// holds its founding, its calendar, its hosts and its bill; `championship-play.ts` plays it.
//
// The calendar runs on flagship seasons: a tournament is played as the offseason after a season
// opens (GDD v1.58), a turn after the flagship's champion. The one founded in an offseason follows
// the season about to start, then one every `everySeasons`. Countries bid in the offseason a year
// before, and the player picks the host, the size and the format there.
//
// Staging one costs money (GDD v1.53): `billQuarters` of the running costs of the leagues that
// enter, less what the host's league bid. The fund pays when the host is picked, from what the
// budget set aside first. Groups cost `groups.bill` times a straight knockout of the same size.

const CHAMPIONSHIP_STREAM = 0x1f83_d9ab;

export function newWorldChampionship(seed: number): WorldChampionshipState {
  return {
    rng: createRngState((seed ^ CHAMPIONSHIP_STREAM) >>> 0),
    founded: null,
    nextSeason: null,
    bids: [],
    hostId: null,
    size: null,
    format: null,
    offers: null,
    deals: null,
    live: null,
    tournaments: [],
    lifts: [],
  };
}

/** The size planned for where nobody has chosen: the largest up to `usualSize`. */
function usualSize(teams: number, world: World): number | undefined {
  const sizes = fieldSizes(teams, world);
  return sizes.find((size) => size <= world.config.worldChampionship.usualSize) ?? sizes.at(-1);
}

/** What staging a tournament of the strongest `size` teams costs, before any bid. */
export function stagingPrice(
  state: GameState,
  world: World,
  size: number,
  teams: readonly NationalTeam[] = nationalTeams(state, world),
  format: ChampionshipFormat = "knockout",
): number {
  const entering = new Set(teams.slice(0, size).map((team) => team.countryId));
  let cost = 0;
  state.countries.forEach((country, index) => {
    if (country.league && entering.has(country.countryId))
      cost += runningCostPerQuarter(world, index, country.league.tier, state);
  });
  const { billQuarters, groups } = world.config.worldChampionship;
  return billQuarters * cost * (format === "groups" ? groups.bill : 1);
}

/** What is left of a price once the public broadcaster, who always offers, has paid. */
const afterDeals = (world: World, price: number) =>
  Math.max(0, price - paidAtOnce(signedDeals(null, world, price, "public", null)));

/** What a bid takes off the bill at a price: never more than `offers.maxShare` of it. */
export function bidWorth(world: World, price: number, cash: number): number {
  return Math.min(cash, world.config.worldChampionship.offers.maxShare * price);
}

/** The most a country's league can offer: quarters of its income, never more than its cash. */
function bestOffer(state: GameState, world: World, index: number): number {
  const country = state.countries[index];
  if (!country?.league) return 0;
  const income = leagueIncomePerQuarter(state, world, index, country);
  return Math.max(
    0,
    Math.min(country.league.cash, world.config.worldChampionship.offers.incomeQuarters * income),
  );
}

/** The money the fund can stage a tournament with: set aside for it, then its cash. */
export function stagingPurse(state: Pick<GameState, "budget" | "federation">): number {
  return state.budget.championshipCash + state.federation.cash;
}

/**
 * The next tournament's bill still to be paid, at the usual size, and the quarters until its
 * bids arrive; null before founding or once the coming one is paid for and the next unknown.
 */
export function championshipBill(
  state: GameState,
  world: World,
): { price: number; quarters: number } | null {
  const { founded, nextSeason, hostId } = state.worldChampionship;
  if (founded === null || nextSeason === null) return null;
  const teams = nationalTeams(state, world);
  const size = usualSize(teams.length, world);
  if (size === undefined) return null;
  const seasons =
    nextSeason -
    state.flagship.season +
    (hostId === null ? 0 : world.config.worldChampionship.everySeasons);
  // Bids are paid in the offseason before the tournament's season, a quarter after a season ends.
  const { flagship } = state;
  const toOffseason = flagship.offseason
    ? 0
    : seasonOver(state)
      ? 1
      : flagship.seasonQuarters - flagship.quartersPlayed + 1 - QUARTERS_PER_YEAR;
  return {
    price: afterDeals(world, stagingPrice(state, world, size, teams)),
    quarters: Math.max(0, seasons * QUARTERS_PER_YEAR + toOffseason),
  };
}

/** What founding costs the federation fund now: quarters of its income (GDD v1.44). */
export function foundingPrice(state: GameState, world: World): number {
  return fundPrice(state, world, world.config.worldChampionship.foundingQuarters);
}

function nameProblem(world: World, name: string): boolean {
  const tidy = tidyName(name);
  const { nameMinLength, trophyNameMaxLength } = world.config.identity;
  return tidy.length < nameMinLength || tidy.length > trophyNameMaxLength;
}

/** Why the championship cannot be founded now, or null when it can. */
export type FoundBlocker = "founded" | "window" | "teams" | "name" | "fund";
export function foundBlocker(state: GameState, world: World, name: string): FoundBlocker | null {
  if (state.worldChampionship.founded !== null) return "founded";
  if (!offseasonOpen(state)) return "window";
  if (nationalTeams(state, world).length < world.config.worldChampionship.foundingTeams)
    return "teams";
  if (nameProblem(world, name)) return "name";
  return state.federation.cash < foundingPrice(state, world) ? "fund" : null;
}

/** Wealth level, then population: the order bidders are ranked by when the player does not pick. */
function wealthiest(world: World, countryIds: readonly string[]): string | undefined {
  const rank = (id: string) => {
    const index = world.countries.findIndex((country) => country.id === id);
    return {
      wealth: world.derived[index]?.wealthLevel ?? 0,
      population: world.countries[index]?.population ?? 0,
    };
  };
  return [...countryIds].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return y.wealth - x.wealth || y.population - x.population || a.localeCompare(b);
  })[0];
}

/**
 * The bids for the next tournament (GDD v1.37): a few countries with a league, drawn without
 * repeats by wealth (bidWealthBase ^ wealth level), never the last host. Each offers part of its
 * league's income (GDD v1.53), and only one that can cover `offers.minShare` of the full price may
 * bid; where none can, the best offers there are come forward.
 */
function drawBids(state: GameState, world: World): GameState {
  const championship = state.worldChampionship;
  const rules = world.config.worldChampionship;
  const rng = restoreRng(championship.rng);
  const lastHost = championship.tournaments.at(-1)?.hostId;
  const teams = nationalTeams(state, world);
  const price = stagingPrice(state, world, usualSize(teams.length, world) ?? 0, teams);
  const least = rules.offers.minShare * price;
  const able = state.countries.flatMap((country, index) =>
    country.league && country.countryId !== lastHost
      ? [
          {
            countryId: country.countryId,
            weight: rules.bidWealthBase ** (world.derived[index]?.wealthLevel ?? 0),
            best: bestOffer(state, world, index),
          },
        ]
      : [],
  );
  const covering = able.filter((entry) => entry.best >= least);
  const pool =
    covering.length > 0 ? covering : able.sort((a, b) => b.best - a.best).slice(0, rules.bids.min);
  const wanted =
    rules.bids.min + Math.floor(nextFloat(rng) * (rules.bids.max - rules.bids.min + 1));
  const bids: ChampionshipBid[] = [];
  while (bids.length < wanted && pool.length > 0) {
    let roll = nextFloat(rng) * pool.reduce((sum, entry) => sum + entry.weight, 0);
    let pick = pool.length - 1;
    for (let i = 0; i < pool.length; i += 1) {
      roll -= pool[i]?.weight ?? 0;
      if (roll < 0) {
        pick = i;
        break;
      }
    }
    const [chosen] = pool.splice(pick, 1);
    if (!chosen) continue;
    const { minRoll } = rules.offers;
    const offer = chosen.best * (minRoll + (1 - minRoll) * nextFloat(rng));
    bids.push({
      countryId: chosen.countryId,
      cash: Math.min(chosen.best, Math.max(least, offer)),
    });
  }
  const field = teams.slice(0, usualSize(teams.length, world) ?? 0).map((team) => team.countryId);
  const offers = drawOffers(world, field, rng);
  return { ...state, worldChampionship: { ...championship, rng: saveRng(rng), bids, offers } };
}

/** Whether the bids for the next tournament are due: its offseason is open and nothing is set. */
function bidsDue(state: GameState): boolean {
  const championship = state.worldChampionship;
  return (
    championship.founded !== null &&
    offseasonOpen(state) &&
    championship.nextSeason === state.flagship.season &&
    championship.hostId === null &&
    championship.bids.length === 0
  );
}

/**
 * Founds the World Championship (checked by the caller): the price is paid, the first tournament
 * is set for the end of the season about to start, and its bids arrive at once.
 */
export function foundChampionship(state: GameState, world: World, name: string): GameState {
  const founded: GameState = {
    ...pay(state, "fund", foundingPrice(state, world)),
    worldChampionship: {
      ...state.worldChampionship,
      founded: {
        name: tidyName(name),
        turn: state.turn,
        year: yearOfQuarter(state.quarter, world.config),
      },
      nextSeason: state.flagship.season,
    },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipFounded(state.turn, state.quarter, state.flagship.countryId),
    ],
  };
  return drawBids(founded, world);
}

/** Why a country cannot be picked as host now, or null when it can. */
export type HostBlocker =
  | "none"
  | "window"
  | "chosen"
  | "bidder"
  | "size"
  | "format"
  | "deal"
  | "fund";
export function hostBlocker(
  state: GameState,
  world: World,
  countryId: string,
  size: number,
  format: ChampionshipFormat = "knockout",
  broadcaster: BroadcasterKind = "public",
  sponsor: SponsorKind | null = null,
): HostBlocker | null {
  const championship = state.worldChampionship;
  if (championship.founded === null) return "none";
  if (championship.hostId !== null) return "chosen";
  if (championship.bids.length === 0) return "none";
  if (!offseasonOpen(state)) return "window";
  const bid = championship.bids.find((entry) => entry.countryId === countryId);
  if (!bid) return "bidder";
  const teams = nationalTeams(state, world);
  if (!fieldSizes(teams.length, world).includes(size)) return "size";
  if (!formatFits(size, format, world)) return "format";
  const { offers } = championship;
  if (!offerOf(offers, broadcaster) || (sponsor !== null && !offerOf(offers, sponsor)))
    return "deal";
  const price = stagingPrice(state, world, size, teams, format);
  const signed = paidAtOnce(signedDeals(offers, world, price, broadcaster, sponsor));
  return stagingPurse(state) < price - bidWorth(world, price, bid.cash) - signed ? "fund" : null;
}

/** Sets the host and pays the bill: the host's league its bid, the deals theirs, the fund the rest. */
function setHost(
  state: GameState,
  world: World,
  bid: ChampionshipBid,
  size: number,
  format: ChampionshipFormat,
  picked: boolean,
  broadcaster: BroadcasterKind = "public",
  sponsor: SponsorKind | null = null,
): GameState {
  const { countryId } = bid;
  const price = stagingPrice(state, world, size, nationalTeams(state, world), format);
  const share = bidWorth(world, price, bid.cash);
  const deals = signedDeals(state.worldChampionship.offers, world, price, broadcaster, sponsor);
  const owed = Math.max(0, price - share - paidAtOnce(deals));
  const saved = Math.min(state.budget.championshipCash, owed);
  const paid = pay(state, "fund", owed - saved);
  return {
    ...paid,
    budget: { ...paid.budget, championshipCash: paid.budget.championshipCash - saved },
    countries: paid.countries.map((country) =>
      country.countryId === countryId && country.league
        ? { ...country, league: { ...country.league, cash: country.league.cash - share } }
        : country,
    ),
    worldChampionship: {
      ...state.worldChampionship,
      hostId: countryId,
      size,
      format,
      deals,
      bids: [],
      offers: null,
    },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipHost(
        state.turn,
        state.quarter,
        countryId,
        state.worldChampionship.nextSeason ?? state.flagship.season,
        picked,
      ),
    ],
  };
}

/** The player picks the host, size, format and deals (checked by the caller), for good. */
export function pickHost(
  state: GameState,
  world: World,
  countryId: string,
  size: number,
  format: ChampionshipFormat = "knockout",
  broadcaster: BroadcasterKind = "public",
  sponsor: SponsorKind | null = null,
): GameState {
  const bid = state.worldChampionship.bids.find((entry) => entry.countryId === countryId);
  return bid ? setHost(state, world, bid, size, format, true, broadcaster, sponsor) : state;
}

/** The largest usual tournament the fund can stage on a bid, or null when it cannot stage any. */
function largestAffordable(state: GameState, world: World, bid: ChampionshipBid): number | null {
  const teams = nationalTeams(state, world);
  const usual = usualSize(teams.length, world) ?? 0;
  return (
    fieldSizes(teams.length, world).find((size) => {
      if (size > usual) return false;
      const price = stagingPrice(state, world, size, teams);
      return stagingPurse(state) >= afterDeals(world, price) - bidWorth(world, price, bid.cash);
    }) ?? null
  );
}

/** What a country that did not bid would offer if a director asks for it (GDD v1.41). */
function askedBid(state: GameState, world: World, countryId: string): ChampionshipBid {
  const index = world.countries.findIndex((country) => country.id === countryId);
  return (
    state.worldChampionship.bids.find((bid) => bid.countryId === countryId) ?? {
      countryId,
      cash: world.config.worldChampionship.offers.minRoll * bestOffer(state, world, index),
    }
  );
}

/** Whether a country could host on its own league's offer: covering the least a bid must. */
export function couldHost(state: GameState, world: World, countryId: string): boolean {
  const bid = askedBid(state, world, countryId);
  const size = largestAffordable(state, world, bid);
  if (size === null) return false;
  const full = usualSize(nationalTeams(state, world).length, world) ?? size;
  const { minShare } = world.config.worldChampionship.offers;
  return bid.cash >= minShare * stagingPrice(state, world, full);
}

/** Gives a country the tournament on a director's word, at the largest size the fund can pay. */
export function hostAsAsked(state: GameState, world: World, countryId: string): GameState {
  const bid = askedBid(state, world, countryId);
  const size = largestAffordable(state, world, bid);
  return size === null ? state : setHost(state, world, bid, size, "knockout", true);
}

/** Why the next tournament cannot be called off now, or null when it can (GDD v1.53). */
export function callOffBlocker(state: GameState): "none" | "chosen" | "window" | null {
  const { founded, hostId, bids } = state.worldChampionship;
  if (founded === null) return "none";
  if (hostId !== null) return "chosen";
  if (bids.length === 0) return "none";
  return offseasonOpen(state) ? null : "window";
}

/** Calls the next tournament off: some casual fans drift away everywhere, and it is news. */
export function callOff(state: GameState, world: World): GameState {
  const championship = state.worldChampionship;
  const season = championship.nextSeason ?? state.flagship.season;
  const { callOffCasualLoss, everySeasons } = world.config.worldChampionship;
  return {
    ...state,
    countries: state.countries.map((country) => ({
      ...country,
      fans: country.fans.map((fans, sport) =>
        sport === PLAYER_INDEX ? demoteCasual(fans, callOffCasualLoss) : fans,
      ),
    })),
    worldChampionship: {
      ...championship,
      nextSeason: season + everySeasons,
      bids: [],
      offers: null,
    },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipCalledOff(state.turn, state.quarter, state.flagship.countryId, season),
    ],
  };
}

/**
 * The host bids nobody chose from would go to: the wealthiest bidder the fund can stage it with, as
 * the largest usual knockout it can pay. Null when there is no money for any of them.
 */
function usualHost(state: GameState, world: World): { bid: ChampionshipBid; size: number } | null {
  const championship = state.worldChampionship;
  const payable = championship.bids.filter((bid) => largestAffordable(state, world, bid) !== null);
  const host = wealthiest(
    world,
    payable.map((bid) => bid.countryId),
  );
  const bid = payable.find((entry) => entry.countryId === host);
  const size = bid && largestAffordable(state, world, bid);
  return bid && size ? { bid, size } : null;
}

/**
 * Before the offseason closes (the start of `endTurn`): bids nobody chose from go to the usual host,
 * on the public broadcaster and with no sponsor. With no money for any of them the tournament is
 * called off.
 */
export function settleHost(state: GameState, world: World): GameState {
  const championship = state.worldChampionship;
  if (!offseasonOpen(state) || championship.hostId !== null || championship.bids.length === 0)
    return state;
  const usual = usualHost(state, world);
  return usual
    ? setHost(state, world, usual.bid, usual.size, "knockout", false)
    : callOff(state, world);
}

/**
 * The championship's turn, at the end of `endTurn`: lifts that have run out are dropped; a
 * tournament opens with the offseason after its season (GDD v1.58), to be played in it, and the next
 * is set `everySeasons` on; then the bids for the tournament a year away arrive.
 */
export function updateChampionship(state: GameState, world: World): GameState {
  let next = state;
  const due = next.worldChampionship.nextSeason;
  if (next.worldChampionship.lifts.some((lift) => lift.endQuarter <= next.quarter))
    next = {
      ...next,
      worldChampionship: {
        ...next.worldChampionship,
        lifts: next.worldChampionship.lifts.filter((lift) => lift.endQuarter > next.quarter),
      },
    };
  if (
    next.worldChampionship.founded !== null &&
    due !== null &&
    next.flagship.season > due &&
    offseasonOpen(next)
  ) {
    next = openChampionship(next, world, due);
    next = {
      ...next,
      worldChampionship: {
        ...next.worldChampionship,
        nextSeason: due + world.config.worldChampionship.everySeasons,
        hostId: null,
        size: null,
        format: null,
        deals: null,
        bids: [],
        offers: null,
      },
    };
  }
  return bidsDue(next) ? drawBids(next, world) : next;
}

/** The year the next tournament is played: as the offseason after its flagship season opens. */
export function nextTournamentYear(state: GameState, world: World): number | null {
  const { nextSeason } = state.worldChampionship;
  if (nextSeason === null) return null;
  const { flagship } = state;
  // The quarters until the next offseason opens. Once a season is over, `season` is the one after.
  const left = flagship.offseason
    ? QUARTERS_PER_YEAR
    : seasonOver(state)
      ? 1 + QUARTERS_PER_YEAR
      : flagship.seasonQuarters - flagship.quartersPlayed + 1;
  const later = (nextSeason - flagship.season) * QUARTERS_PER_YEAR;
  return yearOfQuarter(state.quarter + left + later, world.config);
}

/** The championship as the UI shows it. */
export interface ChampionshipSnapshot {
  founded: { name: string; year: number } | null;
  /** Countries that can field a team now, and how many founding needs. */
  teams: number;
  teamsNeeded: number;
  price: number;
  /** Why it cannot be founded now, the name aside; null when it can, or once it is founded. */
  blocker: Exclude<FoundBlocker, "name" | "founded"> | null;
  nameLimits: { min: number; max: number };
  everySeasons: number;
  nextYear: number | null;
  /**
   * The bids on the table, in the order they came, with each bidder's wealth level id and, for each
   * entry of `sizes`, what its league pays and what is left for the fund.
   */
  bids: {
    countryId: string;
    wealthLevel: string;
    terms: {
      size: number;
      format: ChampionshipFormat;
      bid: number;
      fund: number;
      blocker: HostBlocker | null;
    }[];
  }[];
  /** The sizes and formats the next tournament can take, largest first, with their bills. */
  sizes: { size: number; format: ChampionshipFormat; price: number }[];
  /** The offers on the table (GDD v1.58), what they pay at each entry of `sizes`, and asked for more. */
  offers: {
    kind: BroadcasterKind | SponsorKind;
    slot: "broadcaster" | "sponsor";
    asked: "raised" | "left" | null;
    canAsk: boolean;
    cash: number[];
    raised: number[];
  }[];
  region: string | null;
  sponsorCountryId: string | null;
  dealTerms: {
    reach: { pay: number; region: number; elsewhere: number };
    networkLoss: number;
    chance: number;
  };
  /** How many prime-time matches each waiting sponsor needs. */
  deliver: { screen: number; drama: number };
  deals: ChampionshipDeals | null;
  /** The size shown first. */
  usualSize: number;
  /** What prime time does to casual fans: a close match or upset, and a one-sided one. */
  primeTime: { gain: number; loss: number };
  /** Whether a bid can be picked now. */
  canPick: boolean;
  /** While a bid can be picked: what End Turn would settle on (GDD v1.64); null calls it off. */
  usual: { countryId: string; size: number } | null;
  /** Whether it can be called off now, and the share of casual fans that costs. */
  canCallOff: boolean;
  callOffCasualLoss: number;
  /** The money there is for it: set aside first, then the fund's cash. */
  purse: number;
  hostId: string | null;
  /** The size paid for, once a host is set. */
  size: number | null;
  format: ChampionshipFormat | null;
  /** The tournament being played (GDD v1.58) and the matches that can go in prime time next. */
  live: {
    draw: ChampionshipDraw;
    next: [a: string, b: string][];
    finalNext: boolean;
    /** The match the network has chosen, where it has the say. */
    network: number | null;
    /** The prime-time matches so far that count for the sponsor. */
    delivered: number;
  } | null;
  /** Past tournaments, oldest first, with every match. */
  tournaments: ChampionshipTournament[];
  /** The flagship's players who came back tired from the last tournament's groups, by name. */
  tired: string[];
}

export function championshipSnapshot(state: GameState, world: World): ChampionshipSnapshot {
  const championship = state.worldChampionship;
  const rules = world.config.worldChampionship;
  const { identity, wealthLevels } = world.config;
  const blocker = foundBlocker(state, world, "x".repeat(identity.nameMinLength));
  const teams = nationalTeams(state, world);
  const sizes = fieldSizes(teams.length, world).flatMap((size) =>
    (["knockout", "groups"] as const)
      .filter((format) => formatFits(size, format, world))
      .map((format) => ({
        size,
        format,
        price: stagingPrice(state, world, size, teams, format),
      })),
  );
  const { live } = championship;
  const tired = new Set(tiredPlayers(state, state.flagship.season));
  const canPick =
    championship.bids.length > 0 && championship.hostId === null && offseasonOpen(state);
  const usual = canPick ? usualHost(state, world) : null;
  return {
    founded: championship.founded
      ? { name: championship.founded.name, year: championship.founded.year }
      : null,
    teams: teams.length,
    teamsNeeded: rules.foundingTeams,
    price: foundingPrice(state, world),
    blocker: blocker === "name" || blocker === "founded" ? null : blocker,
    nameLimits: { min: identity.nameMinLength, max: identity.trophyNameMaxLength },
    everySeasons: rules.everySeasons,
    nextYear: nextTournamentYear(state, world),
    bids: championship.bids.map(({ countryId, cash }) => {
      const index = world.countries.findIndex((country) => country.id === countryId);
      return {
        countryId,
        wealthLevel: wealthLevels.levels[world.derived[index]?.wealthLevel ?? 0]?.id ?? "",
        terms: sizes.map(({ size, format, price }) => {
          const bid = bidWorth(world, price, cash);
          return {
            size,
            format,
            bid,
            fund: price - bid,
            blocker: hostBlocker(state, world, countryId, size, format),
          };
        }),
      };
    }),
    sizes,
    offers: (["broadcaster", "sponsor"] as const).flatMap((slot) =>
      (slot === "broadcaster"
        ? (championship.offers?.broadcasters ?? [])
        : (championship.offers?.sponsors ?? [])
      ).map((offer) => ({
        kind: offer.kind,
        slot,
        asked: offer.asked,
        canAsk: dealAskBlocker(state, offer.kind) === null,
        cash: sizes.map(({ price }) => offerWorth(world, offer, price)),
        raised: sizes.map(({ price }) => offerWorth(world, offer, price, true)),
      })),
    ),
    region: championship.offers?.region ?? null,
    sponsorCountryId: championship.offers?.sponsorCountryId ?? null,
    dealTerms: {
      reach: rules.deals.reach,
      networkLoss: rules.deals.networkLoss,
      chance: rules.deals.ask.chance,
    },
    deliver: rules.deals.deliver,
    deals: championship.deals,
    usualSize: usualSize(teams.length, world) ?? 0,
    primeTime: { gain: rules.primeTime.gain, loss: rules.primeTime.loss },
    canPick,
    usual: usual && { countryId: usual.bid.countryId, size: usual.size },
    canCallOff: callOffBlocker(state) === null,
    callOffCasualLoss: rules.callOffCasualLoss,
    purse: stagingPurse(state),
    hostId: championship.hostId,
    size: championship.size,
    format: championship.format,
    live: live && {
      draw: live.draw,
      next: nextMatches(live.draw),
      finalNext: finalNext(live.draw),
      network:
        live.draw.deals.broadcaster.kind === "network"
          ? networkPick(world, nextMatches(live.draw))
          : null,
      delivered: sponsorCount(live.draw),
    },
    tournaments: championship.tournaments,
    tired: state.flagship.players
      .filter((player) => player.retiredSeason === null && tired.has(player.id))
      .map((player) => player.name),
  };
}

/** Every way the championship's state is invalid. */
export function championshipProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const championship = state.worldChampionship;
  const known = (id: string) => world.countries.some((country) => country.id === id);
  if ((championship.founded === null) !== (championship.nextSeason === null))
    problems.push("the championship's calendar does not match its founding");
  if (championship.founded === null) {
    if (championship.bids.length > 0 || championship.hostId !== null)
      problems.push("an unfounded championship has bids or a host");
    if (championship.tournaments.length > 0)
      problems.push("an unfounded championship has tournaments");
  }
  if (championship.hostId !== null && championship.bids.length > 0)
    problems.push("the championship has a host and bids still on the table");
  if ((championship.hostId === null) !== (championship.size === null))
    problems.push("the championship's size does not match its host");
  if ((championship.hostId === null) !== (championship.deals === null))
    problems.push("the championship's deals do not match its host");
  if ((championship.bids.length === 0) !== (championship.offers === null))
    problems.push("the championship's offers do not match its bids");
  if ((championship.hostId === null) !== (championship.format === null))
    problems.push("the championship's format does not match its host");
  if (championship.live) {
    if (!offseasonOpen(state)) problems.push("a championship is being played during a season");
    if (championship.live.strengths.length !== championship.live.draw.teams.length)
      problems.push("the championship being played does not know its teams' strengths");
    problems.push(...drawProblems(championship.live.draw));
  }
  const bidders = championship.bids.map((bid) => bid.countryId);
  for (const id of [...bidders, ...(championship.hostId ? [championship.hostId] : [])])
    if (!known(id)) problems.push(`the championship names an unknown country "${id}"`);
  if (new Set(bidders).size !== bidders.length)
    problems.push("a country bids twice for the championship");
  let last = 0;
  for (const tournament of championship.tournaments) {
    if (tournament.season <= last || tournament.season >= state.flagship.season)
      problems.push(`championship tournament of season ${tournament.season} is out of order`);
    last = tournament.season;
    if (!known(tournament.hostId))
      problems.push(`a championship was hosted by an unknown country "${tournament.hostId}"`);
    problems.push(...drawProblems(tournament));
    if (
      tournament.rounds.at(-1)?.length !== 1 ||
      tournament.rounds.at(-1)?.[0]?.winner !== tournament.championId
    )
      problems.push(`championship tournament of season ${tournament.season} has no final`);
  }
  for (const lift of championship.lifts)
    if (!known(lift.countryId)) problems.push(`a championship lift names "${lift.countryId}"`);
  return problems;
}
