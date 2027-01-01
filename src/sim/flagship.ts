import type { SeasonInterest, SeasonStory, TicketStance } from "../content";
import { TICKET_STANCES } from "../content";
import {
  betweenSeasons,
  QUARTERS_PER_YEAR,
  SEASON_QUARTERS,
  seasonOver,
  seasonStopped,
  yearOfQuarter,
} from "./calendar";
import { tiredPlayers } from "./championship-play";
import { clubGround, ethosFactor, traditionWeights, weighs } from "./culture";
import {
  type DealsSnapshot,
  dealsSnapshot,
  exclusiveTv,
  lapseOffers,
  leagueIncomePerQuarter,
  newDeals,
} from "./deals";
import { exhibitionsNow } from "./directors";
import { flagshipIsElite } from "./elite-places";
import { pay, purseCash, seatPrice } from "./federation";
import { demoteHardcore, leagueTierIndex, runningCostPerQuarter } from "./leagues";
import { leadStory } from "./press";
import { landmarks } from "./records";
import { anchorSeatLeaveShare } from "./resentment";
import { openingMonthAway, playersAway } from "./reversals";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { seasonStories } from "./season-stories";
import { NEUTRAL_SHAPE, type ShapeFactors, shapeFactors } from "./shape";
import { chasesRecord, leavingStars, storyForm } from "./star-facts";
import { applyTickets, raiseShare, ticketStance, ticketsBlocker } from "./tickets";
import {
  type CareerLine,
  type Club,
  type CountryState,
  type FlagshipState,
  type GameState,
  type HealthLevel,
  type Landmark,
  type LeagueState,
  type LeagueTierId,
  type MatchResult,
  PLAYER_INDEX,
  type Player,
  type PlayerTally,
  type ScoringOption,
  type SeasonFormat,
  type SeasonSummary,
  type SeasonTally,
  type TableRow,
  type TopScorer,
  type World,
} from "./types";
import {
  openVenues,
  type VenueBlocker,
  type VenueTerms,
  venueBlocker,
  venueTerms,
} from "./venue-actions";
import { seasonMatchCrowd, seatedCrowd } from "./venues";
import { NO_YOUTH, settleYouth, youthLevels, youthSkillLift } from "./youth";

// The flagship league (GDD v1.11 commissioner's seat, v1.13 seat rules, v1.14 flagship season).
// The player runs one league in depth: named clubs based in real places, one season a year ending
// in the configured quarter, a champion, then the offseason (GDD v1.24). Every number is config
// (`flagship`, `offseason`).
//
// Its matches roll on the flagship's own random stream, seeded from the campaign seed, so the
// world's random sequence (fans, spread, rivals) is identical with or without it. In this first
// build the flagship records history and does not yet feed fans or spread back.
//
// A season: every club plays every other club home and away (circle-method rounds, spread evenly
// over the season's quarters). European format: the top of the table is champion. American format:
// the top clubs play single-match knockouts, higher seed at home. Ranking: points, then score
// margin, then score for, then the older club. At the season's end club ratings drift; a quarter
// later the offseason opens (GDD v1.54), and no matches are played until it closes. When it closes (the start of the next End Turn) a
// requested seat move happens, the club count follows the league tier and the next season starts.

/** Distinguishes the flagship's random stream from the world's. */
const FLAGSHIP_STREAM = 0x9e37_79b9;

function indexOf(world: World, countryId: string): number {
  return world.countries.findIndex((country) => country.id === countryId);
}

/** A seat that moves between seasons leaves the finished table behind: it was other clubs'. */
const NO_TABLE = { table: [], round: 0, lastRound: [], tallies: [] };

/** Quarters from `quarter` (the next one simulated) through the next season-ending quarter. */
export function quartersUntilSeasonEnd(quarter: number, world: World): number {
  const end = world.config.offseason.seasonEndQuarter - 1;
  return ((end - (quarter % QUARTERS_PER_YEAR) + QUARTERS_PER_YEAR) % QUARTERS_PER_YEAR) + 1;
}

/** Clubs the flagship plays with at a tier; expansion or a compact league moves it (GDD v1.35). */
export function clubTarget(
  tier: LeagueTierId,
  world: World,
  shape: ShapeFactors = NEUTRAL_SHAPE,
): number {
  return Math.max(2, Math.round(world.config.flagship.clubs[tier] * shape.flagshipClubs));
}

export function activeClubs(flagship: FlagshipState): Club[] {
  return flagship.clubs
    .filter((club) => club.active && club.countryId === flagship.countryId)
    .sort((a, b) => a.id - b.id);
}

export function totalRounds(clubCount: number): number {
  const even = clubCount + (clubCount % 2);
  return clubCount < 2 ? 0 : 2 * (even - 1);
}

/**
 * The pairs of one round (circle method). Club ids in ascending order; an odd count gets a bye.
 * The second half of the season repeats the first with home and away swapped.
 */
export function roundPairs(ids: readonly number[], round: number): [number, number][] {
  const slots: (number | null)[] = [...ids];
  if (slots.length % 2 === 1) slots.push(null);
  const n = slots.length;
  const half = n - 1;
  const k = round % half;
  const second = round >= half;
  const rest = slots.slice(1);
  const rotated = [
    slots[0] ?? null,
    ...rest.slice(rest.length - k),
    ...rest.slice(0, rest.length - k),
  ];
  const pairs: [number, number][] = [];
  for (let i = 0; i < n / 2; i += 1) {
    const a = rotated[i] ?? null;
    const b = rotated[n - 1 - i] ?? null;
    if (a === null || b === null) continue;
    const aHome = i === 0 ? k % 2 === 0 : i % 2 === k % 2;
    const [home, away] = aHome !== second ? [a, b] : [b, a];
    pairs.push([home, away]);
  }
  return pairs;
}

function emptyRow(clubId: number): TableRow {
  return {
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    scoreFor: 0,
    scoreAgainst: 0,
    points: 0,
  };
}

/** Table rows ranked best first: points, score margin, score for, then the older club. */
export function rankTable(table: readonly TableRow[]): TableRow[] {
  return [...table].sort(
    (a, b) =>
      b.points - a.points ||
      b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst) ||
      b.scoreFor - a.scoreFor ||
      a.clubId - b.clubId,
  );
}

// ---- Clubs ----------------------------------------------------------------------------------

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** One of the market's real places, weighted by population ^ placeWeightExponent. */
export function drawPlace(world: World, rng: Rng, countryId: string): string {
  const places = world.places[countryId];
  if (!places || places.length === 0) throw new Error(`No places for "${countryId}"`);
  const exponent = world.config.flagship.placeWeightExponent;
  const weights = places.map((place) => Math.max(1, place.population) ** exponent);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = nextFloat(rng) * total;
  for (let i = 0; i < places.length; i += 1) {
    roll -= weights[i] ?? 0;
    if (roll < 0) return places[i]?.name ?? "";
  }
  return places[places.length - 1]?.name ?? "";
}

/** A new club in a real place of the market, with a nickname no active club there has. */
function newClub(
  world: World,
  rng: Rng,
  flagship: Pick<FlagshipState, "clubs" | "nextClubId" | "season">,
  countryId: string,
  rating: number,
): Club {
  const place = drawPlace(world, rng, countryId);
  const here = flagship.clubs.filter((club) => club.countryId === countryId);
  const taken = new Set(here.filter((club) => club.active).map((club) => club.nickname));
  const everUsedHere = new Set(here.map((club) => club.nickname));
  const all = world.names.clubNicknames;
  const fresh = all.filter((name) => !everUsedHere.has(name));
  const pool = fresh.length > 0 ? fresh : all.filter((name) => !taken.has(name));
  const nickname = pool[Math.floor(nextFloat(rng) * pool.length)] ?? all[0] ?? "";
  return {
    id: flagship.nextClubId,
    countryId,
    place,
    nickname,
    rating: clamp(rating, world.config.flagship.rating.min, world.config.flagship.rating.max),
    active: true,
    firstSeason: flagship.season,
  };
}

function meanRating(clubs: readonly Club[], world: World): number {
  if (clubs.length === 0) return world.config.flagship.rating.start;
  return clubs.reduce((sum, club) => sum + club.rating, 0) / clubs.length;
}

/**
 * Brings the active clubs to the count the league tier calls for: old clubs of this country come
 * back first (oldest first), then generated expansion clubs; a smaller league drops the newest.
 */
function fitClubs(
  flagship: FlagshipState,
  world: World,
  rng: Rng,
  tier: LeagueTierId,
  shape: ShapeFactors = NEUTRAL_SHAPE,
  youth: ReadonlyMap<string, number> = NO_YOUTH,
) {
  const target = clubTarget(tier, world, shape);
  let next: FlagshipState = { ...flagship, clubs: flagship.clubs.map((club) => ({ ...club })) };
  const here = (club: Club) => club.countryId === next.countryId;
  const active = () => next.clubs.filter((club) => here(club) && club.active);

  for (const club of [...next.clubs]
    .filter((c) => here(c) && !c.active)
    .sort((a, b) => a.id - b.id)) {
    if (active().length >= target) break;
    club.active = true;
  }
  const { rating } = world.config.flagship;
  // A league's founding clubs each roll a rating; later arrivals are expansion clubs.
  const founding = !next.clubs.some(here);
  while (active().length < target) {
    const base = founding
      ? rating.start + rating.startSpread * (2 * nextFloat(rng) - 1)
      : meanRating(active(), world) - rating.expansionPenalty;
    const club = newClub(world, rng, next, next.countryId, base);
    next = { ...next, clubs: [...next.clubs, club], nextClubId: next.nextClubId + 1 };
  }
  const newestFirst = active().sort((a, b) => b.firstSeason - a.firstSeason || b.id - a.id);
  for (const club of newestFirst.slice(0, Math.max(0, newestFirst.length - target))) {
    club.active = false;
  }
  return staffClubs(next, world, rng, youth);
}

// ---- Leading players (GDD v1.16) ------------------------------------------------------------

/** The invented-name pool a market's players are named from. */
export function namePool(world: World, countryId: string) {
  const { playerNames } = world.names;
  const sphere = world.countries.find((c) => c.id === countryId)?.languages.primary ?? "";
  const pool = playerNames.pools[playerNames.countries[countryId] ?? sphere];
  if (!pool) throw new Error(`No player name pool for "${countryId}"`);
  return pool;
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(nextFloat(rng) * items.length)];
  if (item === undefined) throw new Error("Cannot pick from an empty list");
  return item;
}

/** A name from the market's pool, redrawn (a few times) if someone in the league has it. */
export function drawName(
  world: World,
  rng: Rng,
  countryId: string,
  taken: ReadonlySet<string>,
): string {
  const pool = namePool(world, countryId);
  let name = "";
  for (let attempt = 0; attempt <= world.config.flagship.players.nameRetries; attempt += 1) {
    const given = pick(rng, pool.given);
    const family = pick(rng, pool.family);
    name = pool.order === "familyFirst" ? `${family} ${given}` : `${given} ${family}`;
    if (given !== family && !taken.has(name)) break;
  }
  return name;
}

/** A player's share of their peak skill at `age` (the career curve). */
export function careerShare(age: number, world: World): number {
  const { career } = world.config.flagship.players;
  if (age < career.peakAge) return Math.max(0, 1 - career.risePerYear * (career.peakAge - age));
  if (age <= career.declineAge) return 1;
  return Math.max(0, 1 - career.declinePerYear * (age - career.declineAge));
}

/**
 * A club's new leading player. A club's first is of an age spread across the founding range; a
 * replacement for a retired player is young, with peak skill leaning toward the club's strength.
 */
function newPlayer(
  world: World,
  rng: Rng,
  flagship: FlagshipState,
  club: Club,
  taken: ReadonlySet<string>,
  replacement: boolean,
  youth: ReadonlyMap<string, number> = NO_YOUTH,
): Player {
  const { foundingAge, skill, peakSkill, replacement: young } = world.config.flagship.players;
  const ages = replacement ? young.age : foundingAge;
  const age = ages.min + Math.floor(nextFloat(rng) * (ages.max - ages.min + 1));
  // A young replacement born where a youth program is open draws a higher peak (GDD v1.40).
  const lean = replacement
    ? young.ratingLean * (club.rating - world.config.flagship.rating.start) +
      youthSkillLift(world, youth.get(club.countryId) ?? 0)
    : 0;
  const peak = clamp(
    peakSkill.mean + peakSkill.spread * (2 * nextFloat(rng) - 1) + lean,
    skill.min,
    skill.max,
  );
  return {
    id: flagship.nextPlayerId,
    name: drawName(world, rng, club.countryId, taken),
    countryId: club.countryId,
    birthplace: drawPlace(world, rng, club.countryId),
    clubId: club.id,
    birthSeason: flagship.season - age,
    peakSkill: peak,
    skill: clamp(peak * careerShare(age, world), skill.min, skill.max),
    starSince: null,
    finalSeason: false,
    retiredSeason: null,
    leftFor: null,
    backing: null,
    contract: null,
    career: [],
  };
}

/**
 * Gives every active club without a leading player one (GDD v1.16): founding and expansion clubs,
 * and clubs from saves made before players existed. Dormant clubs keep theirs.
 */
