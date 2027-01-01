import {
  offseasonOpen,
  QUARTERS_PER_YEAR,
  SEASON_QUARTERS,
  seasonOver,
  yearOfQuarter,
} from "./calendar";
import { leagueIncomePerQuarter } from "./deals";
import { fundPrice, pay, payFederation } from "./federation";
import { tidyName } from "./identity";
import { demoteCasual, runningCostPerQuarter } from "./leagues";
import { type NationalTeam, nationalTeams } from "./national-teams";
import { landmarks } from "./records";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import {
  type ChampionshipBid,
  type ChampionshipLift,
  type ChampionshipMatch,
  type ChampionshipTournament,
  type GameState,
  PLAYER_INDEX,
  type World,
  type WorldChampionshipState,
} from "./types";

// The World Championship (GDD v1.37): the sport's own tournament of national teams. This file
// holds its founding, its calendar and hosts, and the tournament itself: a seeded knockout played
// in one turn, whose results lift the sport where its teams came from.
//
// The calendar runs on flagship seasons: a tournament is played when a season ends. The one
// founded in an offseason is played after the season about to start, then every `everySeasons`.
// Countries bid in the offseason before, and the player picks the host there.
//
// Staging one costs money (GDD v1.53): `billQuarters` of the running costs of the leagues that
// enter, less what the host's league bid. The fund pays when the host is picked, from what the
// budget set aside first. The player picks the size with the host, or calls the tournament off.

const CHAMPIONSHIP_STREAM = 0x1f83_d9ab;

export function newWorldChampionship(seed: number): WorldChampionshipState {
  return {
    rng: createRngState((seed ^ CHAMPIONSHIP_STREAM) >>> 0),
    founded: null,
    nextSeason: null,
    bids: [],
    hostId: null,
    size: null,
    tournaments: [],
    lifts: [],
  };
}

/** The sizes a tournament can take now, largest first: those configured that enough teams fill. */
export function fieldSizes(teams: number, world: World): number[] {
  const sizes = world.config.worldChampionship.fieldSizes
    .filter((size) => size <= teams)
    .sort((a, b) => b - a);
  if (sizes.length > 0) return sizes;
  return teams >= 2 ? [2 ** Math.floor(Math.log2(teams))] : [];
}

/** What staging a tournament of the strongest `size` teams costs, before any bid. */
export function stagingPrice(
  state: GameState,
  world: World,
  size: number,
  teams: readonly NationalTeam[] = nationalTeams(state, world),
): number {
  const entering = new Set(teams.slice(0, size).map((team) => team.countryId));
  let cost = 0;
  state.countries.forEach((country, index) => {
    if (country.league && entering.has(country.countryId))
      cost += runningCostPerQuarter(world, index, country.league.tier, state);
  });
  return world.config.worldChampionship.billQuarters * cost;
}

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
 * The next tournament's bill still to be paid, at the largest size, and the quarters until its
 * bids arrive; null before founding or once the coming one is paid for and the next unknown.
 */