function staffClubs(
  flagship: FlagshipState,
  world: World,
  rng: Rng,
  youth: ReadonlyMap<string, number> = NO_YOUTH,
): FlagshipState {
  let next = flagship;
  const staffed = new Set(next.players.filter(playing).map((player) => player.clubId));
  const hadOne = new Set(next.players.map((player) => player.clubId));
  const taken = new Set(next.players.map((player) => player.name));
  for (const club of activeClubs(next)) {
    if (staffed.has(club.id)) continue;
    const player = newPlayer(world, rng, next, club, taken, hadOne.has(club.id), youth);
    taken.add(player.name);
    next = { ...next, players: [...next.players, player], nextPlayerId: next.nextPlayerId + 1 };
  }
  return next;
}

/**
 * A club's leading player walks out for a league abroad (GDD v1.56), or retires between seasons with
 * `toId` null (GDD v1.59: a record chase turned down); a young one steps in. A backed player takes
 * half of the fans they won, unless honored.
 */
export function playerLeaves(
  input: GameState,
  world: World,
  playerId: number,
  toId: string | null,
): GameState {
  const rng = restoreRng(input.flagship.rng);
  const players = input.flagship.players.map((player) =>
    player.id === playerId
      ? {
          ...player,
          retiredSeason: input.flagship.season - 1,
          finalSeason: false,
          leftFor: toId,
          contract: null,
          backing: player.backing?.honors ? player.backing : null,
        }
      : player,
  );
  const state = {
    ...input,
    countries: fansLeave(input.countries, input.flagship, players, world),
  };
  const flagship = staffClubs(
    { ...state.flagship, players },
    world,
    rng,
    youthLevels(state.countries, state, world),
  );
  return { ...state, flagship: { ...flagship, rng: saveRng(rng) } };
}

const EMPTY_TALLY = { matches: 0, scores: 0, playoffScores: 0, finalScores: 0 };

const playing = (player: Player) => player.retiredSeason === null;

/** The club's leading player (not retired), if it has one. */
export function leadingPlayer(flagship: FlagshipState, clubId: number): Player | undefined {
  return flagship.players.find((player) => playing(player) && player.clubId === clubId);
}

/** What a club's star adds to its rating in matches (GDD v1.16); nothing without a star. */
export function starStrength(flagship: FlagshipState, clubId: number, world: World): number {
  const player = leadingPlayer(flagship, clubId);
  if (!player || player.starSince === null) return 0;
  return world.config.flagship.stars.strengthPerSkill * player.skill;
}

/**
 * A new star's wage a quarter (GDD v1.30): a share of the league's running cost, or of its income
 * where that is more (GDD v1.59: a rich league's stars know what it earns).
 */
export function newStarWage(running: number, income: number, world: World): number {
  const { wageShare, incomeShare } = world.config.flagship.payroll;
  return Math.max(wageShare * running, incomeShare * income);
}

/**
 * A star's wage a quarter where a new star earns `fresh`: what the contract says, as a multiple of it
 * (GDD v1.59). Under a salary cap (GDD v1.39) it stops at
 * `agreement.cap.starWageLimit` times a new star's.
 */
export function starWage(player: Player, fresh: number, world: World, capped = false): number {
  if (player.starSince === null) return 0;
  const pay = player.contract?.pay ?? 1;
  const limit = capped ? world.config.flagship.agreement.cap.starWageLimit : pay;
  return fresh * Math.min(pay, limit);
}

/** A fresh backing (GDD v1.16): influence from 0, no fans won yet, at a spend level's weight. */
export function newBacking(
  season: number,
  paid: number,
  weight = 1,
  influence = 0,
): NonNullable<Player["backing"]> {
  // Key order follows the save schema, so a loaded state re-serializes identically.
  return {
    season,
    influence,
    weight,
    honors: false,
    mentee: null,
    paid,
    fans: { seat: 0, home: 0 },
    income: 0,
  };
}

/**
 * How well a star played last, as a factor on what backing them does (GDD v1.59): their scores
 * against that season's top scorer, so it is read from goals the player sees, never from skill.
 */
export function starForm(player: Player, flagship: FlagshipState, world: World): number {
  const line = player.career.at(-1);
  const top = flagship.seasons.find((s) => s.season === line?.season)?.topScorer?.scores;
  if (!line || !top) return 1;
  const { scale, min, max } = world.config.flagship.stars.form;
  return clamp((line.scores / top) * scale, min, max);
}

/** Each backing at work and what it pulls: influence × weight × form (GDD v1.44, v1.59). */
export function starPulls(
  flagship: FlagshipState,
  world: World,
): { player: Player; pull: number }[] {
  // Backed players at the seat, plus the fading afterglow of stars retired with honors.
  const afterglow = flagship.players.filter((p) => !playing(p) && p.backing?.honors);
  return [...seatBacked(flagship), ...afterglow].map((player) => ({
    player,
    pull:
      (player.backing?.influence ?? 0) *
      (player.backing?.weight ?? 1) *
      starForm(player, flagship, world),
  }));
}

/**
 * A backed star who goes takes a share of the fans they won (GDD v1.59), at the seat and at home:
 * dropped, retired without honors or a successor, or gone abroad. `after` is the same players then.
 */
export function fansLeave(
  countries: CountryState[],
  before: FlagshipState,
  after: readonly Player[],
  world: World,
): CountryState[] {
  const now = new Map(after.map((player) => [player.id, player]));
  const lost = new Map<string, number>();
  for (const player of before.players) {
    const { backing } = player;
    if (!backing || backing.honors || now.get(player.id)?.backing) continue;
    // A successor who took the backing keeps the fans too.
    const heir = before.players.find((p) => p.id === backing.mentee);
    if (heir && !heir.backing && now.get(heir.id)?.backing) continue;
    const seat = before.clubs.find((club) => club.id === player.clubId)?.countryId ?? "";
    const share = world.config.flagship.stars.leaveShare;
    lost.set(seat, (lost.get(seat) ?? 0) + share * backing.fans.seat);
    lost.set(player.countryId, (lost.get(player.countryId) ?? 0) + share * backing.fans.home);
  }
  return loseCasual(countries, lost);
}

/**
 * Writes down what each backed star brought this quarter (GDD v1.59): `credit` is what one star's
 * full pull brought, by country, and `fade` the share of them who would be fans by now without the
 * star, or are not any more.
 */
export function creditStars(
  flagship: FlagshipState,
  world: World,
  credit: { fans: ReadonlyMap<string, number>; fade: ReadonlyMap<string, number>; income: number },
): FlagshipState {
  const pulls = new Map(starPulls(flagship, world).map(({ player, pull }) => [player.id, pull]));
  const seatId = flagship.countryId;
  const players = flagship.players.map((player) => {
    const { backing } = player;
    if (!backing) return player;
    const pull = pulls.get(player.id) ?? 0;
    const kept = (id: string, had: number) =>
      had * (1 - (credit.fade.get(id) ?? 0)) + pull * (credit.fans.get(id) ?? 0);
    const club = flagship.clubs.find((c) => c.id === player.clubId)?.countryId;
    const fans = {
      seat: club === seatId ? kept(seatId, backing.fans.seat) : backing.fans.seat,
      home:
        player.countryId === seatId ? backing.fans.home : kept(player.countryId, backing.fans.home),
    };
    return {
      ...player,
      backing: { ...backing, fans, income: backing.income + pull * credit.income },
    };
  });
  const markets = [...credit.fans].map(([countryId, fans]) => ({
    countryId,
    fans,
    fade: credit.fade.get(countryId) ?? 0,
  }));
  const starWorth = { income: credit.income, markets };
  return { ...flagship, players, starWorth };
}

/** Casual fans who stop following, by country: whole people, never more than there are. */
export function loseCasual(
  countries: CountryState[],
  lost: ReadonlyMap<string, number>,
): CountryState[] {
  if (![...lost.values()].some((count) => count >= 1)) return countries;
  return countries.map((country) => {
    const count = Math.floor(lost.get(country.countryId) ?? 0);
    if (count < 1) return country;
    const fans = country.fans.map((fan, i) =>
      i === PLAYER_INDEX ? { ...fan, casual: fan.casual - Math.min(fan.casual, count) } : fan,
    );
    return { ...country, fans };
  });
}

/** The stars at the seat's active clubs: the ones holding the league's star places. */
export function seatStars(flagship: FlagshipState): Player[] {
  const active = new Set(activeClubs(flagship).map((club) => club.id));
  return flagship.players.filter(
    (player) => playing(player) && player.starSince !== null && active.has(player.clubId),
  );
}

/**
 * Backed players still playing: each holds a backing slot. A mentored successor may hold one
 * before becoming a star; an honored retiree's fading afterglow holds none.
 */
export function backedStars(flagship: FlagshipState): Player[] {
  return flagship.players.filter((player) => playing(player) && player.backing !== null);
}

/** Backed players playing at the seat's active clubs: the ones whose influence acts and grows. */
function seatBacked(flagship: FlagshipState): Player[] {
  const active = new Set(activeClubs(flagship).map((club) => club.id));
  return backedStars(flagship).filter((player) => active.has(player.clubId));
}

/** The seat league's price for backing a star now: quarters of its running cost (GDD v1.44). */
export function backingPrice(
  state: Pick<GameState, "countries" | "flagship" | "growthNodes" | "growth">,
  world: World,
): number {
  return seatPrice(state, world, world.config.flagship.backing.priceQuarters);
}

/** Backing slots at the current PP tier. */
export function backingSlots(state: Pick<GameState, "ppTier">, world: World): number {
  return world.config.ppTiers.find((entry) => entry.tier === state.ppTier)?.backingSlots ?? 0;
}

/**
 * What backed stars do for the sport (GDD v1.16): factors on casual conversion in the flagship
 * country and on media reach out of it, from the backed stars playing at the seat; on the seat
 * league's income, and on casual conversion where each was born (GDD v1.59). Off the seat their
 * effects pause.
 */
export function backingEffects(flagship: FlagshipState, world: World, starPull = 1) {
  const { casualConversion, mediaReach, income, home } = world.config.flagship.backing;
  const pulls = starPulls(flagship, world);
  const influence = pulls.reduce((sum, { pull }) => sum + pull, 0);
  const homes = new Map<string, number>();
  for (const { player, pull } of pulls)
    if (player.countryId !== flagship.countryId)
      homes.set(player.countryId, (homes.get(player.countryId) ?? 1) + home * pull);
  return {
    countryId: flagship.countryId,
    // Star-driven coverage pulls harder (GDD v1.35).
    casualConversion: 1 + casualConversion * influence * starPull,
    mediaReach: 1 + mediaReach * influence,
    income: 1 + income * influence,
    homes,
  };
}

/**
 * How gripping a finished season was, for the broadcast (GDD v1.23): read from its stories in
 * priority order, so a runaway or a foregone league outweighs a close finish.
 */
export function seasonInterest(
  seasons: readonly SeasonSummary[],
  index: number,
  world: World,
): SeasonInterest {
  const stories = seasonStories(seasons, index, world);
  if (stories.includes("foregone") || stories.includes("runaway")) return "runaway";
  if (stories.includes("dynasty")) return "dynasty";
  if (stories.some((story) => ["closeFinish", "firstTitle", "underdog"].includes(story))) {
    return "gripping";
  }
  return "ordinary";
}

/** What the flagship's broadcast does now (GDD v1.23, v1.27). */
export interface BroadcastEffects {
  /** The seat country, or null when no league holds the seat: nothing broadcasts. */
  countryId: string | null;
  /** The last finished season at the seat; ordinary before the first. */
  interest: SeasonInterest;
  /** The seat league's health factor, 0–1. */
  health: number;
  /**
   * The lift on media reach where the league airs at full strength, ≥ 0: ceiling × interest ×
   * health plus the fading pulse. A market gets boost × its link from the seat ÷ the strongest.
   */
  boost: number;
  /** The fading season-end pulse alone, included in boost. */
  pulse: number;
  /** Each market the seat's media reaches, by country index: its link ÷ the strongest, 0–1. */
  reach: ReadonlyMap<number, number>;
  /** Extra casual churn per quarter by country index, at Near-Collapse only. */
  ripple: ReadonlyMap<number, number>;
}

const reachCache = new WeakMap<World, Map<number, ReadonlyMap<number, number>>>();

/**
 * The markets a country's media reaches (GDD v1.23): every media link out of it, by target, as a
 * share of the strongest. Empty for a small media market.
 */
export function mediaReachFrom(world: World, source: number): ReadonlyMap<number, number> {
  let bySource = reachCache.get(world);
  if (!bySource) {
    bySource = new Map();
    reachCache.set(world, bySource);
  }
  const cached = bySource.get(source);
  if (cached) return cached;
  const links = world.inbound.flatMap((inbound, target) =>
    inbound
      .filter((link) => link.source === source && link.media > 0)
      .map((link) => ({ target, media: link.media })),
  );
  const strongest = Math.max(0, ...links.map((link) => link.media));
  const reach = new Map(links.map((link) => [link.target, link.media / strongest]));
  bySource.set(source, reach);
  return reach;
}

const NOWHERE: ReadonlyMap<number, number> = new Map();

/**
 * The seat's reach with its players from abroad followed at home (GDD v1.37): each leading player
 * of an active club who was born in another market adds to the link into that market, more for a
 * star, up to the strongest link.
 */
function followedReach(
  flagship: FlagshipState,
  world: World,
  reach: ReadonlyMap<number, number>,
  exhibitions: readonly string[],
): ReadonlyMap<number, number> {
  const { link, starFactor } = world.config.standouts.follow;
  // A flagship exhibition (GDD v1.41) airs where a director hosted it.
  if (exhibitions.length > 0) {
    const shown = new Map(reach);
    const lift = world.config.directors.asks.exhibition.link;
    for (const countryId of exhibitions) {
      const at = indexOf(world, countryId);
      if (countryId !== flagship.countryId) shown.set(at, Math.min(1, (shown.get(at) ?? 0) + lift));
    }
    return followedReach(flagship, world, shown, []);
  }
  const active = new Set(activeClubs(flagship).map((club) => club.id));
  const abroad = flagship.players.filter(
    (player) =>
      playing(player) && active.has(player.clubId) && player.countryId !== flagship.countryId,
  );
  if (abroad.length === 0 || link <= 0) return reach;
  const followed = new Map(reach);
  for (const player of abroad) {
    const home = indexOf(world, player.countryId);
    const lift = link * (player.starSince === null ? 1 : starFactor);
    followed.set(home, Math.min(1, (followed.get(home) ?? 0) + lift));
  }
  return followed;
}

/**
 * The flagship's broadcast (GDD v1.23, revised v1.27): while a league holds the seat, media reach
 * into every market its media reaches is multiplied by 1 + (ceiling × interest × health + a pulse
 * fading from the last season's end) × the market's link from the seat ÷ the strongest. A league
 * at Near-Collapse ripples instead: casual churn where it airs. The seat country is never a target
 * of its own links: it pays for a failing league through the league.
 */
export function broadcastEffects(
  state: Pick<
    GameState,
    "flagship" | "countries" | "quarter" | "agreement" | "directors" | "elite"
  >,
  world: World,
): BroadcastEffects {
  const settings = world.config.flagship.broadcast;
  const { flagship } = state;
  const seat = indexOf(world, flagship.countryId);
  const league = state.countries[seat]?.league ?? null;
  const last = flagship.seasons.length - 1;
  // A newly seated flagship has no finished season of its own: ordinary, and no pulse.
  const own = last >= 0 && flagship.seasons[last]?.countryId === flagship.countryId;
  const interest = own ? seasonInterest(flagship.seasons, last, world) : "ordinary";
  // A season lost to a stoppage goes dark (GDD v1.39), as a seat without a league does.
  if (league === null || seasonStopped(state)) {
    return {
      countryId: null,
      interest,
      health: 0,
      boost: 0,
      pulse: 0,
      reach: NOWHERE,
      ripple: NOWHERE,
    };
  }

  // An Elite place carries the broadcast further (GDD v1.56).
  const ceiling =
    settings.ceiling[league.tier] * (flagshipIsElite(state) ? world.config.elite.broadcast : 1);
  const health = settings.health[league.health];
  const since = own ? state.quarter - (flagship.seasons[last]?.quarter ?? 0) : Infinity;
  const fade = Math.max(0, 1 - since / settings.pulse.fadeQuarters);
  const pulse = ceiling * settings.pulse.size * settings.pulse.story[interest] * health * fade;
  const reach = followedReach(flagship, world, mediaReachFrom(world, seat), exhibitionsNow(state));
  const ripple =
    league.health === "near-collapse"
      ? new Map([...reach].map(([target, link]) => [target, settings.rippleShare * link]))
      : NOWHERE;
  return {
    countryId: flagship.countryId,
    interest,
    health,
    // A paying exclusive TV deal keeps the league on pay-TV: its lift is cut (GDD v1.28).
    boost:
      (ceiling * settings.interest[interest] * health + pulse) *
      (exclusiveTv(flagship) ? 1 - world.config.flagship.deals.exclusivityLiftCut : 1),
    pulse,
    reach,
    ripple,
  };
}

/** Why a star cannot be backed now (GDD v1.16), or null if they can. */
export type BackBlocker = "window" | "notStar" | "backed" | "slots" | "money";
export function backStarBlocker(
  state: GameState,
  world: World,
  playerId: number,
): BackBlocker | null {
  // From the season's end, when their card asks (GDD v1.54), until the offseason closes.
  if (!betweenSeasons(state)) return "window";
  const player = state.flagship.players.find((p) => p.id === playerId);
  if (!player || !seatStars(state.flagship).includes(player)) return "notStar";
  if (player.backing !== null) return "backed";
  if (backedStars(state.flagship).length >= backingSlots(state, world)) return "slots";
  if (purseCash(state, "seat") < backingPrice(state, world)) return "money";
  return null;
}

/** Why a backing cannot be dropped now, or null if it can. */
export type DropBlocker = "window" | "notBacked";
export function dropStarBlocker(
  state: GameState,
  _world: World,
  playerId: number,
): DropBlocker | null {
  if (!betweenSeasons(state)) return "window";
  const player = state.flagship.players.find((p) => p.id === playerId);
  if (!player || player.backing === null) return "notBacked";
  return null;
}

/** Why a star cannot be backed now, or null if they can. */
export function backBlocker(state: GameState, world: World, playerId: number): string | null {
  switch (backStarBlocker(state, world, playerId)) {
    case "window":
      return "stars can only be backed between seasons";
    case "notStar":
      return "only a star playing in the flagship league can be backed";
    case "backed":
      return "that star is already backed";
    case "slots":
      return "every backing slot is taken";
    case "money": {
      const price = backingPrice(state, world);
      return `the seat league is short: costs ${price.toFixed(2)}, it has ${purseCash(state, "seat").toFixed(2)}`;
    }
    case null:
      return null;
  }
}

/** Why a backing cannot be dropped now, or null if it can. */
export function dropBlocker(state: GameState, world: World, playerId: number): string | null {
  switch (dropStarBlocker(state, world, playerId)) {
    case "window":
      return "a star can only be dropped in the offseason";
    case "notBacked":
      return "that star is not backed";
    case null:
      return null;
  }
}

/** Backs a star (checked by the caller): the seat league pays, influence from 0. */
export function backStar(state: GameState, world: World, playerId: number): GameState {
  const price = backingPrice(state, world);
  const backing = newBacking(state.flagship.season, price);
  const paid = pay(state, "seat", price);
  return {
    ...paid,
    flagship: {
      ...state.flagship,
      players: state.flagship.players.map((p) => (p.id === playerId ? { ...p, backing } : p)),
    },
  };
}

/**
 * Drops a backing (checked by the caller): its influence is lost. Dropping a star at full
 * influence costs goodwill (GDD v1.16): a share of the player's hardcore fans in the flagship
 * country turn casual now, and the dropped-star pressure card follows. Half of the casual fans they
 * won go at any influence (GDD v1.59).
 */
export function dropStar(state: GameState, world: World, playerId: number): GameState {
  const player = state.flagship.players.find((p) => p.id === playerId);
  const players = state.flagship.players.map((p) =>
    p.id === playerId ? { ...p, backing: null } : p,
  );
  const next: GameState = {
    ...state,
    countries: fansLeave(state.countries, state.flagship, players, world),
    flagship: { ...state.flagship, players },
  };
  if ((player?.backing?.influence ?? 0) < 1) return next;
  const index = indexOf(world, state.flagship.countryId);
  const share = world.config.flagship.stars.dropDemotionShare;
  return {
    ...next,
    countries: next.countries.map((country, i) =>
      i === index
        ? {
            ...country,
            fans: country.fans.map((fans, f) =>
              f === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
            ),
          }
        : country,
    ),
    landmarks: [
      ...next.landmarks,
      // Dropped in the offseason, after the season just finished (GDD v1.24).
      landmarks.starDropped(
        state.turn,
        state.quarter,
        state.flagship.countryId,
        state.flagship.seasons.at(-1)?.season ?? state.flagship.season - 1,
        playerId,
      ),
    ],
  };
}

/** The chance that next season is a player's last, at next season's age. */
export function finalSeasonChance(
  player: Pick<Player, "peakSkill" | "skill">,
  age: number,
  world: World,
): number {
  const rule = world.config.flagship.players.finalSeason;
  if (age < rule.fromAge) return 0;
  if (age >= rule.lastAge) return 1;
  const lost = player.peakSkill > 0 ? Math.max(0, 1 - player.skill / player.peakSkill) : 0;
  return clamp(rule.base + rule.perYear * (age - rule.fromAge) + rule.perLostShare * lost, 0, 1);
}

/** A club's scores in a finished season, playoffs included. */
export function clubSeasonScores(summary: SeasonSummary, clubId: number): number {
  const row = summary.standings.find((r) => r.clubId === clubId);
  const playoff = summary.playoffs.reduce(
    (sum, m) => sum + (m.homeId === clubId ? m.homeScore : m.awayId === clubId ? m.awayScore : 0),
    0,
  );
  return (row?.scoreFor ?? 0) + playoff;
}

interface SeasonEnd {
  flagship: FlagshipState;
  newStarIds: number[];
  landmarks: Landmark[];
}

/**
 * The leading players' season end (GDD v1.16), after career lines are written and before ratings
 * drift: the top scorer may become a star, players who played their final season retire, and
 * everyone still playing ages into next season (skill, and perhaps a final season announced).
 * Retired players' clubs are restaffed when clubs are fitted. Stars change clubs only when a
 * contract ends (GDD v1.59, src/sim/star-stories.ts). `chasing` says who is close enough to the
 * scoring record to be asked about before they retire.
 */
function playersSeasonEnd(
  flagship: FlagshipState,
  summary: SeasonSummary,
  tier: LeagueTierId,
  world: World,
  rng: Rng,
  turn: number,
  quarter: number,
  shape: ShapeFactors,
  chasing: (flagship: FlagshipState, player: Player) => boolean,
): SeasonEnd {
  const { stars, contracts } = world.config.flagship;
  const { season, countryId } = summary;
  const found: Landmark[] = [];
  let players = flagship.players.map((player) => ({ ...player }));
  const current = () => ({ ...flagship, players });

  // Stars are made by standout seasons (GDD v1.35): the Player of the Season, the top scorer, and
  // any club's leading player whose share of the club's scores reaches clubShare, best first,
  // while places are open.
  const newStarIds: number[] = [];
  const lineOf = (player: Player) => player.career.find((line) => line.season === season);
  const shareOf = (player: Player) => {
    const line = lineOf(player);
    const clubScores = line ? clubSeasonScores(summary, line.clubId) : 0;
    return line && clubScores > 0 ? line.scores / clubScores : 0;
  };
  const standout = (player: Player) =>
    player.id === summary.playerOfSeason || player.id === summary.topScorer?.playerId;
  const candidates = players
    .filter(
      (player) =>
        playing(player) &&
        player.starSince === null &&
        (lineOf(player)?.matches ?? 0) > 0 &&
        (standout(player) || shareOf(player) >= stars.clubShare[summary.scoring]),
    )
    .sort(
      (a, b) => Number(standout(b)) - Number(standout(a)) || shareOf(b) - shareOf(a) || a.id - b.id,
    );
  for (const candidate of candidates) {
    // Star pay and an attacking style make room for more stars (GDD v1.35).
    if (seatStars(current()).length >= stars.places[tier] + Math.round(shape.starPlaces - 1)) break;
    const first = !players.some((player) => player.starSince !== null);
    candidate.starSince = season;
    candidate.contract = { until: season + contracts.seasons, pay: 1 };
    newStarIds.push(candidate.id);
    if (first)
      found.push(
        landmarks.starLandmark(
          "firstStar",
          turn,
          quarter,
          countryId,
          season,
          candidate.id,
          lineOf(candidate)?.clubId ?? candidate.clubId,
        ),
      );
  }

  // Backed players who played the season at the seat grow in influence.
  const { influenceSeasons } = world.config.flagship.backing;
  for (const backed of seatBacked(current())) {
    // A backing inherited by a mentored successor starts growing from next season.
    if (backed.backing === null || backed.backing.season > season) continue;
    const influence = Math.min(1, backed.backing.influence + 1 / influenceSeasons);
    backed.backing = { ...backed.backing, influence };
  }

  const held = new Set(
    players.filter((p) => p.finalSeason && chasing(current(), p)).map((player) => player.id),
  );
  retirePlayers(players, flagship, season, countryId, world, turn, quarter, found, held);
  players = agePlayers(
    players,
    flagship,
    season,
    countryId,
    world,
    rng,
    turn,
    quarter,
    found,
    held,
  );

  // A new all-time top scorer of this league, once it has a history.
  const leaguesSeasons = flagship.seasons.filter((s) => s.countryId === countryId).length + 1;
  if (leaguesSeasons >= stars.recordMinSeasons) {
    const total = leagueScores(flagship, countryId);
    const leader = (upTo: number) =>
      [...players].sort((a, b) => total(b, upTo) - total(a, upTo) || a.id - b.id)[0];
    const before = leader(season - 1);
    const after = leader(season);
    if (
      after &&
      before &&
      after.id !== before.id &&
      total(after, season) > total(before, season - 1)
    ) {
      found.push(
        landmarks.scoringRecord(turn, quarter, countryId, season, after.id, total(after, season)),
      );
    }
  }
  return { flagship: current(), newStarIds, landmarks: found };
}