export function championshipBill(
  state: GameState,
  world: World,
): { price: number; quarters: number } | null {
  const { founded, nextSeason, hostId } = state.worldChampionship;
  if (founded === null || nextSeason === null) return null;
  const teams = nationalTeams(state, world);
  const size = fieldSizes(teams.length, world)[0];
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
    price: stagingPrice(state, world, size, teams),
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
  const price = stagingPrice(state, world, fieldSizes(teams.length, world)[0] ?? 0, teams);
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
  return { ...state, worldChampionship: { ...championship, rng: saveRng(rng), bids } };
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
export type HostBlocker = "none" | "window" | "chosen" | "bidder" | "size" | "fund";
export function hostBlocker(
  state: GameState,
  world: World,
  countryId: string,
  size: number,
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
  const price = stagingPrice(state, world, size, teams);
  return stagingPurse(state) < price - bidWorth(world, price, bid.cash) ? "fund" : null;
}

/** Sets the host and pays the bill: the host's league its bid, the fund the rest. */
function setHost(
  state: GameState,
  world: World,
  bid: ChampionshipBid,
  size: number,
  picked: boolean,
): GameState {
  const { countryId } = bid;
  const price = stagingPrice(state, world, size);
  const share = bidWorth(world, price, bid.cash);
  const saved = Math.min(state.budget.championshipCash, price - share);
  const paid = pay(state, "fund", price - share - saved);
  return {
    ...paid,
    budget: { ...paid.budget, championshipCash: paid.budget.championshipCash - saved },
    countries: paid.countries.map((country) =>
      country.countryId === countryId && country.league
        ? { ...country, league: { ...country.league, cash: country.league.cash - share } }
        : country,
    ),
    worldChampionship: { ...state.worldChampionship, hostId: countryId, size, bids: [] },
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

/** The player picks the host and the size (checked by the caller). The pick is final. */
export function pickHost(
  state: GameState,
  world: World,
  countryId: string,
  size: number,
): GameState {
  const bid = state.worldChampionship.bids.find((entry) => entry.countryId === countryId);
  return bid ? setHost(state, world, bid, size, true) : state;
}

/** The largest tournament the fund can stage on a bid, or null when it cannot stage any. */
function largestAffordable(state: GameState, world: World, bid: ChampionshipBid): number | null {
  const teams = nationalTeams(state, world);
  return (
    fieldSizes(teams.length, world).find((size) => {
      const price = stagingPrice(state, world, size, teams);
      return stagingPurse(state) >= price - bidWorth(world, price, bid.cash);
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
  const full = fieldSizes(nationalTeams(state, world).length, world)[0] ?? size;
  const { minShare } = world.config.worldChampionship.offers;
  return bid.cash >= minShare * stagingPrice(state, world, full);
}

/** Gives a country the tournament on a director's word, at the largest size the fund can pay. */
export function hostAsAsked(state: GameState, world: World, countryId: string): GameState {
  const bid = askedBid(state, world, countryId);
  const size = largestAffordable(state, world, bid);
  return size === null ? state : setHost(state, world, bid, size, true);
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
    worldChampionship: { ...championship, nextSeason: season + everySeasons, bids: [] },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipCalledOff(state.turn, state.quarter, state.flagship.countryId, season),
    ],
  };
}

/**
 * Before the offseason closes (the start of `endTurn`): bids nobody chose from go to the
 * wealthiest bidder the fund can stage it with, at the largest size it can pay. With no money
 * for any of them the tournament is called off.
 */
export function settleHost(state: GameState, world: World): GameState {
  const championship = state.worldChampionship;
  if (!offseasonOpen(state) || championship.hostId !== null || championship.bids.length === 0)
    return state;
  const payable = championship.bids.filter((bid) => largestAffordable(state, world, bid) !== null);
  const host = wealthiest(
    world,
    payable.map((bid) => bid.countryId),
  );
  const bid = payable.find((entry) => entry.countryId === host);
  const size = bid && largestAffordable(state, world, bid);
  return bid && size ? setHost(state, world, bid, size, false) : callOff(state, world);
}

/** Seed positions for a knockout of `size` (a power of two): 1 meets the last, and so on. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((seed) => [seed, 2 * order.length + 1 - seed]);
  return order;
}

/**
 * The field (GDD v1.37): the strongest teams that fill the size paid for, or the largest one that
 * can still be fielded; the host always enters, in the weakest place.
 */
function drawField(state: GameState, world: World, hostId: string): NationalTeam[] {
  const all = nationalTeams(state, world, hostId);
  const paid = state.worldChampionship.size ?? Number.POSITIVE_INFINITY;
  const size = fieldSizes(Math.min(all.length, paid), world)[0] ?? 0;
  const field = all.slice(0, size);
  const host = all.find((team) => team.countryId === hostId);
  if (size > 0 && host && !field.includes(host)) field[size - 1] = host;
  return field;
}

/** Plays the knockout: each match goes to a side by the odds of the strength gap. */
function playKnockout(
  field: readonly NationalTeam[],
  hostId: string,
  world: World,
  rng: Rng,
): ChampionshipMatch[][] {
  const { upsetScale, hostBonus } = world.config.worldChampionship;
  const strength = (team: NationalTeam) =>
    team.strength + (team.countryId === hostId ? hostBonus : 0);
  let alive = seedOrder(field.length).flatMap((seed) => field[seed - 1] ?? []);
  const rounds: ChampionshipMatch[][] = [];
  while (alive.length > 1) {
    const matches: ChampionshipMatch[] = [];
    const through: NationalTeam[] = [];
    for (let i = 0; i + 1 < alive.length; i += 2) {
      const [a, b] = [alive[i], alive[i + 1]];
      if (!a || !b) continue;
      const odds = 1 / (1 + 10 ** ((strength(b) - strength(a)) / upsetScale));
      const winner = nextFloat(rng) < odds ? a : b;
      matches.push({ a: a.countryId, b: b.countryId, winner: winner.countryId });
      through.push(winner);
    }
    rounds.push(matches);
    alive = through;
  }
  return rounds;
}

/** How many matches a team won in a tournament. */
export function roundsWon(tournament: ChampionshipTournament, countryId: string): number {
  return tournament.rounds.filter((round) => round.some((match) => match.winner === countryId))
    .length;
}

/** The teams whose run was an underdog's: seeded in the bottom of the field, in the last four. */
export function underdogs(tournament: ChampionshipTournament, world: World): string[] {
  const { seedShare } = world.config.worldChampionship.underdog;
  const lastFour = Math.max(0, tournament.rounds.length - 2);
  return tournament.teams
    .filter(
      (team) =>
        team.seed > tournament.teams.length * seedShare &&
        roundsWon(tournament, team.countryId) >= lastFour,
    )
    .map((team) => team.countryId);
}

/** The top seeds knocked out in the first round. */
export function flops(tournament: ChampionshipTournament, world: World): string[] {
  return tournament.teams
    .filter(
      (team) =>
        team.seed <= world.config.worldChampionship.topSeeds &&
        roundsWon(tournament, team.countryId) === 0,
    )
    .map((team) => team.countryId);
}

/**
 * Plays the tournament due after `season` (GDD v1.37) and lands what it does: a casual lift for
 * a year where each team came from, larger the further it went; the host's hardcore lift and
 * league cash; and a top seed's first-round exit costs casual fans at home. Too few teams, or no
 * host, and nothing is played.
 */
function playTournament(state: GameState, world: World, season: number): GameState {
  const championship = state.worldChampionship;
  const rules = world.config.worldChampionship;
  const hostId = championship.hostId;
  if (hostId === null) return state;
  const field = drawField(state, world, hostId);
  if (field.length < 2) return state;
  const rng = restoreRng(championship.rng);
  const rounds = playKnockout(field, hostId, world, rng);
  const championId = rounds.at(-1)?.[0]?.winner;
  if (!championId) return state;
  const ended = state.flagship.seasons.find((summary) => summary.season === season);
  const tournament: ChampionshipTournament = {
    season,
    year: yearOfQuarter(ended?.quarter ?? state.quarter, world.config),
    hostId,
    teams: field.map((team, index) => ({
      countryId: team.countryId,
      seed: index + 1,
      players: team.players.map(({ playerId, name }) => ({ playerId, name })),
    })),
    rounds,
    championId,
  };

  const surprise = new Set(underdogs(tournament, world));
  const lifts: ChampionshipLift[] = tournament.teams.map((team) => ({
    countryId: team.countryId,
    casual:
      1 +
      rules.casualPerRound * (roundsWon(tournament, team.countryId) + 1) +
      (team.countryId === championId ? rules.championBonus : 0) +
      (surprise.has(team.countryId) ? rules.underdog.bonus : 0),
    hardcore: team.countryId === hostId ? rules.hostHardcore : 1,
    endQuarter: state.quarter + rules.liftQuarters,
  }));
  const flopped = new Set(flops(tournament, world));
  let hostGain = 0;
  const countries = state.countries.map((country, index) => {
    let next = country;
    if (flopped.has(country.countryId))
      next = {
        ...next,
        fans: next.fans.map((fans, sport) =>
          sport === PLAYER_INDEX
            ? { ...fans, casual: fans.casual - Math.round(fans.casual * rules.flopCasualLoss) }
            : fans,
        ),
      };
    if (country.countryId === hostId && next.league) {
      hostGain =
        rules.hostCashQuarters * runningCostPerQuarter(world, index, next.league.tier, state);
      next = { ...next, league: { ...next.league, cash: next.league.cash + hostGain } };
    }
    return next;
  });
  return {
    ...state,
    countries,
    // The fund's share of the tournament (GDD v1.44), on top of the host's gain.
    federation: payFederation(
      state.federation,
      "championship",
      world.config.federation.championshipShare * hostGain,
    ),
    worldChampionship: {
      ...championship,
      rng: saveRng(rng),
      tournaments: [...championship.tournaments, tournament],
      lifts: [...championship.lifts, ...lifts],
    },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipPlayed(state.turn, state.quarter, championId, season, hostId),
    ],
  };
}

/** What past tournaments do to the player's conversion in a country now. */
export function championshipFactors(
  state: Pick<GameState, "worldChampionship" | "quarter">,
  countryId: string,
): { casual: number; hardcore: number } {
  const factors = { casual: 1, hardcore: 1 };
  for (const lift of state.worldChampionship.lifts) {
    if (lift.countryId !== countryId || lift.endQuarter <= state.quarter) continue;
    factors.casual *= lift.casual;
    factors.hardcore *= lift.hardcore;
  }
  return factors;
}

/**
 * The championship's turn, at the end of `endTurn`: lifts that have run out are dropped; a
 * tournament whose season has ended is played and the next is set `everySeasons` on; then the
 * bids for a tournament whose offseason has opened arrive.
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
  if (next.worldChampionship.founded !== null && due !== null && next.flagship.season > due) {
    next = playTournament(next, world, due);
    next = {
      ...next,
      worldChampionship: {
        ...next.worldChampionship,
        nextSeason: due + world.config.worldChampionship.everySeasons,
        hostId: null,
        size: null,
        bids: [],
      },
    };
  }
  return bidsDue(next) ? drawBids(next, world) : next;
}

/** The year the next tournament is played: when its flagship season ends. */
export function nextTournamentYear(state: GameState, world: World): number | null {
  const { nextSeason } = state.worldChampionship;
  if (nextSeason === null) return null;
  const { flagship } = state;
  const left = flagship.offseason
    ? SEASON_QUARTERS
    : seasonOver(state)
      ? QUARTERS_PER_YEAR
      : flagship.seasonQuarters - flagship.quartersPlayed;
  const later = Math.max(0, nextSeason - flagship.season) * QUARTERS_PER_YEAR;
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
   * size of `sizes`, what its league pays and what is left for the fund.
   */
  bids: {
    countryId: string;
    wealthLevel: string;
    terms: { size: number; bid: number; fund: number; blocker: HostBlocker | null }[];
  }[];
  /** The sizes the next tournament can take, largest first, with their bills. */
  sizes: { size: number; price: number }[];
  /** Whether a bid can be picked now. */
  canPick: boolean;
  /** Whether it can be called off now, and the share of casual fans that costs. */
  canCallOff: boolean;
  callOffCasualLoss: number;
  /** The money there is for it: set aside first, then the fund's cash. */
  purse: number;
  hostId: string | null;
  /** The size paid for, once a host is set. */
  size: number | null;
  /** Past tournaments, oldest first, with their whole brackets. */
  tournaments: ChampionshipTournament[];
}

export function championshipSnapshot(state: GameState, world: World): ChampionshipSnapshot {
  const championship = state.worldChampionship;
  const rules = world.config.worldChampionship;
  const { identity, wealthLevels } = world.config;
  const blocker = foundBlocker(state, world, "x".repeat(identity.nameMinLength));
  const teams = nationalTeams(state, world);
  const sizes = fieldSizes(teams.length, world).map((size) => ({
    size,
    price: stagingPrice(state, world, size, teams),
  }));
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
        terms: sizes.map(({ size, price }) => {
          const bid = bidWorth(world, price, cash);
          return {
            size,
            bid,
            fund: price - bid,
            blocker: hostBlocker(state, world, countryId, size),
          };
        }),
      };
    }),
    sizes,
    canPick: championship.bids.length > 0 && championship.hostId === null && offseasonOpen(state),
    canCallOff: callOffBlocker(state) === null,
    callOffCasualLoss: rules.callOffCasualLoss,
    purse: stagingPurse(state),
    hostId: championship.hostId,
    size: championship.size,
    tournaments: championship.tournaments,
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
    const field = new Set(tournament.teams.map((team) => team.countryId));
    if (field.size !== tournament.teams.length || !field.has(tournament.championId))
      problems.push(`championship tournament of season ${tournament.season} has a bad field`);
    let alive = tournament.teams.length;
    for (const round of tournament.rounds) {
      if (round.length * 2 !== alive)
        problems.push(`championship tournament of season ${tournament.season} has a bad round`);
      alive = round.length;
      for (const match of round)
        if (
          !field.has(match.a) ||
          !field.has(match.b) ||
          ![match.a, match.b].includes(match.winner)
        )
          problems.push(`championship tournament of season ${tournament.season} has a bad match`);
    }
    if (alive !== 1 || tournament.rounds.at(-1)?.[0]?.winner !== tournament.championId)
      problems.push(`championship tournament of season ${tournament.season} has no final`);
  }
  for (const lift of championship.lifts)
    if (!known(lift.countryId)) problems.push(`a championship lift names "${lift.countryId}"`);
  return problems;
}