/** A player's career scores for one country's flagship clubs, up to a season. */
export function leagueScores(flagship: FlagshipState, countryId: string) {
  const here = new Set(flagship.clubs.filter((c) => c.countryId === countryId).map((c) => c.id));
  return (player: Player, upTo = Number.POSITIVE_INFINITY) =>
    player.career
      .filter((line) => line.season <= upTo && here.has(line.clubId))
      .reduce((sum, line) => sum + line.scores, 0);
}

/**
 * Honored retirees' afterglow fades a step; players who played their final season retire. A
 * mentored successor takes the backing with a share of its influence; a star retired with honors
 * keeps a fading afterglow; otherwise the backing ends. Updates `players` in place.
 */
function retirePlayers(
  players: Player[],
  flagship: FlagshipState,
  season: number,
  countryId: string,
  world: World,
  turn: number,
  quarter: number,
  found: Landmark[],
  held: ReadonlySet<number> = new Set(),
): void {
  const { afterglowSeasons, mentorShare } = world.config.flagship.stars;
  // An honored retiree's afterglow fades a step each season.
  for (const player of players) {
    if (playing(player) || !player.backing?.honors) continue;
    const influence = player.backing.influence - 1 / afterglowSeasons;
    player.backing = influence > 1e-9 ? { ...player.backing, influence } : null;
  }

  // Players who played their final season retire. A mentored successor takes the backing with a
  // share of its influence; a star retired with honors keeps a fading afterglow; otherwise the
  // backing ends.
  for (const player of players) {
    if (!playing(player) || !player.finalSeason || held.has(player.id)) continue;
    player.retiredSeason = season;
    player.contract = null;
    player.finalSeason = false;
    const backing = player.backing;
    const mentee = backing?.mentee ? players.find((p) => p.id === backing.mentee) : undefined;
    if (backing && mentee && playing(mentee) && mentee.backing === null) {
      const share = mentorShare * backing.influence;
      mentee.backing = newBacking(season + 1, 0, backing.weight, share);
    }
    player.backing = backing?.honors ? { ...backing, mentee: null } : null;
    if (player.starSince === null) continue;
    const club = flagship.clubs.find((c) => c.id === player.clubId);
    found.push(
      landmarks.starLandmark(
        "starRetired",
        turn,
        quarter,
        club?.countryId ?? countryId,
        season,
        player.id,
        player.clubId,
      ),
    );
  }
}

/** Everyone still playing ages into next season (skill, and perhaps a final season announced). */
function agePlayers(
  players: Player[],
  flagship: FlagshipState,
  season: number,
  countryId: string,
  world: World,
  rng: Rng,
  turn: number,
  quarter: number,
  found: Landmark[],
  held: ReadonlySet<number> = new Set(),
): Player[] {
  const rules = world.config.flagship.players;
  const aged = players.map((player) => {
    if (!playing(player)) return player;
    const age = season + 1 - player.birthSeason;
    const wobble = rules.career.wobble * (2 * nextFloat(rng) - 1);
    const skill = clamp(
      player.peakSkill * careerShare(age, world) + wobble,
      rules.skill.min,
      rules.skill.max,
    );
    const older = { ...player, skill };
    const last = nextFloat(rng) < finalSeasonChance(older, age, world);
    return { ...older, finalSeason: last || held.has(player.id) };
  });
  for (const player of aged) {
    if (!playing(player) || !player.finalSeason || player.starSince === null) continue;
    if (held.has(player.id)) continue;
    const club = flagship.clubs.find((c) => c.id === player.clubId);
    found.push(
      landmarks.starFinalSeason(
        turn,
        quarter,
        club?.countryId ?? countryId,
        season,
        player.id,
        player.clubId,
        player.backing !== null,
      ),
    );
  }
  return aged;
}

/**
 * A season lost to a stoppage ends (GDD v1.39): nobody played, so no star is made, no backing
 * grows and no career line is written, but a year passes: final seasons end in retirement and
 * everyone still playing ages.
 */
function lostSeasonEnd(
  flagship: FlagshipState,
  world: World,
  rng: Rng,
  turn: number,
  quarter: number,
): SeasonEnd {
  const found: Landmark[] = [];
  const { season, countryId } = flagship;
  const players = flagship.players.map((player) => ({ ...player }));
  retirePlayers(players, flagship, season, countryId, world, turn, quarter, found);
  const aged = agePlayers(players, flagship, season, countryId, world, rng, turn, quarter, found);
  return { flagship: { ...flagship, players: aged }, newStarIds: [], landmarks: found };
}

/** The season's top scorer: most scores, then fewer matches, then the lower id. */
function topScorer(flagship: FlagshipState, tallies: readonly PlayerTally[]): TopScorer | null {
  const best = [...tallies].sort(
    (a, b) => b.scores - a.scores || a.matches - b.matches || a.playerId - b.playerId,
  )[0];
  const player = best && flagship.players.find((p) => p.id === best.playerId);
  if (!best || !player || best.scores === 0) return null;
  return { playerId: player.id, clubId: player.clubId, scores: best.scores };
}

/**
 * The season's Player of the Season (GDD v1.33): the most points from the season's record, by
 * config `awards` (scores, the club's finish, playoff and final scores); ties go to fewer matches,
 * then the lower id. Null when nobody played.
 */
export function playerOfSeason(
  flagship: FlagshipState,
  tallies: readonly PlayerTally[],
  championId: number,
  runnerUpId: number,
  world: World,
): number | null {
  const weights = world.config.awards;
  // Scores count in units of the reference rule's scores a game (GDD v1.34).
  const unit = scoreUnit(world, flagship.scoring);
  const scored = tallies.flatMap((tally) => {
    const player = flagship.players.find((p) => p.id === tally.playerId);
    if (!player || tally.matches === 0) return [];
    const finish =
      player.clubId === championId
        ? weights.champion
        : player.clubId === runnerUpId
          ? weights.runnerUp
          : 0;
    const points =
      (tally.scores * weights.score +
        tally.playoffScores * weights.playoffScore +
        tally.finalScores * weights.finalScore) /
        unit +
      finish;
    return [{ tally, points }];
  });
  const best = scored.sort(
    (a, b) =>
      b.points - a.points ||
      a.tally.matches - b.tally.matches ||
      a.tally.playerId - b.tally.playerId,
  )[0];
  return best && best.points > 0 ? best.tally.playerId : null;
}

/** At a season's end, each tallied player who played gains a permanent career line. */
function closeCareers(flagship: FlagshipState, tallies: readonly PlayerTally[]): FlagshipState {
  const tallied = new Map(tallies.map((tally) => [tally.playerId, tally]));
  return {
    ...flagship,
    players: flagship.players.map((player) => {
      const tally = tallied.get(player.id);
      if (!tally || tally.matches === 0) return player;
      const { playerId: _id, ...counts } = tally;
      const line: CareerLine = { season: flagship.season, clubId: player.clubId, ...counts };
      return { ...player, career: [...player.career, line] };
    }),
  };
}

/** Staffs a flagship read from a save older than players (format 10 → 11 migration). */
export function staffFlagship(flagship: FlagshipState, world: World): FlagshipState {
  const rng = restoreRng(flagship.rng);
  const staffed = staffClubs(flagship, world, rng);
  return { ...staffed, rng: saveRng(rng) };
}

/** The active clubs' ratings now, in club order. */
export function activeRatings(flagship: FlagshipState) {
  return activeClubs(flagship).map((club) => ({ clubId: club.id, rating: club.rating }));
}

/**
 * A fresh table for the active clubs, and the season clock from `quarter`. The season plays the
 * scoring rule `scoring` throughout (GDD v1.16: no season mixes two rules).
 */
/**
 * Starts a season at `quarter`. One started by closing the offseason is played in three quarters
 * (GDD v1.54), the fourth being the offseason's; any other start (the
 * campaign's first season, a seat sent home, a league re-formed) runs to the configured season end.
 */
function startSeason(
  flagship: FlagshipState,
  world: World,
  quarter: number,
  scoring: ScoringOption,
  fullYear = false,
): FlagshipState {
  return {
    ...flagship,
    offseason: false,
    scoring,
    seasonQuarters: fullYear ? SEASON_QUARTERS : quartersUntilSeasonEnd(quarter, world),
    quartersPlayed: 0,
    round: 0,
    table: activeClubs(flagship).map((club) => emptyRow(club.id)),
    startRatings: activeRatings(flagship),
    lastRound: [],
    tallies: activeClubs(flagship).flatMap((club) => {
      const player = leadingPlayer(flagship, club.id);
      return player ? [{ playerId: player.id, ...EMPTY_TALLY }] : [];
    }),
  };
}

/** The flagship at campaign start: the anchor's league holds the seat (GDD v1.11). */
export function newFlagship(
  world: World,
  seed: number,
  countryId: string,
  tier: LeagueTierId,
  quarter: number,
  scoring: ScoringOption,
): FlagshipState {
  // The seat's country is mixed in, so one seed gives different clubs in different markets.
  const mix = Math.imul(indexOf(world, countryId) + 1, 0x85eb_ca6b);
  const rng = restoreRng(createRngState((seed ^ FLAGSHIP_STREAM ^ mix) >>> 0));
  const empty: FlagshipState = {
    countryId,
    pendingCountryId: null,
    offseason: false,
    rng: [],
    season: 1,
    scoring,
    seasonQuarters: 0,
    quartersPlayed: 0,
    round: 0,
    clubs: [],
    nextClubId: 1,
    players: [],
    nextPlayerId: 1,
    tallies: [],
    table: [],
    startRatings: [],
    lastRound: [],
    seasons: [],
    deals: newDeals(seed),
    orphan: null,
    tickets: { countryId, stance: "standard", pending: null },
    starWorth: { income: 0, markets: [] },
    relocation: null,
  };
  const fitted = fitClubs(empty, world, rng, tier);
  return { ...startSeason(fitted, world, quarter, scoring), rng: saveRng(rng) };
}

// ---- Matches --------------------------------------------------------------------------------

/**
 * A side's scores a game under a scoring rule, in units of the reference rule's (GDD v1.34): what
 * score-counted numbers divide by, so a high-scoring sport does not flood awards.
 */
export function scoreUnit(world: World, scoring: ScoringOption): number {
  const { match } = world.config.flagship;
  return (match.chances[scoring] * match.baseRate[scoring]) / match.referenceScores;
}

/** The chance that one of a club's scoring chances scores, under the season's scoring rule. */
export function scoringRate(
  own: number,
  opponent: number,
  home: boolean,
  scoring: ScoringOption,
  world: World,
): number {
  const { match } = world.config.flagship;
  const edge = own - opponent + (home ? match.homeAdvantage / 2 : -match.homeAdvantage / 2);
  const rate = match.baseRate[scoring] + match.ratingEffect[scoring] * edge;
  return clamp(rate, match.minRate, match.maxRate);
}

export function rollScore(rng: Rng, rate: number, chances: number): number {
  let score = 0;
  for (let i = 0; i < chances; i += 1) if (nextFloat(rng) < rate) score += 1;
  return score;
}

/**
 * The chance that one of a club's scores is credited to its leading player rather than the squad
 * (GDD v1.16), rising with the player's hidden skill.
 */
export function creditChance(skill: number, world: World): number {
  const { credit } = world.config.flagship.players;
  return clamp(credit.base + credit.perSkill * (skill - credit.pivot), credit.min, credit.max);
}

/** A played match and how many of each side's scores went to its leading player. */
interface PlayedMatch {
  result: MatchResult;
  credited: [home: number, away: number];
}

function playMatch(
  rng: Rng,
  home: Club,
  away: Club,
  scoring: ScoringOption,
  world: World,
  knockout: boolean,
  credit: ReadonlyMap<number, number>,
  scoringFactor = 1,
): PlayedMatch {
  const { match } = world.config.flagship;
  const homeRate = scoringRate(home.rating, away.rating, true, scoring, world);
  const awayRate = scoringRate(away.rating, home.rating, false, scoring, world);
  // An attacking or defensive style plays more or fewer chances (GDD v1.35).
  const chances = Math.max(1, Math.round(match.chances[scoring] * scoringFactor));
  const homeScore = rollScore(rng, homeRate, chances);
  const awayScore = rollScore(rng, awayRate, chances);
  // Deciders settle a drawn playoff but are not scores, so only the match's scores are credited.
  const credited: [number, number] = [
    rollScore(rng, credit.get(home.id) ?? 0, homeScore),
    rollScore(rng, credit.get(away.id) ?? 0, awayScore),
  ];
  let decidedFor: number | null = null;
  if (knockout && homeScore === awayScore) {
    // Deciders: one roll each until exactly one side scores; then the higher seed (home).
    decidedFor = home.id;
    for (let i = 0; i < match.maxDeciders; i += 1) {
      const h = nextFloat(rng) < homeRate;
      const a = nextFloat(rng) < awayRate;
      if (h !== a) {
        decidedFor = h ? home.id : away.id;
        break;
      }
    }
  }
  return {
    result: { homeId: home.id, awayId: away.id, homeScore, awayScore, decidedFor },
    credited,
  };
}

export function matchWinner(result: MatchResult): number | null {
  if (result.homeScore > result.awayScore) return result.homeId;
  if (result.awayScore > result.homeScore) return result.awayId;
  return result.decidedFor;
}

function record(table: TableRow[], result: MatchResult, world: World): TableRow[] {
  const { points } = world.config.flagship;
  return table.map((row) => {
    const isHome = row.clubId === result.homeId;
    if (!isHome && row.clubId !== result.awayId) return row;
    const own = isHome ? result.homeScore : result.awayScore;
    const other = isHome ? result.awayScore : result.homeScore;
    const won = own > other ? 1 : 0;
    const drawn = own === other ? 1 : 0;
    const lost = own < other ? 1 : 0;
    return {
      clubId: row.clubId,
      played: row.played + 1,
      won: row.won + won,
      drawn: row.drawn + drawn,
      lost: row.lost + lost,
      scoreFor: row.scoreFor + own,
      scoreAgainst: row.scoreAgainst + other,
      points: row.points + won * points.win + drawn * points.draw,
    };
  });
}

/** How many clubs make the American playoffs in a league of `clubCount`. */
export function playoffField(clubCount: number, world: World): number {
  let best: { minClubs: number; clubs: number } | null = null;
  for (const entry of world.config.flagship.playoffs) {
    if (entry.minClubs <= clubCount && (best === null || entry.minClubs > best.minClubs)) {
      best = entry;
    }
  }
  return Math.min(clubCount, best?.clubs ?? 2);
}

/** Bracket order for seeds 1..n (n a power of two): 1 v n, then the halves mirrored. */
function bracket(n: number): number[] {
  let order = [1];
  while (order.length < n) {
    const size = order.length * 2;
    order = order.flatMap((seed) => [seed, size + 1 - seed]);
  }
  return order;
}

/** The playoff bracket: the largest power of two within the configured field. */
export function bracketSize(clubCount: number, world: World): number {
  let size = 1;
  while (size * 2 <= playoffField(clubCount, world)) size *= 2;
  return size < 2 ? 0 : size;
}

function playPlayoffs(
  rng: Rng,
  ranked: readonly TableRow[],
  clubs: ReadonlyMap<number, Club>,
  scoring: ScoringOption,
  world: World,
  credit: ReadonlyMap<number, number>,
  onPlayed: (played: PlayedMatch, stage: "playoff" | "final") => void,
  scoringFactor = 1,
): { matches: MatchResult[]; champion: number; runnerUp: number } {
  const size = Math.max(1, bracketSize(ranked.length, world));
  const seedOf = new Map(ranked.map((row, i) => [row.clubId, i + 1]));
  let alive = bracket(size).map((seed) => ranked[seed - 1]?.clubId ?? 0);
  const matches: MatchResult[] = [];
  let runnerUp = alive[1] ?? alive[0] ?? 0;
  while (alive.length > 1) {
    const winners: number[] = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i] ?? 0;
      const b = alive[i + 1] ?? 0;
      const [homeId, awayId] = (seedOf.get(a) ?? 0) <= (seedOf.get(b) ?? 0) ? [a, b] : [b, a];
      const home = clubs.get(homeId);
      const away = clubs.get(awayId);
      if (!home || !away) throw new Error("Playoff club missing");
      const played = playMatch(rng, home, away, scoring, world, true, credit, scoringFactor);
      const { result } = played;
      onPlayed(played, alive.length === 2 ? "final" : "playoff");
      matches.push(result);
      const winner = matchWinner(result) ?? homeId;
      winners.push(winner);
      if (alive.length === 2) runnerUp = winner === homeId ? awayId : homeId;
    }
    alive = winners;
  }
  return { matches, champion: alive[0] ?? 0, runnerUp };
}

// ---- The quarter ----------------------------------------------------------------------------

export interface FlagshipQuarter {
  flagship: FlagshipState;
  countries: CountryState[];
  landmarks: Landmark[];
}

/**
 * Whether the players' agreement in force at the flagship has a salary cap (GDD v1.39); the
 * default terms before the first agreement.
 */
export function capInForce(state: Pick<GameState, "agreement">, world: World): boolean {
  return state.agreement.current?.cap ?? world.config.flagship.agreement.default.cap;
}

/**
 * Ratings drift at the season's end, pulled toward the league's financial health. A salary cap
 * keeps the clubs closer (GDD v1.39): stronger reversion, smaller random drift.
 */
function driftRatings(
  flagship: FlagshipState,
  world: World,
  rng: Rng,
  league: LeagueState,
  parity = 1,
  capped = false,
) {
  const { rating } = world.config.flagship;
  const cap = world.config.flagship.agreement.cap;
  const reversion = rating.reversion * parity * (capped ? 1 + cap.parity : 1);
  const drift = rating.drift * (capped ? cap.drift : 1);
  const active = activeClubs(flagship);
  const mean = meanRating(active, world);
  const pull = rating.financePull * (rating.healthTarget[league.health] - mean);
  const drifted = new Map(
    active.map((club) => [
      club.id,
      clamp(
        club.rating +
          drift * (2 * nextFloat(rng) - 1) +
          // A draft evens clubs out faster, an open market slower (GDD v1.35).
          reversion * (mean - club.rating) +
          pull,
        rating.min,
        rating.max,
      ),
    ]),
  );
  return {
    ...flagship,
    clubs: flagship.clubs.map((club) =>
      drifted.has(club.id) ? { ...club, rating: drifted.get(club.id) ?? club.rating } : club,
    ),
  };
}

/**
 * A season card's clubRating effect (GDD v1.15): the champion's rating, or every other active
 * club's, moves by `steps` rating steps. The ratings recorded at the season's start stay as they were.
 */
export function moveClubRatings(
  flagship: FlagshipState,
  world: World,
  championId: number,
  target: "champion" | "field",
  steps: number,
): FlagshipState {
  const { rating, stories } = world.config.flagship;
  const moves = (club: Club) =>
    target === "champion"
      ? club.id === championId
      : club.active && club.countryId === flagship.countryId && club.id !== championId;
  return {
    ...flagship,
    clubs: flagship.clubs.map((club) =>
      moves(club)
        ? {
            ...club,
            rating: clamp(club.rating + steps * stories.ratingStep, rating.min, rating.max),
          }
        : club,
    ),
  };
}

/** Whether a country's league can take the seat (GDD v1.13): Minor Pro or Professional. */
export function seatEligible(league: LeagueState | null, world: World): boolean {
  return league !== null && world.config.flagship.seatEligibleTiers.includes(league.tier);
}

/**
 * The share of a country's player hardcore fans who turn casual when the seat leaves it (GDD
 * v1.14, v1.22): a config share, at the anchor one scaled by its resentment (GDD v1.40), × (1 + seat weight × the ethos × the
 * tradition weight there), at most all of them.
 */
export function seatLeaveShare(
  state: Pick<
    GameState,
    | "anchorCountryId"
    | "culture"
    | "growthNodes"
    | "growth"
    | "hallOfFame"
    | "identity"
    | "resentment"
  >,
  world: World,
  countryId: string,
): number {
  const { seatMove } = world.config.flagship;
  const base =
    countryId === state.anchorCountryId
      ? anchorSeatLeaveShare(state.resentment.value, world)
      : seatMove.hardcoreDemotionShare;
  const weight = traditionWeights(state, world)[indexOf(world, countryId)] ?? 0;
  const held = world.config.culture.seatWeight * ethosFactor(world, state.identity, "seat");
  return Math.min(1, base * (1 + held * weight));
}

/** Moves the seat now. `purist` is the share of hardcore fans the country left behind loses. */
function moveSeat(
  flagship: FlagshipState,
  countries: CountryState[],
  world: World,
  to: string,
  purist: number,
): { flagship: FlagshipState; countries: CountryState[] } {
  const from = flagship.countryId;
  let next = countries;
  if (purist > 0) {
    const index = indexOf(world, from);
    const share = purist;
    const country = countries[index];
    if (country) {
      next = [...countries];
      next[index] = {
        ...country,
        fans: country.fans.map((fans, i) =>
          i === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
        ),
      };
    }
  }
  return {
    flagship: {
      ...flagship,
      countryId: to,
      pendingCountryId: null,
      clubs: flagship.clubs.map((club) =>
        club.countryId === from && club.active ? { ...club, active: false } : club,
      ),
    },
    countries: next,
  };
}

/**
 * One quarter of the flagship, after fans, leagues and rivals moved. `quarter` is the quarter being
 * simulated (state.quarter before it advances). Plays the season's rounds due by the end of it;
 * after the season-ending quarter records the champion, drifts ratings, makes a requested seat move
 * and starts the next season with the club count the league tier calls for. While the seat's
 * country has no league, no rounds are played and the season ends without a champion.
 */
export function stepFlagshipQuarter(
  state: Pick<
    GameState,
    | "turn"
    | "anchorCountryId"
    | "genome"
    | "seasonFormat"
    | "flagship"
    | "culture"
    | "growthNodes"
    | "growth"
    | "identity"
    | "agreement"
    | "reversals"
    | "lifeStories"
    | "worldChampionship"
    | "starStories"
    | "traditionStories"
    | "topFight"
    | "quarter"
  >,
  countries: CountryState[],
  world: World,
  quarter: number,
): FlagshipQuarter {
  // No matches in the offseason (GDD v1.24): the flagship waits for it to close.
  if (state.flagship.offseason) return { flagship: state.flagship, countries, landmarks: [] };
  // The quarter after the season's end opens it (GDD v1.54).
  if (seasonOver(state))
    return { flagship: { ...state.flagship, offseason: true }, countries, landmarks: [] };
  const rng = restoreRng(state.flagship.rng);
  const found: Landmark[] = [];
  const shape = shapeFactors(world, state);
  let flagship: FlagshipState = {
    ...state.flagship,
    quartersPlayed: state.flagship.quartersPlayed + 1,
  };
  let nextCountries = countries;
  const league = () => nextCountries[indexOf(world, flagship.countryId)]?.league ?? null;

  const clubs = new Map(activeClubs(flagship).map((club) => [club.id, club]));
  // Stars sent abroad to answer a reversal (GDD v1.49): their clubs play the season without them.
  const away = new Set(playersAway(state, world, flagship.season));
  const isAway = (clubId: number) => away.has(leadingPlayer(flagship, clubId)?.id ?? 0);
  // Players back tired from a World Championship's groups (GDD v1.58) give a share of their best.
  const tired = new Set(tiredPlayers(state, flagship.season));
  // One playing out a contract after half of what he asked, or teaching a successor, gives less.
  const form = (playerId: number | undefined) =>
    (tired.has(playerId ?? 0) ? world.config.worldChampionship.groups.tiredForm : 1) *
    storyForm(state, world, playerId);
  // Matches see each club's rating plus its star's strength; the stored rating never changes.
  const playingAs = new Map(
    [...clubs.values()].map((club) => [
      club.id,
      {
        ...club,
        rating:
          club.rating +
          (isAway(club.id)
            ? 0
            : form(leadingPlayer(flagship, club.id)?.id) * starStrength(flagship, club.id, world)),
      },
    ]),
  );
  const ids = flagship.table.map((row) => row.clubId);
  const rounds = totalRounds(ids.length);
  // This season's tallies, updated in place as matches are played (none if not tallied).
  const tallies = flagship.tallies?.map((tally) => ({ ...tally })) ?? null;
  const tallyOf = new Map<number, PlayerTally>();
  const credit = new Map<number, number>();
  for (const club of clubs.values()) {
    const player = leadingPlayer(flagship, club.id);
    if (!player || away.has(player.id)) continue;
    const mentored = flagship.players.some((p) => playing(p) && p.backing?.mentee === player.id);
    const lift = mentored ? world.config.flagship.stars.mentorCreditLift : 0;
    credit.set(club.id, form(player.id) * Math.min(1, creditChance(player.skill, world) + lift));
    const tally = tallies?.find((t) => t.playerId === player.id);
    if (tally) tallyOf.set(club.id, tally);
  }
  const count = ({ result, credited }: PlayedMatch, stage: "league" | "playoff" | "final") => {
    const sides = [
      [result.homeId, credited[0]],
      [result.awayId, credited[1]],
    ] as const;
    for (const [clubId, scores] of sides) {
      const tally = tallyOf.get(clubId);
      if (!tally) continue;
      tally.matches += 1;
      tally.scores += scores;
      if (stage !== "league") tally.playoffScores += scores;
      if (stage === "final") tally.finalScores += scores;
    }
  };
  const stopped = seasonStopped(state);
  if (league() !== null && !stopped) {
    const due = Math.floor((rounds * flagship.quartersPlayed) / flagship.seasonQuarters);
    let table = flagship.table;
    let lastRound = flagship.lastRound;
    for (let round = flagship.round; round < due; round += 1) {
      lastRound = roundPairs(ids, round).map(([homeId, awayId]) => {
        const home = playingAs.get(homeId);
        const away = playingAs.get(awayId);
        if (!home || !away) throw new Error("Flagship fixture names a club not in the league");
        const played = playMatch(
          rng,
          home,
          away,
          flagship.scoring,
          world,
          false,
          credit,
          shape.scoring,
        );
        count(played, "league");
        return played.result;
      });
      for (const result of lastRound) table = record(table, result, world);
    }
    flagship = { ...flagship, table, lastRound, round: Math.max(flagship.round, due), tallies };
  }

  if (flagship.quartersPlayed >= flagship.seasonQuarters) {
    const current = league();
    const newQuarter = quarter + 1;
    if (stopped) {
      // A lost season ends with no champion and no summary, but its number is spent.
      const ended = lostSeasonEnd(flagship, world, rng, state.turn, newQuarter);
      nextCountries = fansLeave(nextCountries, flagship, ended.flagship.players, world);
      flagship = { ...ended.flagship, season: flagship.season + 1 };
      found.push(...ended.landmarks);
    } else if (current !== null && rounds > 0 && flagship.round >= rounds) {
      const ranked = rankTable(flagship.table);
      const format: SeasonFormat = state.seasonFormat;
      const playoffs =
        format === "american"
          ? playPlayoffs(
              rng,
              ranked,
              playingAs,
              flagship.scoring,
              world,
              credit,
              count,
              shape.scoring,
            )
          : {
              matches: [],
              champion: ranked[0]?.clubId ?? 0,
              runnerUp: ranked[1]?.clubId ?? 0,
            };
      const summary: SeasonSummary = {
        season: flagship.season,
        quarter: newQuarter,
        countryId: flagship.countryId,
        format,
        scoring: flagship.scoring,
        championId: playoffs.champion,
        runnerUpId: playoffs.runnerUp,
        standings: ranked,
        playoffs: playoffs.matches,
        startRatings: flagship.startRatings,
        topScorer: tallies === null ? null : topScorer(flagship, tallies),
        newStarIds: [],
        crowd: seasonCrowd(nextCountries, world, flagship.countryId),
        recordCrowd: false,
        venueLevel: current.venue.level,
        playerOfSeason:
          tallies === null
            ? null
            : playerOfSeason(flagship, tallies, playoffs.champion, playoffs.runnerUp, world),
      };
      const crowd = recordCrowd(nextCountries, world, flagship.countryId, summary.crowd ?? 0);
      nextCountries = crowd.countries;
      summary.recordCrowd = crowd.record;
      if (crowd.record) {
        // Credited to the final's host, else the champion's ground (GDD v1.30).
        const ground = summary.playoffs.at(-1)?.homeId ?? summary.championId;
        found.push(
          landmarks.recordCrowd(
            state.turn,
            newQuarter,
            flagship.countryId,
            summary.season,
            summary.crowd ?? 0,
            ground,
            current.venue.level,
          ),
        );
      }
      if (tallies !== null) flagship = closeCareers(flagship, tallies);
      const ended = playersSeasonEnd(
        flagship,
        summary,
        current.tier,
        world,
        rng,
        state.turn,
        newQuarter,
        shape,
        (league, player) => chasesRecord(state, world, league, player),
      );
      nextCountries = fansLeave(nextCountries, flagship, ended.flagship.players, world);
      flagship = ended.flagship;
      summary.newStarIds = ended.newStarIds;
      found.push(...ended.landmarks);
      found.push(
        landmarks.seasonChampion(
          state.turn,
          newQuarter,
          flagship.countryId,
          flagship.season,
          playoffs.champion,
        ),
      );
      flagship = driftRatings(
        { ...flagship, seasons: [...flagship.seasons, summary], season: flagship.season + 1 },
        world,
        rng,
        current,
        shape.ratingParity,
        capInForce(state, world),
      );
    }
    // The season is over; the offseason opens next quarter and the next season starts when it
    // closes. Retired players are replaced now, so every club has its leading player until then;
    // the season's tallies are closed into careers.
    flagship = {
      ...staffClubs(flagship, world, rng, youthLevels(nextCountries, state, world)),
      tallies: [],
    };
  }
  return {
    flagship: { ...flagship, rng: saveRng(rng) },
    countries: nextCountries,
    landmarks: found,
  };
}

/**
 * After the turn's league evaluation: a non-anchor flagship whose league folded sends the seat
 * home to the anchor at once and for free (GDD v1.13). The anchor's old clubs come back and a new
 * season starts. If the anchor has no league either (it folded after the win), the seat waits
 * there until a league forms again.
 */
export function returnSeatIfFolded(state: GameState, world: World): GameState {
  const flagship = state.flagship;
  const seatLeague = state.countries[indexOf(world, flagship.countryId)]?.league ?? null;
  if (seatLeague !== null || flagship.countryId === state.anchorCountryId) {
    return dormantClubs(state, world);
  }
  const rng = restoreRng(flagship.rng);
  const moved = moveSeat(flagship, state.countries, world, state.anchorCountryId, 0);
  let next = moved.flagship;
  const anchorLeague = state.countries[indexOf(world, state.anchorCountryId)]?.league ?? null;
  if (anchorLeague !== null)
    next = fitClubs(
      next,
      world,
      rng,
      anchorLeague.tier,
      shapeFactors(world, state),
      youthLevels(state.countries, state, world),
    );
  // Between seasons the next one starts when the offseason closes.
  next = betweenSeasons({ flagship: next })
    ? { ...next, rng: saveRng(rng), ...NO_TABLE }
    : startSeason({ ...next, rng: saveRng(rng) }, world, state.quarter, state.genome.scoring);
  return {
    ...state,
    flagship: next,
    landmarks: [
      ...state.landmarks,
      landmarks.seatMoved(
        state.turn,
        state.quarter,
        flagship.countryId,
        state.anchorCountryId,
        "returned",
      ),
    ],
  };
}

/**
 * Whether a seat abroad has lost its claim (GDD v1.40): its league stepped down below the tiers
 * that can take the seat. The seat goes home when the offseason closes; the anchor is exempt and
 * holds the seat at any tier.
 */
export function seatLost(
  state: Pick<GameState, "anchorCountryId" | "countries" | "flagship">,
  world: World,
): boolean {
  const { countryId } = state.flagship;
  if (countryId === state.anchorCountryId) return false;
  const league = state.countries[indexOf(world, countryId)]?.league ?? null;
  return league !== null && !seatEligible(league, world);
}

/**
 * Whether the birthplace is outlived with the seat in it (GDD v1.40): after the win, the seat is
 * at the anchor and the anchor has no league.
 */
export function seatOrphaned(state: GameState, world: World): boolean {
  return (
    state.win.won !== null &&
    state.flagship.countryId === state.anchorCountryId &&
    (state.countries[indexOf(world, state.anchorCountryId)]?.league ?? null) === null
  );
}

/**
 * The leagues an orphaned seat may go to (GDD v1.40): Minor Pro and Professional leagues, most of the
 * player's hardcore fans first (ties: content order), at most `flagship.seatOrphan.choices`.
 */
export function orphanCandidates(state: GameState, world: World): string[] {
  return state.countries
    .filter((c) => c.countryId !== state.anchorCountryId && seatEligible(c.league, world))
    .map((c, order) => ({ id: c.countryId, hardcore: c.fans[PLAYER_INDEX]?.hardcore ?? 0, order }))
    .sort((a, b) => b.hardcore - a.hardcore || a.order - b.order)
    .slice(0, world.config.flagship.seatOrphan.choices)
    .map((c) => c.id);
}

/** The orphaned-seat card's choices, in candidate order (content `seat-orphaned`). */
export const ORPHAN_CHOICES = ["first", "second", "third"] as const;

/**
 * The orphaned seat's card answered (GDD v1.40): read from the journal after every action and when
 * End Turn starts, so the move is immediate. The seat goes, free and with no purist cost, to the
 * chosen league, or the next candidate still eligible; a league re-formed at the anchor first keeps
 * it home. With no candidate left the offer lapses and a new card comes once one qualifies.
 */
export function settleOrphanedSeat(state: GameState, world: World): GameState {
  const orphan = state.flagship.orphan;
  if (orphan === null) return state;
  const isCard = (e: { templateId: string; quarter: number }) =>
    world.events.cards.find((c) => c.id === e.templateId)?.trigger === "seatOrphaned" &&
    e.quarter === orphan.quarter;
  if (state.events.pending.some(isCard)) return state;
  const cleared = { ...state, flagship: { ...state.flagship, orphan: null } };
  if (!seatOrphaned(state, world)) return cleared;
  const answered = state.events.history.find(isCard);
  const rank = Math.max(
    0,
    ORPHAN_CHOICES.indexOf(answered?.resolution?.choiceId as (typeof ORPHAN_CHOICES)[number]),
  );
  const ordered = [orphan.candidates[rank], ...orphan.candidates].filter(
    (id): id is string => id !== undefined,
  );
  const target = ordered.find((id) =>
    seatEligible(state.countries[indexOf(world, id)]?.league ?? null, world),
  );
  const league = target ? state.countries[indexOf(world, target)]?.league : null;
  if (!target || !league) return cleared;
  const rng = restoreRng(state.flagship.rng);
  const moved = moveSeat(cleared.flagship, state.countries, world, target, 0);
  let next = fitClubs(
    moved.flagship,
    world,
    rng,
    league.tier,
    shapeFactors(world, state),
    youthLevels(state.countries, state, world),
  );
  next = betweenSeasons({ flagship: next })
    ? { ...next, rng: saveRng(rng), ...NO_TABLE }
    : startSeason({ ...next, rng: saveRng(rng) }, world, state.quarter, state.genome.scoring);
  return {
    ...cleared,
    flagship: next,
    landmarks: [
      ...state.landmarks,
      landmarks.seatMoved(state.turn, state.quarter, state.anchorCountryId, target, "orphaned"),
    ],
  };
}

/**
 * The league the seat has left drops straight to its market's ceiling (GDD v1.35), paying the
 * voluntary step-down's hardcore demotion for each tier it drops. Its health stands and its
 * hardcore trend starts clean, as after any restructure.
 */
function toCeiling(
  countries: CountryState[],
  world: World,
  countryId: string,
  turn: number,
  quarter: number,
): { countries: CountryState[]; landmark: Landmark | null } {
  const index = indexOf(world, countryId);
  const country = countries[index];
  const league = country?.league;
  const maxTier = world.derived[index]?.maxTier ?? "professional";
  if (!country || !league || leagueTierIndex(league.tier) <= leagueTierIndex(maxTier))
    return { countries, landmark: null };
  const drops = leagueTierIndex(league.tier) - leagueTierIndex(maxTier);
  const share = 1 - (1 - world.config.leagues.stepDown.hardcoreDemotionShare) ** drops;
  const fans = country.fans.map((sport, sportIndex) =>
    sportIndex === PLAYER_INDEX ? demoteHardcore(sport, share) : sport,
  );
  const next = countries.slice();
  next[index] = {
    ...country,
    fans,
    league: {
      ...league,
      tier: maxTier,
      hardcoreAtLastEval: fans[PLAYER_INDEX]?.hardcore ?? 0,
    },
  };
  return {
    countries: next,
    landmark: landmarks.leagueSteppedDown(turn, quarter, countryId, league.tier, maxTier),
  };
}

/**
 * Closes the offseason at the start of End Turn (GDD v1.24): a requested seat move happens (with
 * its purist cost), the club count follows the seat league's tier, and a season of a full year
 * starts. Does nothing outside the offseason.
 */
export function closeOffseason(state: GameState, world: World): GameState {
  if (!state.flagship.offseason) return state;
  const rng = restoreRng(state.flagship.rng);
  let flagship = state.flagship;
  let countries = state.countries;
  const found: Landmark[] = [];
  // A seat league abroad below Minor Pro loses the seat (GDD v1.40): home, unless a move to
  // another eligible league was asked for.
  const lost = seatLost(state, world);
  const asked = flagship.pendingCountryId;
  const pending =
    asked !== null && seatEligible(countries[indexOf(world, asked)]?.league ?? null, world)
      ? asked
      : lost
        ? state.anchorCountryId
        : asked;
  if (pending !== null) {
    const target = countries[indexOf(world, pending)]?.league ?? null;
    if (seatEligible(target, world) || (lost && pending === state.anchorCountryId)) {
      const from = flagship.countryId;
      const moved = moveSeat(
        flagship,
        countries,
        world,
        pending,
        seatLeaveShare(state, world, from),
      );
      flagship = moved.flagship;
      countries = moved.countries;
      found.push(
        landmarks.seatMoved(
          state.turn,
          state.quarter,
          from,
          pending,
          pending === state.anchorCountryId && lost ? "lost" : "moved",
        ),
      );
      const left = toCeiling(countries, world, from, state.turn, state.quarter);
      countries = left.countries;
      if (left.landmark) found.push(left.landmark);
    } else {
      flagship = { ...flagship, pendingCountryId: null };
    }
  }
  const seatLeague = countries[indexOf(world, flagship.countryId)]?.league ?? null;
  if (seatLeague !== null)
    flagship = fitClubs(
      flagship,
      world,
      rng,
      seatLeague.tier,
      shapeFactors(world, state),
      youthLevels(countries, state, world),
    );
  // Unsigned deal offers lapse (GDD v1.28).
  flagship = lapseOffers(startSeason(flagship, world, state.quarter, state.genome.scoring, true));
  // A season lost to a stoppage (GDD v1.39): the seat's purists turn casual as it would have begun.
  if (seasonStopped({ ...state, flagship })) {
    const index = indexOf(world, flagship.countryId);
    const country = countries[index];
    const share = world.config.flagship.agreement.stoppage.hardcoreDemotionShare;
    if (country) {
      countries = countries.slice();
      countries[index] = {
        ...country,
        fans: country.fans.map((fans, sport) =>
          sport === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
        ),
      };
    }
    found.push(
      landmarks.seasonLost(state.turn, state.quarter, flagship.countryId, flagship.season),
    );
  }
  // The season opens abroad to answer a reversal (GDD v1.49): some of the seat's purists drift.
  if (openingMonthAway(state, world, flagship.season)) {
    const share = world.config.reversals.answers.openingMonth.hardcoreLoss;
    countries = countries.map((country) =>
      country.countryId === flagship.countryId
        ? {
            ...country,
            fans: country.fans.map((fans, sport) =>
              sport === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
            ),
          }
        : country,
    );
  }
  // Venue levels due by the new season open (GDD v1.30); next season's ticket prices take
  // effect at the seat, a new seat from standard (GDD v1.40); youth programs lose unpaid or
  // over-cap levels and open the levels due (GDD v1.42).
  return settleYouth(
    openVenues(
      applyTickets(
        {
          ...state,
          flagship: { ...flagship, rng: saveRng(rng) },
          countries,
          landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
        },
        world,
      ),
      world,
    ),
    world,
  );
}

/**
 * A league that re-forms at the seat (the anchor after a post-win collapse) picks its season back
 * up: if the table is empty, the clubs come back and a fresh season starts.
 */
function dormantClubs(state: GameState, world: World): GameState {
  const flagship = state.flagship;
  const seatLeague = state.countries[indexOf(world, flagship.countryId)]?.league ?? null;
  if (seatLeague === null || flagship.table.length > 0 || betweenSeasons(state)) return state;
  const rng = restoreRng(flagship.rng);
  const fitted = fitClubs(
    flagship,
    world,
    rng,
    seatLeague.tier,
    shapeFactors(world, state),
    youthLevels(state.countries, state, world),
  );
  return {
    ...state,
    flagship: startSeason(
      { ...fitted, rng: saveRng(rng) },
      world,
      state.quarter,
      state.genome.scoring,
    ),
  };
}

/** Why the seat cannot be moved to a country now, or null if it can (GDD v1.13). */
export type SeatBlocker = "window" | "same" | "league" | "tier";
export function seatBlocker(
  state: GameState,
  world: World,
  countryId: string,
  windowOpen: boolean,
): SeatBlocker | null {
  if (!windowOpen) return "window";
  if (countryId === state.flagship.countryId) return "same";
  const league = state.countries[indexOf(world, countryId)]?.league ?? null;
  if (league === null) return "league";
  if (!seatEligible(league, world)) return "tier";
  return null;
}

/** Every way the flagship state is invalid (see src/sim/invariants.ts). */
export function flagshipProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const flagship = state.flagship;
  const known = (id: string) => world.countries.some((country) => country.id === id);
  if (!known(flagship.countryId)) problems.push(`flagship seat "${flagship.countryId}" is unknown`);
  if (flagship.pendingCountryId !== null) {
    if (!known(flagship.pendingCountryId)) problems.push("flagship seat move target is unknown");
    if (flagship.pendingCountryId === flagship.countryId) {
      problems.push("flagship seat move targets the seat it already holds");
    }
  }
  if (known(flagship.countryId)) {
    const broadcast = broadcastEffects(state, world);
    if (!(broadcast.boost >= 0)) problems.push("flagship broadcast weakens media reach");
    if (broadcast.countryId === null && broadcast.boost !== 0) {
      problems.push("flagship broadcasts with no league holding the seat");
    }
  }
  const ids = new Set<number>();
  for (const club of flagship.clubs) {
    if (ids.has(club.id) || club.id >= flagship.nextClubId) {
      problems.push(`flagship club ${club.id} has a bad id`);
    }
    ids.add(club.id);
    if (!known(club.countryId)) problems.push(`flagship club ${club.id} is in an unknown country`);
    if (club.active && club.countryId !== flagship.countryId) {
      problems.push(`flagship club ${club.id} is active away from the seat`);
    }
    if (!Number.isFinite(club.rating)) problems.push(`flagship club ${club.id} has a bad rating`);
  }
  const active = new Set(activeClubs(flagship).map((club) => club.id));
  const playerIds = new Set<number>();
  const clubsStaffed = new Set<number>();
  const { skill } = world.config.flagship.players;
  for (const player of flagship.players) {
    if (playerIds.has(player.id) || player.id >= flagship.nextPlayerId) {
      problems.push(`flagship player ${player.id} has a bad id`);
    }
    playerIds.add(player.id);
    if (!ids.has(player.clubId)) problems.push(`flagship player ${player.id} has no club`);
    const past = (season: number | null) => season === null || season < flagship.season;
    if (!past(player.starSince) || !past(player.retiredSeason)) {
      problems.push(`flagship player ${player.id} has a season in the future`);
    }
    if (player.backing !== null && player.retiredSeason !== null && !player.backing.honors) {
      problems.push(`retired flagship player ${player.id} is still backed`);
    }
    if (player.retiredSeason !== null) {
      if (player.finalSeason) problems.push(`retired flagship player ${player.id} plays on`);
      continue;
    }
    if (clubsStaffed.has(player.clubId)) {
      problems.push(`flagship club ${player.clubId} has two leading players`);
    }
    clubsStaffed.add(player.clubId);
    if (!world.places[player.countryId]?.some((place) => place.name === player.birthplace)) {
      problems.push(`flagship player ${player.id} was born in an unknown place`);
    }
    const skills = [player.skill, player.peakSkill];
    if (skills.some((value) => !(value >= skill.min && value <= skill.max))) {
      problems.push(`flagship player ${player.id} has a bad skill`);
    }
  }
  for (const clubId of active) {
    if (!clubsStaffed.has(clubId)) problems.push(`flagship club ${clubId} has no leading player`);
  }
  const countsAddUp = (t: SeasonTally) =>
    t.finalScores <= t.playoffScores && t.playoffScores <= t.scores;
  for (const player of flagship.players) {
    let lastLine = 0;
    for (const line of player.career) {
      if (line.season <= lastLine || line.season >= flagship.season || !countsAddUp(line)) {
        problems.push(`flagship player ${player.id} has a bad career line`);
      }
      lastLine = line.season;
    }
  }
  for (const tally of flagship.tallies ?? []) {
    const player = flagship.players.find((p) => p.id === tally.playerId);
    if (
      !player ||
      player.retiredSeason !== null ||
      !active.has(player.clubId) ||
      !countsAddUp(tally)
    ) {
      problems.push(`flagship tally for player ${tally.playerId} is bad`);
    }
  }
  const tableIds = flagship.table.map((row) => row.clubId);
  if (
    flagship.table.length > 0 &&
    (tableIds.length !== active.size || tableIds.some((id) => !active.has(id)))
  ) {
    problems.push("flagship table does not match the active clubs");
  }
  if (flagship.quartersPlayed > flagship.seasonQuarters) {
    problems.push("flagship season ran past its last quarter");
  }
  if (flagship.round > totalRounds(flagship.table.length)) {
    problems.push("flagship played more rounds than the season has");
  }
  const { points } = world.config.flagship;
  const rowProblems = (row: TableRow) =>
    row.won + row.drawn + row.lost !== row.played ||
    row.won * points.win + row.drawn * points.draw !== row.points;
  if (flagship.table.some(rowProblems)) problems.push("flagship table rows do not add up");
  for (const match of flagship.lastRound) {
    if (!ids.has(match.homeId) || !ids.has(match.awayId)) {
      problems.push("flagship result names an unknown club");
    }
  }
  let lastSeason = 0;
  for (const summary of flagship.seasons) {
    if (summary.season <= lastSeason || summary.season >= flagship.season) {
      problems.push(`flagship season ${summary.season} is out of order`);
    }
    lastSeason = summary.season;
    if (!ids.has(summary.championId) || !ids.has(summary.runnerUpId)) {
      problems.push(`flagship season ${summary.season} names an unknown club`);
    }
    if (summary.quarter > state.quarter) {
      problems.push(`flagship season ${summary.season} ended in the future`);
    }
  }
  return problems;
}

// ---- Snapshot -------------------------------------------------------------------------------

export interface ClubSnapshot {
  id: number;
  countryId: string;
  place: string;
  nickname: string;
  /** The club's ground (GDD v1.22). */
  ground: string;
  active: boolean;
  /** Championships won in every season played. */
  titles: number;
}

/**
 * A star or backed player as the Stars panel shows them (GDD v1.16): recorded facts and the
 * player's backing only. Skill, peak skill and star strength never leave the simulation.
 */
export interface StarSnapshot {
  id: number;
  name: string;
  clubId: number;
  /** Birthplace: a market and one of its real places. */
  countryId: string;
  birthplace: string;
  age: number;
  /** The season they became a star, or null for a backed successor who is not a star yet. */
  starSince: number | null;
  finalSeason: boolean;
  /**
   * This season's tally so far, or in the offseason the season just finished (GDD v1.32); null
   * when the season is not tallied.
   */
  season: SeasonTally | null;
  /** Every finished season added up. */
  career: SeasonTally & { seasons: number };
  /** The player's backing: since when, influence 0–1, its weight (GDD v1.44), who they mentor. */
  backing: {
    season: number;
    influence: number;
    weight: number;
    mentee: number | null;
    /** What it cost, and the casual fans and money it has brought so far (GDD v1.59). */
    paid: number;
    fans: { seat: number; home: number };
    income: number;
  } | null;
  /**
   * What backing them should bring in a year (GDD v1.59), as they played last: next season for a
   * backed star, at full influence for one who is not. Null away from the seat.
   */
  outlook: { seat: number; home: number; income: number } | null;
  /** The last season their contract covers, and whether they have said they will go then. */
  contract: { until: number; leaving: boolean } | null;
  /** Their last seasons, oldest first: scores, and whether their club won the title. */
  seasons: { season: number; scores: number; title: boolean }[];
  /** Why backing or dropping them is not possible now, or null when it is. */
  backBlocker: BackBlocker | null;
  dropBlocker: DropBlocker | null;
  /** League cash a quarter the star's wage costs (GDD v1.30); 0 away from the seat. */
  wage: number;
  /** Player of the Season awards won (GDD v1.33). */
  awards: number;
}

/** Backing slots, the price and what a drop at full influence costs (GDD v1.16). */
export interface BackingSnapshot {
  /** Slots at the current PP tier; used can exceed them after a demotion. */
  slots: number;
  used: number;
  price: number;
  /** Share of the flagship country's hardcore fans who turn casual on a drop at full influence. */
  dropHardcoreShare: number;
  /** The pressure card's drain on casual conversion there when it arrives, if content has one. */
  dropPressure: { factor: number; quarters: number } | null;
}

/** What the UI shows of the flagship. Club ratings stay hidden. */
export interface FlagshipSnapshot {
  countryId: string;
  pendingCountryId: string | null;
  format: SeasonFormat;
  season: number;
  round: number;
  totalRounds: number;
  /** Whether the seat's country has a league to play in right now. */
  playing: boolean;
  /** Whether the season under way is lost to a stoppage (GDD v1.39): no matches are played. */
  stoppage: boolean;
  /** Every season lost to a stoppage, oldest first, with the year it would have ended. */
  lostSeasons: { season: number; year: number }[];
  /** Ranked best first. */
  table: TableRow[];
  lastRound: MatchResult[];
  /** Every club the campaign has known, by id. */
  clubs: ClubSnapshot[];
  /** Quarters left in the season, this one included. */
  quartersLeft: number;
  /** American format: how many clubs make the playoffs. 0 in the European format. */
  playoffClubs: number;
  /** Finished seasons, newest first, without their full tables, with the year each ended. */
  /** Recent seasons, newest first, with the crowd a game as the screen shows it (GDD v1.34). */
  recentSeasons: (Omit<SeasonSummary, "standings" | "startRatings"> & {
    year: number;
    matchCrowd: number | null;
  })[];
  /**
   * The last season's front page (GDD v1.33): the rare story it leads with (or null), the top two's
   * points, and the traditions born and Hall of Fame inductees its end brought. Null before one.
   */
  frontPage: {
    season: number;
    points: [number, number] | null;
    story: SeasonStory | null;
    traditionIds: number[];
    inducteeIds: number[];
  } | null;
  /** Every finished season's champion, oldest first, for a title history (GDD v1.55). */
  titleHistory: { season: number; championId: number }[];
  /** Countries whose league could take the seat in the offseason (GDD v1.13). */
  seatTargets: string[];
  /** Share of the seat country's hardcore fans who turn casual if the seat moves away. */
  leaveCost: number;
  /** The living traditions held in the seat's country, which a move would leave (GDD v1.22). */
  leaveTraditions: number[];
  /** Every leading player the campaign has known, by id: names only (skill stays hidden). */
  players: { id: number; name: string; clubId: number }[];
  /** The rules star cards quote: honors' fading seasons and the mentor's influence share. */
  starRules: {
    afterglowSeasons: number;
    mentorShare: number;
    /** Seasons a contract runs, the share of their fans a star takes along, and the stories' numbers. */
    contractSeasons: number;
    leaveShare: number;
    stories: World["config"]["flagship"]["starStories"];
  };
  /** Stars at the seat and every backed player still playing, stars first, newest star first. */
  stars: StarSnapshot[];
  backing: BackingSnapshot;
  /**
   * The broadcast (GDD v1.23): the last season's interest, the seat league's health, and the
   * boost to media reach out of the seat (0 is none), of which the fading pulse.
   */
  broadcast: {
    interest: SeasonInterest;
    health: HealthLevel | null;
    boost: number;
    pulse: number;
    ripple: boolean;
    /** Countries the seat's media reaches; none from a small media market. */
    reaches: number;
  };
  /** Each active club's leading player and their scores this season (null when untallied). */
  leaders: { clubId: number; playerId: number; scores: number | null }[];
  /** Sponsor and TV deals (GDD v1.28). */
  deals: DealsSnapshot;
  /** The seat's next venue level and why it cannot be built now (GDD v1.30). */
  venue: { terms: VenueTerms | null; blocker: VenueBlocker | null };
  /**
   * Ticket pricing (GDD v1.40): the stance in force, the one asked for next season, and each
   * stance's factors with the hardcore fans a change to it would turn casual now.
   */
  tickets: {
    stance: TicketStance;
    pending: TicketStance | null;
    options: { stance: TicketStance; gate: number; conversion: number; demoted: number }[];
    blocker: "window" | "league" | null;
  };
}

/**
 * Every season lost to a stoppage (GDD v1.39), from the landmarks, with the year it would have
 * ended: a full year after it would have begun.
 */
export function lostSeasons(
  state: Pick<GameState, "landmarks">,
  world: World,
): { season: number; year: number }[] {
  return state.landmarks.flatMap((l) =>
    l.kind === "seasonLost"
      ? [{ season: l.season, year: yearOfQuarter(l.quarter + QUARTERS_PER_YEAR - 1, world.config) }]
      : [],
  );
}

/** How many finished seasons the snapshot carries. */
const RECENT_SEASONS = 10;

export function flagshipSnapshot(state: GameState, world: World): FlagshipSnapshot {
  const flagship = state.flagship;
  const titles = new Map<number, number>();
  for (const summary of flagship.seasons) {
    titles.set(summary.championId, (titles.get(summary.championId) ?? 0) + 1);
  }
  return {
    countryId: flagship.countryId,
    pendingCountryId: flagship.pendingCountryId,
    format: state.seasonFormat,
    season: flagship.season,
    round: flagship.round,
    totalRounds: totalRounds(flagship.table.length),
    playing: (state.countries[indexOf(world, flagship.countryId)]?.league ?? null) !== null,
    stoppage: seasonStopped(state),
    lostSeasons: lostSeasons(state, world),
    table: rankTable(flagship.table),
    lastRound: flagship.lastRound,
    clubs: flagship.clubs.map((club) => ({
      id: club.id,
      countryId: club.countryId,
      place: club.place,
      nickname: club.nickname,
      ground: clubGround(club, state.identity, world),
      active: club.active,
      titles: titles.get(club.id) ?? 0,
    })),
    quartersLeft: flagship.seasonQuarters - flagship.quartersPlayed,
    playoffClubs: state.seasonFormat === "american" ? bracketSize(flagship.table.length, world) : 0,
    frontPage: (() => {
      const index = flagship.seasons.length - 1;
      const last = flagship.seasons[index];
      if (!last) return null;
      const [first, second] = last.standings;
      return {
        season: last.season,
        points: first && second ? [first.points, second.points] : null,
        story: leadStory(state, world, index),
        traditionIds: state.culture.traditions
          .filter((t) => t.bornQuarter >= last.quarter)
          .map((t) => t.id),
        inducteeIds: state.hallOfFame.inductees
          .filter((i) => i.season === last.season)
          .map((i) => i.id),
      };
    })(),
    titleHistory: flagship.seasons.map(({ season, championId }) => ({ season, championId })),
    recentSeasons: flagship.seasons
      .slice(-RECENT_SEASONS)
      .reverse()
      .map(({ standings, startRatings: _ratings, ...summary }) => ({
        ...summary,
        year: yearOfQuarter(summary.quarter - 1, world.config),
        matchCrowd: seasonMatchCrowd(state, world, { ...summary, standings }),
      })),
    seatTargets: state.countries
      .filter(
        (country) =>
          country.countryId !== flagship.countryId && seatEligible(country.league, world),
      )
      .map((country) => country.countryId),
    leaveCost: seatLeaveShare(state, world, flagship.countryId),
    leaveTraditions: state.culture.traditions
      .filter((t) => t.lost === null && weighs(t.type) && t.followers.includes(flagship.countryId))
      .map((t) => t.id),
    players: flagship.players.map(({ id, name, clubId }) => ({ id, name, clubId })),
    starRules: {
      contractSeasons: world.config.flagship.contracts.seasons,
      leaveShare: world.config.flagship.stars.leaveShare,
      stories: world.config.flagship.starStories,
      afterglowSeasons: world.config.flagship.stars.afterglowSeasons,
      mentorShare: world.config.flagship.stars.mentorShare,
    },
    stars: starSnapshots(state, world),
    backing: backingSnapshot(state, world),
    deals: dealsSnapshot(state, world),
    venue: { terms: venueTerms(state, world), blocker: venueBlocker(state, world) },
    tickets: (() => {
      const stance = ticketStance(state);
      const hardcore =
        state.countries[indexOf(world, flagship.countryId)]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
      return {
        stance,
        pending:
          flagship.tickets.countryId === flagship.countryId ? flagship.tickets.pending : null,
        options: TICKET_STANCES.map((option) => ({
          stance: option,
          ...world.config.flagship.tickets.stances[option],
          demoted: Math.floor(hardcore * raiseShare(state, world, stance, option)),
        })),
        blocker: ticketsBlocker(state, world, "standard"),
      };
    })(),
    broadcast: (() => {
      const broadcast = broadcastEffects(state, world);
      return {
        interest: broadcast.interest,
        health: state.countries[indexOf(world, flagship.countryId)]?.league?.health ?? null,
        boost: broadcast.boost,
        pulse: broadcast.pulse,
        ripple: broadcast.ripple.size > 0,
        reaches: mediaReachFrom(world, indexOf(world, flagship.countryId)).size,
      };
    })(),
    leaders: activeClubs(flagship).flatMap((club) => {
      const player = leadingPlayer(flagship, club.id);
      if (!player) return [];
      return [
        {
          clubId: club.id,
          playerId: player.id,
          scores: shownTally(flagship, player)?.scores ?? null,
        },
      ];
    }),
  };
}

/**
 * The tally the flagship screen shows for a player (GDD v1.32): this season's so far, or between
 * seasons the one just finished, read from their career line. Null when the season
 * under way is not tallied.
 */
function shownTally(flagship: FlagshipState, player: Player): SeasonTally | null {
  if (betweenSeasons({ flagship })) {
    // The season just finished: nothing after one lost to a stoppage (GDD v1.39).
    const line = player.career.find((entry) => entry.season === flagship.season - 1);
    return line
      ? {
          matches: line.matches,
          scores: line.scores,
          playoffScores: line.playoffScores,
          finalScores: line.finalScores,
        }
      : { ...EMPTY_TALLY };
  }
  if (flagship.tallies === null) return null;
  const tally = flagship.tallies.find((entry) => entry.playerId === player.id);
  return tally
    ? {
        matches: tally.matches,
        scores: tally.scores,
        playoffScores: tally.playoffScores,
        finalScores: tally.finalScores,
      }
    : { ...EMPTY_TALLY };
}

/** How many of a star's seasons the screens draw. */
const SEASONS_SHOWN = 6;

export function starSeasons(flagship: FlagshipState, player: Player) {
  const champion = new Map(flagship.seasons.map((s) => [s.season, s.championId]));
  return player.career.slice(-SEASONS_SHOWN).map((line) => ({
    season: line.season,
    scores: line.scores,
    title: champion.get(line.season) === line.clubId,
  }));
}

/** What backing a star should bring in a year (GDD v1.59), from what stars do there now. */
function starOutlook(state: GameState, world: World, player: Player) {
  const { starWorth } = state.flagship;
  const { backing } = player;
  const pull =
    (backing ? backing.influence * backing.weight : 1) * starForm(player, state.flagship, world);
  const won = (countryId: string, had: number) => {
    const market = starWorth.markets.find((entry) => entry.countryId === countryId);
    if (!market) return 0;
    let fans = had;
    for (let q = 0; q < QUARTERS_PER_YEAR; q += 1)
      fans = fans * (1 - market.fade) + market.fans * pull;
    return fans - had;
  };
  const seatId = state.flagship.countryId;
  return {
    seat: won(seatId, backing?.fans.seat ?? 0),
    home: player.countryId === seatId ? 0 : won(player.countryId, backing?.fans.home ?? 0),
    income: starWorth.income * pull * QUARTERS_PER_YEAR,
  };
}

function starSnapshots(state: GameState, world: World): StarSnapshot[] {
  const flagship = state.flagship;
  const atSeat = new Set(seatStars(flagship));
  const shown = new Set([...atSeat, ...backedStars(flagship)]);
  const seat = indexOf(world, flagship.countryId);
  const tier = state.countries[seat]?.league?.tier;
  const running = tier === undefined ? 0 : runningCostPerQuarter(world, seat, tier, state);
  const fresh =
    tier === undefined
      ? 0
      : newStarWage(running, leagueIncomePerQuarter(state, world, seat), world);
  return [...shown]
    .sort(
      (a, b) =>
        (a.starSince ?? Number.POSITIVE_INFINITY) - (b.starSince ?? Number.POSITIVE_INFINITY) ||
        a.id - b.id,
    )
    .map((player): StarSnapshot => {
      const career = player.career.reduce(
        (sum, line) => ({
          seasons: sum.seasons + 1,
          matches: sum.matches + line.matches,
          scores: sum.scores + line.scores,
          playoffScores: sum.playoffScores + line.playoffScores,
          finalScores: sum.finalScores + line.finalScores,
        }),
        { seasons: 0, ...EMPTY_TALLY },
      );
      return {
        id: player.id,
        name: player.name,
        clubId: player.clubId,
        countryId: player.countryId,
        birthplace: player.birthplace,
        age: flagship.season - player.birthSeason,
        starSince: player.starSince,
        finalSeason: player.finalSeason,
        season: shownTally(flagship, player),
        career,
        backing: player.backing && {
          season: player.backing.season,
          influence: player.backing.influence,
          weight: player.backing.weight,
          mentee: player.backing.mentee,
          paid: player.backing.paid,
          fans: player.backing.fans,
          income: player.backing.income,
        },
        outlook: atSeat.has(player) ? starOutlook(state, world, player) : null,
        contract: player.contract && {
          until: player.contract.until,
          leaving: leavingStars(state).has(player.id),
        },
        seasons: starSeasons(flagship, player),
        backBlocker: backStarBlocker(state, world, player.id),
        dropBlocker: dropStarBlocker(state, world, player.id),
        wage: atSeat.has(player) ? starWage(player, fresh, world, capInForce(state, world)) : 0,
        awards: flagship.seasons.filter((s) => s.playerOfSeason === player.id).length,
      };
    });
}

function backingSnapshot(state: GameState, world: World): BackingSnapshot {
  const card = world.events.cards.find((candidate) => candidate.star === "dropped");
  const drain = card?.arrivalEffects.find((effect) => effect.type === "conversion");
  return {
    slots: backingSlots(state, world),
    used: backedStars(state.flagship).length,
    price: backingPrice(state, world),
    dropHardcoreShare: world.config.flagship.stars.dropDemotionShare,
    dropPressure:
      drain && drain.type === "conversion"
        ? { factor: drain.factor, quarters: drain.quarters }
        : null,
  };
}

/**
 * A season's crowd against the seat league's record (GDD v1.30): the record is the best crowd
 * yet, which the first season sets; a crowd beating it by recordMargin is a record crowd, a fame
 * fact for a ground.
 */
function recordCrowd(
  countries: CountryState[],
  world: World,
  countryId: string,
  crowd: number,
): { countries: CountryState[]; record: boolean } {
  const index = indexOf(world, countryId);
  const country = countries[index];
  const league = country?.league;
  if (!country || !league) return { countries, record: false };
  const best = league.venue.record;
  const record = best !== null && crowd >= best * (1 + world.config.leagues.venue.recordMargin);
  if (best !== null && crowd <= best) return { countries, record };
  const next = [...countries];
  next[index] = { ...country, league: { ...league, venue: { ...league.venue, record: crowd } } };
  return { countries: next, record };
}

/** Hardcore fans seated at the seat's venue now (GDD v1.30): the season's crowd. */
function seasonCrowd(countries: CountryState[], world: World, countryId: string): number {
  const index = indexOf(world, countryId);
  const country = countries[index];
  if (!country?.league) return 0;
  const hardcore = country.fans[PLAYER_INDEX]?.hardcore ?? 0;
  return seatedCrowd(world, index, country.league.venue.level, hardcore);
}
