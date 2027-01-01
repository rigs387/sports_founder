import {
  type Config,
  type NodeEffect,
  RULE_AXES,
  STORY_TRADITIONS,
  TRADITION_TYPES,
  type TraditionMode,
  type TraditionType,
} from "../content";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { localRank } from "./fandom";
import { type Holdings, heldEffects, holdingsCache } from "./growth";
import { chooseBuilders, chooseClass, classLandmark, shrineWeights } from "./hall-of-fame";
import { tidyName } from "./identity";
import { demoteHardcore } from "./leagues";
import { landmarks } from "./records";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { seasonStories } from "./season-stories";
import { birthFactor, shapeFactors } from "./shape";
import {
  type AxisId,
  type BallotEntry,
  type BuilderInductee,
  type Club,
  type CultureState,
  type GameState,
  type Genome,
  type Inductee,
  type Landmark,
  PLAYER_INDEX,
  type Player,
  type SeasonSummary,
  type SportIdentity,
  type Tradition,
  type TraditionBrought,
  type TraditionLossReason,
  type World,
} from "./types";

// Culture, first build (GDD v1.22). Culture is never bought: traditions are born only from
// recorded facts, held by the player's fans in follower countries, renewed by new facts and faded
// without them. Six types from the first build (derby, club rite, star legacy, national name,
// famous venue and the trophy) and chants (GDD v1.31), the only type that spreads with its fans.
// They make the player's hardcore fans stickier (generational turnover, rival poaching and
// reclaim) and make them resist betrayal: amendments that move away from the rules a tradition was
// born under, moving the commissioner's seat away from them, and renaming the trophy. Founding
// character biases births (birthplace) and betrayals (ethos). Every number is config (`culture`).
//
// Culture reads facts after they are recorded (landmarks and season summaries) once per turn, and
// rolls reach on its own random stream, so the world's random sequence never depends on it.
//
// Third playtest follow-ups (GDD v1.35): national names are born where the sport becomes a
// country's #1 and fade when it is not; curses (the one negative tradition), eras, the
// Invincibles, signature moves and matchday food are born from flagship seasons.
//
// Traditions with a story (GDD v1.60): the derby, the curse, the famous ground and the chant, one of each
// at a time, live in the places the seat league's tier has open; they are what src/sim/tradition-stories.ts
// asks about, and src/sim/tradition-effects.ts is what each does. One lost takes some hardcore fans with it and
// comes back, the same one, only when its facts happen again. Legacies, eras, unbeaten seasons, signature
// moves, club rites and lifted curses are facts: recorded, never renewed, worn or lost.

/** Distinguishes culture's random stream from the world's, the flagship's and identity's. */
const CULTURE_STREAM = 0x2545_f491;

/** Culture at a campaign's start, or when an older save first gains it. */
export function newCulture(
  seed: number,
  startSeason: number,
  landmarkCursor: number,
  quarter: number,
  world: World,
): CultureState {
  return {
    startSeason,
    landmarkCursor,
    // The year under way is the first whose end culture will run.
    year: yearOfQuarter(quarter, world.config) - 1,
    rng: createRngState((seed ^ CULTURE_STREAM) >>> 0),
    traditions: [],
    nextId: 1,
    stokes: [],
    naming: null,
  };
}

/** A small stable hash of a string (FNV-1a), for names that must not consume a random stream. */
function hash(text: string): number {
  let h = 0x811c_9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x0100_0193) >>> 0;
  }
  return h;
}

/**
 * A club's ground (GDD v1.22): the founding club's is named at setup; every other club's is its
 * town and a ground word, fixed by the club itself so it never consumes a random stream.
 */
export function clubGround(
  club: Club,
  identity: Pick<SportIdentity, "foundingClubId" | "groundName">,
  world: World,
): string {
  if (club.id === identity.foundingClubId) return identity.groundName;
  const words = world.names.groundWords;
  const word = words[hash(`${club.countryId}|${club.place}|${club.id}`) % words.length] ?? "";
  return `${club.place} ${word}`;
}

/** The rule traits of a genome, as a tradition remembers them. */
export function ruleTraits(genome: Genome): Partial<Record<AxisId, string>> {
  return Object.fromEntries(RULE_AXES.map((axis) => [axis, genome[axis]]));
}

export const living = (tradition: Tradition) => tradition.lost === null;

/** The four that live through a story (GDD v1.60). */
const STORIES: ReadonlySet<TraditionType> = new Set(STORY_TRADITIONS);
export const hasStory = (type: TraditionType) => STORIES.has(type);

/** Types a country holds to, resisting betrayal: a curse, the food and plain facts never do. */
const WEIGHS: ReadonlySet<TraditionType> = new Set([
  "derby",
  "venue",
  "chant",
  "nationalName",
  "trophy",
]);
export const weighs = (type: TraditionType) => WEIGHS.has(type);

/** Types that are only true (GDD v1.60): no card, no strength that matters, never lost. */
const FACTS: ReadonlySet<TraditionType> = new Set([
  "rite",
  "legacy",
  "era",
  "invincibles",
  "signatureMove",
  "redemption",
]);
export const isFact = (type: TraditionType) => FACTS.has(type);

/** What a tradition has brought when it begins: nothing yet. */
export const NOTHING_BROUGHT: TraditionBrought = {
  fans: 0,
  income: 0,
  now: { fans: 0, income: 0 },
  last: { fans: 0, income: 0 },
};

/** When its present life began: its birth, or its last return (GDD v1.60). */
export const aliveSince = (tradition: Tradition): number =>
  tradition.lapses.at(-1)?.to ?? tradition.bornQuarter;

/** The hardcore fans at home who go casual when a story tradition is lost, by the years it lived. */
export function lossShare(tradition: Tradition, quarter: number, world: World): number {
  const { base, perSeason, max } = world.config.culture.loss;
  const lived = Math.max(0, quarter - aliveSince(tradition)) / QUARTERS_PER_YEAR;
  return Math.min(max, base + perSeason * lived);
}

/** Losses that are nobody's grief: a curse lifted, a new name on the trophy, a league gone anyway. */
const GRIEVED: readonly TraditionLossReason[] = ["faded", "broken", "sold", "modernized"];

/** Turns the fans who mourn newly lost story traditions casual, and records how many. */
export function mourn(state: GameState, world: World, ids: readonly number[]): GameState {
  let next = state;
  for (const id of ids) {
    const lost = next.culture.traditions.find((t) => t.id === id);
    if (!lost?.lost || !hasStory(lost.type) || lost.type === "curse") continue;
    if (!GRIEVED.includes(lost.lost.reason)) continue;
    const share = lossShare(lost, lost.lost.quarter, world);
    let fans = 0;
    const countries = next.countries.map((country) => {
      if (country.countryId !== lost.countryId) return country;
      return {
        ...country,
        fans: country.fans.map((entry, f) => {
          if (f !== PLAYER_INDEX) return entry;
          const after = demoteHardcore(entry, share);
          fans = entry.hardcore - after.hardcore;
          return after;
        }),
      };
    });
    const traditions = next.culture.traditions.map((t) =>
      t.id === id && t.lost ? { ...t, lost: { ...t.lost, fans } } : t,
    );
    next = { ...next, countries, culture: { ...next.culture, traditions } };
  }
  return next;
}

// ---- Culture nodes (GDD v1.22: nurture, never create) -----------------------------------------

/** The Culture category's factors on one tradition type. */
export interface CultureFactors {
  /** Multiplies renewals and divides yearly decay. */
  strength: number;
  /**
   * The bonus above 1 sets the yearly chance to gain a follower along proximity or language
   * links; 1 means no reach that way.
   */
  reach: { proximity: number; language: number };
  /** Multiplies the strength an offending amendment or seat move takes. */
  protection: number;
  /** Multiplies a tradition's weight in its countries (stickiness and betrayal alike). */
  hold: number;
}

const NO_CULTURE: CultureFactors = {
  strength: 1,
  reach: { proximity: 1, language: 1 },
  protection: 1,
  hold: 1,
};

/**
 * The open levels' Culture factors on a tradition type, with Culture's efficiency (GDD v1.44).
 * Global: Culture effects take no conditions.
 */
const cultureCache = holdingsCache<Map<TraditionType, CultureFactors>>();

export function cultureFactors(
  world: World,
  holdings: Holdings,
  type: TraditionType,
): CultureFactors {
  if (Array.isArray(holdings) && holdings.length === 0) return NO_CULTURE;
  // Read for every tradition many times a turn: remembered per holdings and type.
  const byType = cultureCache(world, holdings, "", () => new Map());
  const known = byType.get(type);
  if (known) return known;
  const factors = computeCultureFactors(world, heldEffects(world, holdings), type);
  byType.set(type, factors);
  return factors;
}

function computeCultureFactors(
  world: World,
  effects: readonly NodeEffect[],
  type: TraditionType,
): CultureFactors {
  const totals = { strength: 0, proximity: 0, language: 0, protection: 0, hold: 0 };
  for (const effect of effects) {
    if (effect.traditionType !== undefined && effect.traditionType !== type) continue;
    if (effect.type === "traditionStrength") totals.strength += effect.amount;
    else if (effect.type === "traditionReach") {
      if (effect.channel !== "language") totals.proximity += effect.amount;
      if (effect.channel !== "proximity") totals.language += effect.amount;
    } else if (effect.type === "traditionProtection") totals.protection += effect.amount;
    else if (effect.type === "traditionHold") totals.hold += effect.amount;
  }
  const floor = world.growthTree.limits.minFactor;
  return {
    strength: Math.max(floor, 1 + totals.strength),
    reach: {
      proximity: Math.max(1, 1 + totals.proximity),
      language: Math.max(1, 1 + totals.language),
    },
    protection: Math.max(floor, 1 - totals.protection),
    hold: Math.max(floor, 1 + totals.hold),
  };
}

// ---- Founding character -----------------------------------------------------------------------

/** How easily the sport's birthplace lets a type be born (content; 1 when unknown). */
export function birthEase(
  world: World,
  identity: Pick<SportIdentity, "birthplace">,
  type: TraditionType,
) {
  return world.identity.culture.birthplaces[identity.birthplace]?.[type] ?? 1;
}

/** The ethos's multiplier on one betrayal (content; 1 when unknown). */
export function ethosFactor(
  world: World,
  identity: Pick<SportIdentity, "ethos">,
  betrayal: "rules" | "seat" | "rename",
): number {
  return world.identity.culture.ethos[identity.ethos]?.[betrayal] ?? 1;
}

// ---- Births, renewal, decay and loss ----------------------------------------------------------

const seasonYear = (summary: SeasonSummary, world: World) =>
  yearOfQuarter(Math.max(0, summary.quarter - 1), world.config);

type DerbyRules = Pick<Config["culture"]["derby"], "closeTop" | "closeWins" | "weights">;

/** What a finished season says about each pair of clubs (GDD v1.36), as weighted facts. */
export function rivalryFacts(
  summary: SeasonSummary,
  clubs: readonly Club[],
  rules: DerbyRules,
): { pair: [number, number]; weight: number }[] {
  const facts = new Map<string, { pair: [number, number]; weight: number }>();
  const add = (a: number, b: number, weight: number) => {
    if (a === b) return;
    const pair: [number, number] = [Math.min(a, b), Math.max(a, b)];
    const key = `${pair[0]}-${pair[1]}`;
    const known = facts.get(key);
    if (known) known.weight += weight;
    else facts.set(key, { pair, weight });
  };
  const table = summary.standings;
  const gap = (a: number, b: number) =>
    Math.abs(
      (table.find((r) => r.clubId === a)?.won ?? 0) - (table.find((r) => r.clubId === b)?.won ?? 0),
    );
  const close = (a: number, b: number) => gap(a, b) <= rules.closeWins;
  const { championId, runnerUpId } = summary;
  // The top two: a fact, and a decisive one (counted twice) when the title was close.
  add(
    championId,
    runnerUpId,
    rules.weights.topTwo + (close(championId, runnerUpId) ? rules.weights.decisive : 0),
  );
  // Side by side near the top.
  const top = table.slice(0, rules.closeTop);
  top.forEach((a, i) => {
    const b = top[i + 1];
    if (!b || samePair([a.clubId, b.clubId].sort(), [championId, runnerUpId].sort())) return;
    if (close(a.clubId, b.clubId)) add(a.clubId, b.clubId, rules.weights.sideBySide);
  });
  // The playoffs: a meeting is a fact, and one that sends the lower-rated club through counts twice.
  const rating = (clubId: number) => summary.startRatings.find((r) => r.clubId === clubId)?.rating;
  const met = new Set<string>();
  for (const match of summary.playoffs) {
    const key = `${Math.min(match.homeId, match.awayId)}-${Math.max(match.homeId, match.awayId)}`;
    if (met.has(key)) continue;
    met.add(key);
    let winner: number | null = match.decidedFor;
    if (winner === null && match.homeScore !== match.awayScore)
      winner = match.homeScore > match.awayScore ? match.homeId : match.awayId;
    const loser = winner === match.homeId ? match.awayId : match.homeId;
    const upset = winner !== null && (rating(winner) ?? 0) < (rating(loser) ?? 0);
    add(match.homeId, match.awayId, rules.weights.playoff + (upset ? rules.weights.upset : 0));
  }
  // One town, both in the top half.
  const half = table.slice(0, Math.ceil(table.length / 2));
  half.forEach((a, i) => {
    for (const b of half.slice(i + 1)) {
      const here = clubs.find((c) => c.id === a.clubId);
      const there = clubs.find((c) => c.id === b.clubId);
      if (here && there && here.place === there.place)
        add(a.clubId, b.clubId, rules.weights.neighbours);
    }
  });
  return [...facts.values()];
}

const samePair = (a: readonly number[], b: readonly number[]) =>
  a.length === 2 &&
  b.length === 2 &&
  Math.min(...a) === Math.min(...b) &&
  Math.max(...a) === Math.max(...b);

/** The club whose ground hosted a season's final (American format), or null. */
function finalHost(summary: SeasonSummary): number | null {
  return summary.format === "american" ? (summary.playoffs.at(-1)?.homeId ?? null) : null;
}

/** The ground a record crowd is credited to (GDD v1.30): the final's host, else the champion's. */
function recordGround(summary: SeasonSummary): number | null {
  if (!summary.recordCrowd) return null;
  return finalHost(summary) ?? summary.championId;
}

/** A name from a pool, picked by a stable key (never a random stream). */
function poolName(pool: readonly string[] | undefined, key: string): string | null {
  if (!pool || pool.length === 0) return null;
  return pool[hash(key) % pool.length] ?? null;
}

/**
 * A name from a pool not used yet (GDD v1.35): from the stable key's place on, the first not in
 * `used`; once the pool runs out, the key's own pick.
 */
export function freshName(
  pool: readonly string[] | undefined,
  key: string,
  used: ReadonlySet<string | null>,
): string | null {
  if (!pool || pool.length === 0) return null;
  const start = hash(key) % pool.length;
  for (let i = 0; i < pool.length; i += 1) {
    const name = pool[(start + i) % pool.length] ?? null;
    if (!used.has(name)) return name;
  }
  return pool[start] ?? null;
}

/** The derby's club outside the top goodShare of a season's table, the lower if both are; else null. */
export function weakClub(
  derby: Pick<Tradition, "clubIds">,
  summary: Pick<SeasonSummary, "standings">,
  world: World,
): number | null {
  const table = summary.standings;
  const good = Math.ceil(table.length * world.config.culture.derby.goodShare);
  const places = derby.clubIds.map((clubId) => {
    const at = table.findIndex((row) => row.clubId === clubId);
    return { clubId, place: at < 0 ? table.length : at };
  });
  const [worst] = places.sort((a, b) => b.place - a.place);
  return worst && worst.place >= good ? worst.clubId : null;
}

/**
 * Culture's working copy for one turn's update: traditions change in place, landmarks collect,
 * and births take the next ids.
 */
class CultureUpdate {
  readonly traditions: Tradition[];
  readonly found: Landmark[] = [];
  nextId: number;
  naming: number | null = null;
  /** Hall of Fame inductees this update adds (GDD v1.31). */
  readonly inducted: Inductee[] = [];
  /** The Hall's ballot after this update's classes (GDD v1.35), if a class was chosen. */
  ballots: BallotEntry[] | null = null;
  /** Builders wing inductees this update adds (GDD v1.40). */
  readonly builders: BuilderInductee[] = [];

  readonly rng: Rng;

  constructor(
    readonly state: GameState,
    readonly world: World,
  ) {
    this.rng = restoreRng(state.culture.rng);
    this.traditions = state.culture.traditions.map((t) => ({ ...t, followers: [...t.followers] }));
    this.nextId = state.culture.nextId;
  }

  get config() {
    return this.world.config.culture;
  }

  /**
   * A birth threshold after the birthplace's ease and the growth tracks' traditionBirth for the
   * type (GDD v1.35): base ÷ (ease × factor), rounded, at least `min`. Without `eased` the
   * birthplace's ease is left out (a chant's history was never eased).
   */
  threshold(type: TraditionType, base: number, min = 1, eased = true): number {
    const { state, world } = this;
    const ease = eased ? birthEase(world, state.identity, type) : 1;
    const factor = birthFactor(shapeFactors(world, state), type);
    return Math.max(min, Math.round(base / (ease * factor)));
  }

  /** Whether a story tradition may begin: one of each kind, in the places the league has (GDD v1.60). */
  room(type: TraditionType, countryId: string): boolean {
    const held = this.traditions.filter(
      (t) => living(t) && hasStory(t.type) && t.countryId === countryId,
    );
    const tier = this.state.countries.find((c) => c.countryId === countryId)?.league?.tier;
    return (
      held.every((t) => t.type !== type) && held.length < this.config.places[tier ?? "amateur"]
    );
  }

  /** A lost tradition these facts bring back (GDD v1.60): the same kind, of the same clubs. */
  sleeping(type: TraditionType, clubIds: readonly number[]): Tradition | undefined {
    if (!hasStory(type) || type === "curse") return undefined;
    return this.traditions
      .filter((t) => t.type === type && !living(t) && t.clubIds.join() === clubIds.join())
      .at(-1);
  }

  livingOf(type: TraditionType, match: (t: Tradition) => boolean): Tradition | undefined {
    return this.traditions.find((t) => t.type === type && living(t) && match(t));
  }

  /** The last flagship season a tradition of this type and key was lost in, if ever. */
  lostSince(type: TraditionType, match: (t: Tradition) => boolean): number {
    const seasons = this.state.flagship.seasons;
    let since = this.state.culture.startSeason;
    for (const t of this.traditions) {
      if (t.type !== type || living(t) || !match(t) || !t.lost) continue;
      const lostQuarter = t.lost.quarter;
      const after = seasons.find((s) => s.quarter > lostQuarter);
      since = Math.max(since, after?.season ?? this.state.flagship.season);
    }
    return since;
  }

  born(
    type: TraditionType,
    countryId: string,
    parts: {
      clubIds?: number[];
      playerId?: number | null;
      name?: string | null;
      seasons?: number[];
    },
    year: number,
    bonus = 0,
  ): Tradition {
    const { state, world } = this;
    const back = this.sleeping(type, parts.clubIds ?? []);
    if (back?.lost) {
      back.lapses = [...back.lapses, { from: back.lost.quarter, to: state.quarter }];
      back.lost = null;
      back.strength = this.config.startStrength;
      back.renewedYear = year;
      back.seasons = [...new Set([...back.seasons, ...(parts.seasons ?? [])])];
      back.rules = ruleTraits(state.genome);
      back.followers = [back.countryId];
      back.mode = null;
      this.found.push(
        landmarks.traditionReturned(state.turn, state.quarter, countryId, back.id, type),
      );
      return back;
    }
    const strength = Math.min(
      1,
      this.config.startStrength * birthEase(world, state.identity, type) + bonus,
    );
    // Key order follows the save schema, so saves re-serialize byte-identically.
    const tradition: Tradition = {
      id: this.nextId,
      type,
      countryId,
      clubIds: parts.clubIds ?? [],
      playerId: parts.playerId ?? null,
      name: parts.name ?? null,
      seasons: parts.seasons ?? [],
      rules: ruleTraits(state.genome),
      bornTurn: state.turn,
      bornQuarter: state.quarter,
      strength,
      renewedYear: year,
      followers: [countryId],
      lost: null,
      lapses: [],
      mode: null,
      brought: NOTHING_BROUGHT,
    };
    this.nextId += 1;
    this.traditions.push(tradition);
    this.found.push(
      landmarks.traditionBorn(state.turn, state.quarter, countryId, tradition.id, type),
    );
    return tradition;
  }

  renew(tradition: Tradition, year: number, weight = 1): void {
    const { strength } = cultureFactors(this.world, this.state, tradition.type);
    tradition.strength = Math.min(1, tradition.strength + this.config.renewal * strength * weight);
    tradition.renewedYear = Math.max(tradition.renewedYear, year);
  }

  lose(tradition: Tradition, reason: TraditionLossReason): void {
    if (!living(tradition)) return;
    const { state } = this;
    tradition.strength = 0;
    tradition.lost = { turn: state.turn, quarter: state.quarter, reason, fans: 0 };
    tradition.mode = null;
    this.found.push(
      landmarks.traditionLost(
        state.turn,
        state.quarter,
        tradition.countryId,
        tradition.id,
        tradition.type,
        reason,
      ),
    );
  }

  /** A finished flagship season: the trophy, the rite, the derby, famous grounds, star legacies. */
  season(summary: SeasonSummary): void {
    const { state, world } = this;
    const year = seasonYear(summary, world);
    const countryId = summary.countryId;
    const { foundingClubId } = state.identity;
    const leagueSeasons = state.flagship.seasons.filter(
      (s) => s.countryId === countryId && s.season <= summary.season,
    );

    // The trophy: born at a league's first season end; renewed by every season played for it.
    const trophy = this.livingOf("trophy", (t) => t.countryId === countryId);
    if (trophy) this.renew(trophy, year);
    else {
      const named = state.flagship.clubs.some(
        (c) => c.id === foundingClubId && c.countryId === countryId,
      )
        ? foundingClubId
        : (summary.standings.map((row) => row.clubId).sort((a, b) => a - b)[0] ??
          summary.championId);
      const born = this.born(
        "trophy",
        countryId,
        { clubIds: [named], seasons: [summary.season] },
        year,
      );
      this.naming = born.id;
      // A league's first season sets its matchday food (GDD v1.35).
      this.food(named, countryId, year);
    }

    // The club rite: the founding club's first title, renewed by every title after.
    if (summary.championId === foundingClubId) {
      // Born once: a lost rite is gone for good (its first title cannot come again).
      if (!this.traditions.some((t) => t.type === "rite"))
        this.born(
          "rite",
          countryId,
          {
            clubIds: [foundingClubId],
            name: poolName(
              world.names.traditions.rites[state.identity.birthplace],
              `${state.seed}|rite`,
            ),
            seasons: [summary.season],
          },
          year,
        );
    }

    // Rivalries: clubs that meet at the top, side by side, in the playoffs or in one town.
    this.rivalries(summary, year);

    // Famous grounds: titles won, finals hosted and record crowds (one more fact each).
    const host = finalHost(summary);
    // A famous ground that was lost comes before a new one (GDD v1.60).
    const gone = (clubId: number) => Number(!this.sleeping("venue", [clubId]));
    const clubsHere = summary.standings.map((row) => row.clubId).sort((a, b) => gone(a) - gone(b));
    for (const clubId of clubsHere) {
      const fact =
        summary.championId === clubId || host === clubId || recordGround(summary) === clubId;
      const venue = this.livingOf("venue", (t) => t.clubIds[0] === clubId);
      if (venue) {
        if (fact) this.renew(venue, year);
        continue;
      }
      if (!fact) continue;
      const since = this.lostSince("venue", (t) => t.clubIds[0] === clubId);
      const factSeasons = leagueSeasons
        .filter(
          (s) =>
            s.season >= since &&
            (s.championId === clubId || finalHost(s) === clubId || recordGround(s) === clubId),
        )
        .map((s) => s.season);
      const records = leagueSeasons.filter(
        (s) => s.season >= since && recordGround(s) === clubId,
      ).length;
      const facts =
        factSeasons.length +
        records +
        // Its birthplace helps a ground to fame once, never back to it.
        (clubId === foundingClubId && !this.sleeping("venue", [clubId])
          ? this.config.venue.foundingFacts
          : 0);
      const threshold = this.threshold("venue", this.config.venue.fameFacts);
      if (facts >= threshold && this.room("venue", countryId))
        this.born("venue", countryId, { clubIds: [clubId], seasons: factSeasons }, year);
    }

    this.chant(summary, year);
    this.era(summary, leagueSeasons, year);
    this.invincibles(summary, leagueSeasons, year);
    this.curses(summary, leagueSeasons, year);
    this.signatureMoves(summary);
    this.derbyForm(summary, year);
  }

  /**
   * A derby lives on both its clubs (GDD v1.60): a season both are good keeps it strong, one with a
   * club down the table wears it, unless they were told to keep apart. An old one wears slower.
   */
  derbyForm(summary: SeasonSummary, year: number): void {
    const { matureMeetings, matureDecayCut, goodWeight, weakLoss } = this.config.derby;
    for (const derby of this.traditions) {
      if (derby.type !== "derby" || !living(derby)) continue;
      if (derby.countryId !== summary.countryId || derby.mode === "apart") continue;
      if (weakClub(derby, summary, this.world) === null) {
        if (derby.renewedYear < year) this.renew(derby, year, goodWeight);
        continue;
      }
      const mature = 1 - matureDecayCut * Math.min(1, derby.seasons.length / matureMeetings);
      const { strength } = cultureFactors(this.world, this.state, "derby");
      derby.strength = Math.max(0, derby.strength - (weakLoss * mature) / strength);
      if (derby.strength <= 1e-9) this.lose(derby, "faded");
    }
  }

  /** Matchday food (GDD v1.35): one per club, flavor only, named by the birthplace's pool. */
  food(clubId: number, countryId: string, year: number): void {
    const { state, world } = this;
    if (this.traditions.some((t) => t.type === "matchdayFood" && t.clubIds[0] === clubId)) return;
    const used = new Set(
      this.traditions.filter((t) => t.type === "matchdayFood").map((t) => t.name),
    );
    const name = freshName(
      world.names.traditions.foods[state.identity.birthplace],
      `${state.seed}|food|${clubId}`,
      used,
    );
    this.born("matchdayFood", countryId, { clubIds: [clubId], name }, year);
  }

  /**
   * Eras (GDD v1.35): straightTitles titles in a row name an era; every further title in the run
   * is added to it.
   */
  era(summary: SeasonSummary, leagueSeasons: readonly SeasonSummary[], year: number): void {
    const clubId = summary.championId;
    const previous = leagueSeasons.at(-2)?.season ?? null;
    const running = this.livingOf(
      "era",
      (t) => t.clubIds[0] === clubId && t.seasons.at(-1) === previous,
    );
    if (running) {
      running.seasons = [...running.seasons, summary.season];
      return;
    }
    const streak: number[] = [];
    for (let i = leagueSeasons.length - 1; i >= 0; i -= 1) {
      const season = leagueSeasons[i];
      if (!season || season.championId !== clubId) break;
      streak.unshift(season.season);
    }
    if (streak.length >= this.threshold("era", this.config.era.straightTitles, 2))
      this.born("era", summary.countryId, { clubIds: [clubId], seasons: streak }, year);
  }

  /**
   * The Invincibles (GDD v1.35): a champion that lost at most maxLosses matches, or that lost the
   * smallest share of its matches of any champion here once the league has historySeasons.
   */
  invincibles(summary: SeasonSummary, leagueSeasons: readonly SeasonSummary[], year: number): void {
    const { maxLosses, historySeasons } = this.config.invincibles;
    const lostShare = (s: SeasonSummary) => {
      const r = s.standings.find((x) => x.clubId === s.championId);
      return r && r.played > 0 ? r.lost / r.played : 1;
    };
    const row = summary.standings.find((r) => r.clubId === summary.championId);
    if (!row) return;
    const earlier = leagueSeasons.filter((s) => s.season < summary.season);
    const record =
      earlier.length >= historySeasons &&
      row.played > 0 &&
      earlier.every((s) => lostShare(summary) < lostShare(s));
    if (row.lost > maxLosses && !record) return;
    this.born(
      "invincibles",
      summary.countryId,
      { clubIds: [summary.championId], seasons: [summary.season] },
      year,
    );
  }

  /**
   * Curses (GDD v1.35), the one negative tradition: a former champion droughtSeasons without a
   * title, or a club with lostFinals second places since its last title. Every season it goes
   * on renews it; a title lifts it, and the lifted curse becomes a redemption (a headline).
   */
  curses(summary: SeasonSummary, leagueSeasons: readonly SeasonSummary[], year: number): void {
    const { droughtSeasons, lostFinals } = this.config.curse;
    for (const { clubId } of summary.standings) {
      const curse = this.livingOf("curse", (t) => t.clubIds[0] === clubId);
      if (clubId === summary.championId) {
        if (!curse) continue;
        this.lose(curse, "lifted");
        this.born(
          "redemption",
          summary.countryId,
          // The curse's first season and the title's: the gap is how long it lasted (v1.36).
          { clubIds: [clubId], seasons: [curse.seasons[0] ?? summary.season, summary.season] },
          year,
        );
        continue;
      }
      if (curse) {
        this.renew(curse, year);
        continue;
      }
      if (!this.room("curse", summary.countryId)) continue;
      const titles = leagueSeasons.filter((s) => s.championId === clubId).map((s) => s.season);
      const lastTitle = titles.length > 0 ? Math.max(...titles) : null;
      const seconds = leagueSeasons
        .filter((s) => s.runnerUpId === clubId && s.season > (lastTitle ?? 0))
        .map((s) => s.season);
      const drought =
        lastTitle !== null && summary.season - lastTitle >= this.threshold("curse", droughtSeasons);
      if (drought || seconds.length >= this.threshold("curse", lostFinals))
        this.born(
          "curse",
          summary.countryId,
          { clubIds: [clubId], seasons: drought && lastTitle !== null ? [lastTitle] : seconds },
          year,
        );
    }
  }

  /** Signature moves (GDD v1.35): a star here in their starSeasons-th star season names a move. */
  signatureMoves(summary: SeasonSummary): void {
    const { state } = this;
    const here = new Set(
      state.flagship.clubs.filter((c) => c.countryId === summary.countryId).map((c) => c.id),
    );
    for (const player of state.flagship.players) {
      if (player.starSince === null || player.starSince > summary.season) continue;
      const played = player.career.find((line) => line.season === summary.season);
      if (!played || !here.has(played.clubId)) continue;
      if (summary.season - player.starSince + 1 >= this.config.signatureMove.starSeasons)
        this.signatureMove(
          player.id,
          played.clubId,
          summary.countryId,
          seasonYear(summary, this.world),
        );
    }
  }

  /** A player's signature move is born, once a campaign (GDD v1.35). */
  signatureMove(playerId: number, clubId: number, countryId: string, year: number): void {
    const { state, world } = this;
    if (this.traditions.some((t) => t.type === "signatureMove" && t.playerId === playerId)) return;
    this.born(
      "signatureMove",
      countryId,
      {
        clubIds: [clubId],
        playerId,
        name: poolName(world.names.traditions.moves, `${state.seed}|move|${playerId}`),
        seasons: [],
      },
      year,
    );
  }

  /** The league's scoring record founds its holder's signature move (GDD v1.35). */
  scoringRecord(landmark: Extract<Landmark, { kind: "scoringRecord" }>): void {
    const player = this.state.flagship.players.find((p) => p.id === landmark.playerId);
    const clubId = player?.career.find((line) => line.season === landmark.season)?.clubId;
    if (!player || clubId === undefined) return;
    this.signatureMove(
      player.id,
      clubId,
      landmark.countryId,
      yearOfQuarter(Math.max(0, landmark.quarter - 1), this.world.config),
    );
  }

  /**
   * Chants (GDD v1.31): the champion's terrace song is born from an underdog title or a first
   * title won in a close finish (the season-story rules) once the league has played
   * `chant.historySeasons` seasons, one living chant a club; the first chant
   * ever is the anthem and starts stronger. Every title of the club renews its chant.
   */
  chant(summary: SeasonSummary, year: number): void {
    const { state, world } = this;
    const clubId = summary.championId;
    const existing = this.livingOf("chant", (t) => t.clubIds[0] === clubId);
    if (existing) {
      this.renew(existing, year);
      return;
    }
    const seasons = state.flagship.seasons;
    const index = seasons.findIndex((s) => s.season === summary.season);
    if (index < 0) return;
    const stories = seasonStories(seasons, index, world);
    // In a young league every title is a first: a first title counts once the league has history.
    const history = seasons.filter(
      (s) => s.countryId === summary.countryId && s.season < summary.season,
    ).length;
    // First titles happen once: an old song needs a great finish to be sung again (GDD v1.60).
    const back = this.sleeping("chant", [clubId]) !== undefined;
    const dramatic =
      stories.includes("underdog") ||
      (back && stories.includes("closeFinish")) ||
      (stories.includes("firstTitle") &&
        stories.includes("closeFinish") &&
        history >= this.threshold("chant", this.config.chant.historySeasons, 0, false));
    if (!dramatic || !this.room("chant", summary.countryId)) return;
    const anthem = !this.traditions.some((t) => t.type === "chant");
    this.born(
      "chant",
      summary.countryId,
      {
        clubIds: [clubId],
        name: poolName(world.names.traditions.chants, `${state.seed}|chant|${clubId}`),
        seasons: [summary.season],
      },
      year,
      anthem ? this.config.chant.anthemBonus : 0,
    );
  }

  /**
   * A Hall of Fame class at a season's end (GDD v1.31, v1.35), after the season's traditions:
   * inducts the class, founds each inductee's star legacy, updates the ballot and records the class landmark with its near-miss.
   */
  hallClass(summary: SeasonSummary, quarter: number): void {
    const { state, world } = this;
    const hall = {
      ...state.hallOfFame,
      inductees: [...state.hallOfFame.inductees, ...this.inducted],
      nextId: state.hallOfFame.nextId + this.inducted.length,
      ballots: this.ballots ?? state.hallOfFame.ballots,
      builders: [...state.hallOfFame.builders, ...this.builders],
    };
    const chosen = chooseClass({ ...state, hallOfFame: hall }, world, summary, state.turn, quarter);
    const builders = chooseBuilders(
      { ...state, hallOfFame: hall },
      world,
      summary,
      state.turn,
      quarter,
    );
    const year = seasonYear(summary, world);
    for (const inductee of chosen.inductees) this.legacy(inductee.playerId, year);
    this.inducted.push(...chosen.inductees);
    this.ballots = chosen.ballots;
    this.builders.push(...builders);
    this.found.push(...classLandmark(state, chosen.inductees, chosen.nearMissId, builders));
  }

  /**
   * A star legacy (GDD v1.35): born when its player enters the Hall of Fame, at home where they
   * last played, from the seasons they starred (their whole career if they never did).
   */
  legacy(playerId: number, year: number): void {
    const { state } = this;
    if (this.traditions.some((t) => t.type === "legacy" && t.playerId === playerId)) return;
    const player = state.flagship.players.find((p) => p.id === playerId);
    const clubId = player?.career.at(-1)?.clubId ?? player?.clubId;
    const club = state.flagship.clubs.find((c) => c.id === clubId);
    if (!player || !club) return;
    const since = player.starSince ?? 0;
    const seasons = player.career.filter((line) => line.season >= since).map((line) => line.season);
    this.born("legacy", club.countryId, { clubIds: [club.id], playerId, seasons }, year);
  }

  /** A season's rivalry facts (GDD v1.36): every pair the season brought together. */
  rivalries(summary: SeasonSummary, year: number): void {
    const gone = (pair: readonly number[]) => Number(!this.sleeping("derby", pair));
    const facts = rivalryFacts(summary, this.state.flagship.clubs, this.config.derby).sort(
      (a, b) => gone(a.pair) - gone(b.pair) || b.weight - a.weight,
    );
    for (const { pair } of facts) this.derby(pair, summary.countryId, summary.season, year);
  }

  /**
   * Whether a pair of clubs has met often enough lately (with stokes) to found a derby, or, if it
   * has one, a season's facts renew it by their weight and the meeting is recorded.
   */
  derby(pair: number[], countryId: string, season: number, year: number, renewing = true): void {
    const { state } = this;
    if (pair[0] === pair[1]) return;
    const existing = this.livingOf("derby", (t) => samePair(t.clubIds, pair));
    const { meetings, seasons: span } = this.config.derby;
    const since = Math.max(
      this.lostSince("derby", (t) => samePair(t.clubIds, pair)),
      season - span + 1,
    );
    const heard: { season: number; weight: number }[] = [];
    for (const s of state.flagship.seasons) {
      if (s.countryId !== countryId || s.season < since || s.season > season) continue;
      const fact = rivalryFacts(s, state.flagship.clubs, this.config.derby).find((f) =>
        samePair(f.pair, pair),
      );
      if (fact) heard.push({ season: s.season, weight: fact.weight });
    }
    if (existing) {
      const now = heard.find((fact) => fact.season === season);
      if (renewing && now && !existing.seasons.includes(season)) {
        if (existing.mode !== "apart") this.renew(existing, year, now.weight);
        existing.seasons.push(season);
      }
      return;
    }
    const stoked = state.culture.stokes.filter(
      (stoke) => samePair(stoke.clubIds, pair) && stoke.season >= since && stoke.season <= season,
    ).length;
    const total = heard.reduce((sum, fact) => sum + fact.weight, 0);
    if (total + stoked >= this.threshold("derby", meetings) && this.room("derby", countryId)) {
      const clubIds = [Math.min(...pair), Math.max(...pair)];
      this.born("derby", countryId, { clubIds, seasons: heard.map((fact) => fact.season) }, year);
    }
  }

  /** A league folded: every tradition at home there is lost with it; what was true stays true. */
  folded(countryId: string): void {
    for (const tradition of this.traditions)
      if (living(tradition) && !isFact(tradition.type) && tradition.countryId === countryId)
        this.lose(tradition, "folded");
  }

  /**
   * A year ended: national names renew where the sport is still #1 (GDD v1.35), others decay
   * without renewing facts (matchday food never does), and a country where the sport has become
   * #1 without a living national name founds one.
   */
  yearEnded(year: number): void {
    const { state, world } = this;
    for (const tradition of this.traditions) {
      if (!living(tradition) || isFact(tradition.type)) continue;
      if (tradition.type === "matchdayFood") continue;
      if (tradition.type === "nationalName") {
        const index = world.countries.findIndex((c) => c.id === tradition.countryId);
        if (this.numberOne(index)) {
          this.renew(tradition, year);
          continue;
        }
      }
      // A derby at the seat is judged by its clubs' form instead (derbyForm).
      const formed = tradition.type === "derby" && tradition.countryId === state.flagship.countryId;
      if (tradition.renewedYear < year && !formed) {
        const { strength } = cultureFactors(world, state, tradition.type);
        tradition.strength = Math.max(0, tradition.strength - this.config.decayPerYear / strength);
        if (tradition.strength <= 1e-9) {
          this.lose(tradition, "faded");
          continue;
        }
      }
      if (tradition.type === "chant") this.quieten(tradition);
      this.reachOut(tradition);
    }
    this.nationalNames(year);
  }

  /**
   * Whether the sport is a country's #1 there, with fans of its own and a league (GDD v1.35: a
   * folded league's national name is lost with it and not reborn until a league forms again).
   */
  numberOne(index: number): boolean {
    const country = this.state.countries[index];
    const fans = country?.fans[PLAYER_INDEX];
    if (!country?.league || !fans || fans.casual + fans.hardcore <= 0) return false;
    return localRank(this.state, this.world, index) === 1;
  }

  /** National names (GDD v1.35): born where the sport is #1 and none is living, without repeats. */
  nationalNames(year: number): void {
    const { state, world } = this;
    const pools = world.names.traditions.nationalNames;
    const used = new Set(
      this.traditions.filter((t) => t.type === "nationalName").map((t) => t.name),
    );
    world.countries.forEach((country, index) => {
      if (!this.numberOne(index)) return;
      if (this.livingOf("nationalName", (t) => t.countryId === country.id)) return;
      const pool = pools[country.languages.primary] ?? pools.default;
      const name = freshName(pool, `${state.seed}|${country.id}`, used);
      used.add(name);
      this.born("nationalName", country.id, { name }, year);
    });
  }

  /**
   * A chant goes quiet abroad (GDD v1.31): a follower where the player's hardcore share has fallen
   * below the reach floor is dropped; the fans who sang it are gone.
   */
  quieten(tradition: Tradition): void {
    const { state, world } = this;
    const floor = this.config.reach.minHardcoreShare;
    tradition.followers = tradition.followers.filter((id, f) => {
      if (f === 0) return true;
      const index = world.countries.findIndex((c) => c.id === id);
      const hardcore = state.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
      return hardcore >= floor * (world.countries[index]?.population ?? 0);
    });
  }

  /**
   * Reach: a tradition at full strength at home may gain one follower a year, a country linked
   * to a follower by a channel the Culture nodes reach along, where the player has enough hardcore
   * fans. National names never spread. Chants (GDD v1.31) reach without nodes, from a lower
   * strength, along any proximity or language link, up to a cap of followers; the nodes add.
   */
  reachOut(tradition: Tradition): void {
    const { state, world } = this;
    const { reach } = this.config;
    const chant = tradition.type === "chant";
    const chants = this.config.chant;
    // A song kept for the stands travels further (GDD v1.60).
    const kept = tradition.mode === "kept" || tradition.mode === "song";
    const most = kept ? this.config.stories.chant.kept : chants.maxFollowers;
    const minStrength = chant ? chants.reachMinStrength : reach.minStrength;
    if (!weighs(tradition.type) || tradition.type === "nationalName") return;
    if (tradition.strength < minStrength) return;
    if (chant && tradition.followers.length >= most) return;
    const bonus = cultureFactors(world, state, tradition.type).reach;
    // Chants spread with their fans without nodes (GDD v1.31); the rest only through nodes.
    if (!chant && bonus.proximity <= 1 && bonus.language <= 1) return;
    const roll = nextFloat(this.rng);
    const pick = nextFloat(this.rng);
    const followers = new Set(
      tradition.followers.map((id) => world.countries.findIndex((c) => c.id === id)),
    );
    const candidates: { index: number; chance: number }[] = [];
    world.countries.forEach((country, index) => {
      if (followers.has(index)) return;
      const hardcore = state.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
      if (hardcore < reach.minHardcoreShare * country.population) return;
      let best = 0;
      let linked = false;
      for (const link of world.inbound[index] ?? []) {
        if (!followers.has(link.source)) continue;
        if (link.proximity > 0) best = Math.max(best, bonus.proximity - 1);
        if (link.language > 0) best = Math.max(best, bonus.language - 1);
        if (link.proximity > 0 || link.language > 0) linked = true;
      }
      const chance = reach.chancePerReach * best + (chant && linked ? chants.reachChance : 0);
      if (chance > 0) candidates.push({ index, chance });
    });
    if (candidates.length === 0) return;
    const chance = Math.min(1, Math.max(...candidates.map((c) => c.chance)));
    if (roll >= chance) return;
    const chosen = candidates[Math.floor(pick * candidates.length)];
    const country = chosen && world.countries[chosen.index];
    if (!country) return;
    tradition.followers.push(country.id);
    // A chant's first follower abroad is news, once (GDD v1.31).
    const told = (l: Landmark) => l.kind === "chantSpread" && l.traditionId === tradition.id;
    if (tradition.type === "chant" && !state.landmarks.some(told) && !this.found.some(told))
      this.found.push(landmarks.chantSpread(state.turn, state.quarter, country.id, tradition.id));
  }
}

/**
 * Culture's turn (GDD v1.22), after the turn's quarters and league evaluation: reads every fact
 * recorded since the last update in order (season ends, star retirements, promotions, folds), then
 * runs the end of each in-game year that finished (decay). The free trophy naming offered last
 * turn closes. Records a landmark for every tradition born or lost.
 */
export function updateCulture(state: GameState, world: World): GameState {
  const update = new CultureUpdate(state, world);
  const recent = state.landmarks.slice(state.culture.landmarkCursor);
  recent.forEach((landmark) => {
    switch (landmark.kind) {
      case "seasonChampion": {
        const summary = state.flagship.seasons.find((s) => s.season === landmark.season);
        if (summary && summary.season >= state.culture.startSeason) update.season(summary);
        if (summary && summary.season >= state.hallOfFame.startSeason)
          update.hallClass(summary, landmark.quarter);
        break;
      }
      case "scoringRecord":
        update.scoringRecord(landmark);
        break;
      case "leagueFolded":
      case "anchorCollapse":
      case "birthplaceOutlived":
        update.folded(landmark.countryId);
        break;
      default:
        break;
    }
  });
  // Stokes answered since the season ended can complete a derby.
  const latest = state.flagship.seasons.at(-1);
  if (latest)
    for (const stoke of state.culture.stokes)
      if (stoke.season === latest.season)
        update.derby(
          stoke.clubIds,
          latest.countryId,
          latest.season,
          seasonYear(latest, world),
          false,
        );

  const lastYear = yearOfQuarter(state.quarter, world.config) - 1;
  for (let year = state.culture.year + 1; year <= lastYear; year += 1) update.yearEnded(year);

  const landmarksNow = [...state.landmarks, ...update.found];
  const lost = update.found.flatMap((l) => (l.kind === "traditionLost" ? [l.traditionId] : []));
  const next: GameState = {
    ...state,
    landmarks: landmarksNow,
    culture: {
      ...state.culture,
      rng: saveRng(update.rng),
      landmarkCursor: landmarksNow.length,
      year: Math.max(state.culture.year, lastYear),
      traditions: update.traditions,
      nextId: update.nextId,
      // A trophy lost with its league before it was named is not named (GDD v1.54).
      naming: update.traditions.some((t) => t.id === update.naming && t.lost === null)
        ? update.naming
        : null,
    },
    hallOfFame:
      update.ballots === null
        ? state.hallOfFame
        : {
            ...state.hallOfFame,
            inductees: [...state.hallOfFame.inductees, ...update.inducted],
            nextId: state.hallOfFame.nextId + update.inducted.length,
            ballots: update.ballots,
            builders: [...state.hallOfFame.builders, ...update.builders],
          },
  };
  return mourn(next, world, lost);
}

/** Every way the culture state is invalid (see src/sim/invariants.ts). */
export function cultureProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const { culture } = state;
  const known = new Set(world.countries.map((country) => country.id));
  if (culture.landmarkCursor > state.landmarks.length)
    problems.push("culture: landmark cursor is in the future");
  if (culture.startSeason < 1 || culture.startSeason > state.flagship.season)
    problems.push("culture: start season is invalid");
  const ids = new Set<number>();
  for (const tradition of culture.traditions) {
    const at = `culture: tradition ${tradition.id}`;
    if (ids.has(tradition.id) || tradition.id >= culture.nextId)
      problems.push(`${at} has a bad id`);
    ids.add(tradition.id);
    if (!TRADITION_TYPES.includes(tradition.type)) problems.push(`${at} has an unknown type`);
    if (!(tradition.strength >= 0 && tradition.strength <= 1))
      problems.push(`${at} strength ${tradition.strength} is outside 0–1`);
    if (tradition.followers[0] !== tradition.countryId)
      problems.push(`${at} does not list its home first`);
    if (new Set(tradition.followers).size !== tradition.followers.length)
      problems.push(`${at} lists a follower twice`);
    for (const countryId of tradition.followers)
      if (!known.has(countryId)) problems.push(`${at} names unknown country "${countryId}"`);
    for (const clubId of tradition.clubIds)
      if (clubId >= state.flagship.nextClubId) problems.push(`${at} names an unknown club`);
    if (tradition.playerId !== null && tradition.playerId >= state.flagship.nextPlayerId)
      problems.push(`${at} names an unknown player`);
    if (tradition.bornTurn > state.turn || tradition.bornQuarter > state.quarter)
      problems.push(`${at} is born in the future`);
    if (tradition.lost === null && tradition.strength <= 0)
      problems.push(`${at} has no strength but is not lost`);
  }
  if (culture.naming !== null) {
    const trophy = culture.traditions.find((t) => t.id === culture.naming);
    if (trophy?.type !== "trophy" || trophy.lost !== null)
      problems.push("culture: the trophy to name is not a living trophy");
  }
  for (const stoke of culture.stokes)
    if (stoke.clubIds.length !== 2 || stoke.clubIds.some((id) => id >= state.flagship.nextClubId))
      problems.push("culture: a derby stoke names unknown clubs");
  return problems;
}

// ---- Effects (GDD v1.22: traditions help and constrain) --------------------------------------

/**
 * Each country's tradition weight (content order): the strength of every living tradition its
 * fans hold (abroad at reach.followerShare), × the Culture nodes' hold on its type, plus the Hall
 * of Fame's shrine weight, capped.
 */
export function traditionWeights(
  state: Pick<GameState, "culture" | "growthNodes" | "growth" | "hallOfFame">,
  world: World,
): number[] {
  const { weightCap } = world.config.culture;
  // Hall of Fame inductees add shrine weight at home, inside the cap (GDD v1.31).
  const shrine = shrineWeights(state, world);
  return heldStrength(state.culture.traditions, state, world).map((weight, i) =>
    Math.min(weightCap, weight + (shrine[i] ?? 0)),
  );
}

/** The grounds (by club id) carrying a sponsor's name: paying naming-rights deals (GDD v1.28). */
export function namedGrounds(flagship: GameState["flagship"]): Set<number> {
  return new Set(
    flagship.deals.signed
      .filter(
        (deal) =>
          deal.slot === "namingRights" &&
          deal.firstSeason <= flagship.season &&
          deal.lastSeason >= flagship.season,
      )
      .map((deal) => deal.position),
  );
}

/**
 * Naming rights betray (GDD v1.28): signing them on a famous ground offends its fans. It wears by
 * traditionWear, and hardcoreDemotionShare × its held strength in the seat country × the ethos's rename
 * factor of hardcore fans there turn casual, as a trophy rename does.
 */
export function betrayGround(state: GameState, world: World, clubId: number): GameState {
  const seat = world.countries.findIndex((country) => country.id === state.flagship.countryId);
  const betrayed = state.culture.traditions.filter(
    (t) =>
      living(t) &&
      t.countryId === state.flagship.countryId &&
      t.type === "venue" &&
      t.clubIds.includes(clubId),
  );
  return betrayGrounds(state, world, seat, betrayed, world.config.flagship.deals.namingRights);
}

/**
 * Modernizing the grounds (GDD v1.30, v1.60): opening a venue level at or past `modernize.fromLevel`
 * ends the famous ground in the country, unless the new stands were built around it, and betrays the
 * chant there (GDD v1.31: seated stands kill the singing end).
 */
export function modernizeGrounds(state: GameState, world: World, index: number): GameState {
  const countryId = world.countries[index]?.id;
  const here = state.culture.traditions.filter((t) => living(t) && t.countryId === countryId);
  const chants = here.filter((t) => t.type === "chant");
  const { modernize } = world.config.leagues.venue;
  const worn = betrayGrounds(state, world, index, chants, modernize);
  const grounds = here.filter((t) => t.type === "venue" && t.mode !== "around").map((t) => t.id);
  return wearTraditions(worn, world, grounds, () => Number.POSITIVE_INFINITY, "modernized");
}

/**
 * A club relocated (GDD v1.41): its derby, chant and famous ground in the seat country are
 * betrayed, as naming rights betray a ground.
 */
export function betrayClub(state: GameState, world: World, clubId: number): GameState {
  const seat = world.countries.findIndex((country) => country.id === state.flagship.countryId);
  const betrayed = state.culture.traditions.filter(
    (t) =>
      living(t) &&
      t.countryId === state.flagship.countryId &&
      (t.type === "derby" || t.type === "chant" || t.type === "venue") &&
      t.clubIds.includes(clubId),
  );
  // Private investors' moves betray more (GDD v1.43).
  const { betrayal } = world.config.flagship.relocation;
  const factor = shapeFactors(world, state).relocationBetrayal;
  return betrayGrounds(state, world, seat, betrayed, {
    hardcoreDemotionShare: betrayal.hardcoreDemotionShare * factor,
    traditionWear: Math.min(1, betrayal.traditionWear * factor),
  });
}

/**
 * Grounds betrayed in a country: each tradition wears by traditionWear, and hardcoreDemotionShare
 * × their held strength there × the ethos's rename factor of hardcore fans there turn casual.
 */
function betrayGrounds(
  state: GameState,
  world: World,
  index: number,
  betrayed: Tradition[],
  settings: { hardcoreDemotionShare: number; traditionWear: number },
): GameState {
  if (betrayed.length === 0 || index < 0) return state;
  const held = heldStrength(betrayed, state, world)[index] ?? 0;
  const share = Math.min(
    1,
    settings.hardcoreDemotionShare * held * ethosFactor(world, state.identity, "rename"),
  );
  const countries = [...state.countries];
  const country = countries[index];
  if (country && share > 0) {
    countries[index] = {
      ...country,
      fans: country.fans.map((fans, f) =>
        f === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
      ),
    };
  }
  return wearTraditions(
    { ...state, countries },
    world,
    betrayed.map((t) => t.id),
    () => settings.traditionWear,
  );
}

/**
 * The strength each country's fans hold of these traditions (content order, uncapped): home at
 * full strength, abroad at reach.followerShare, × the Culture nodes' hold on each type.
 */
export function heldStrength(
  traditions: readonly Tradition[],
  state: Pick<GameState, "growthNodes" | "growth">,
  world: World,
): number[] {
  const held = world.countries.map(() => 0);
  const index = new Map(world.countries.map((country, i) => [country.id, i]));
  for (const tradition of traditions) {
    if (!living(tradition) || !weighs(tradition.type)) continue;
    const { hold } = cultureFactors(world, state, tradition.type);
    tradition.followers.forEach((countryId, f) => {
      const i = index.get(countryId);
      if (i === undefined) return;
      const share = f === 0 ? 1 : world.config.culture.reach.followerShare;
      held[i] = (held[i] ?? 0) + tradition.strength * share * hold;
    });
  }
  return held;
}

/**
 * Wears traditions down by betrayal (GDD v1.22): each loses `damage(tradition)` × the Culture
 * nodes' protection on its type; one worn to nothing is broken, with a landmark.
 */
export function wearTraditions(
  state: GameState,
  world: World,
  ids: readonly number[],
  damage: (tradition: Tradition) => number,
  reason: TraditionLossReason = "broken",
): GameState {
  if (ids.length === 0) return state;
  const found: Landmark[] = [];
  const traditions = state.culture.traditions.map((tradition) => {
    if (!ids.includes(tradition.id) || !living(tradition)) return tradition;
    const { protection } = cultureFactors(world, state, tradition.type);
    const strength = Math.max(0, tradition.strength - damage(tradition) * protection);
    if (strength > 1e-9) return { ...tradition, strength };
    found.push(
      landmarks.traditionLost(
        state.turn,
        state.quarter,
        tradition.countryId,
        tradition.id,
        tradition.type,
        reason,
      ),
    );
    return {
      ...tradition,
      strength: 0,
      lost: { turn: state.turn, quarter: state.quarter, reason, fans: 0 },
      mode: null,
    };
  });
  const next: GameState = {
    ...state,
    culture: { ...state.culture, traditions },
    landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
  };
  return mourn(
    next,
    world,
    found.flatMap((l) => (l.kind === "traditionLost" ? [l.traditionId] : [])),
  );
}

// ---- The trophy's name (GDD v1.22) ------------------------------------------------------------

/** The living trophy of the league at the seat, if it has one. */
export function seatTrophy(state: Pick<GameState, "culture" | "flagship">): Tradition | undefined {
  return state.culture.traditions.find(
    (t) => t.type === "trophy" && living(t) && t.countryId === state.flagship.countryId,
  );
}

function nameProblem(world: World, name: string): boolean {
  const tidy = tidyName(name);
  const { nameMinLength, trophyNameMaxLength } = world.config.identity;
  return tidy.length < nameMinLength || tidy.length > trophyNameMaxLength;
}

/** Why the trophy cannot be named for free now ("none": no naming open; "name": bad name). */
export type NameTrophyBlocker = "none" | "name";
export function nameTrophyBlocker(
  state: Pick<GameState, "culture">,
  world: World,
  name: string,
): NameTrophyBlocker | null {
  if (state.culture.naming === null) return "none";
  return nameProblem(world, name) ? "name" : null;
}

/** Names the newborn trophy, free, while its champion card is open (checked by the caller). */
export function nameTrophy(state: GameState, name: string): GameState {
  const traditions = state.culture.traditions.map((t) =>
    t.id === state.culture.naming ? { ...t, name: tidyName(name) } : t,
  );
  return { ...state, culture: { ...state.culture, traditions } };
}

/**
 * The share of each country's player hardcore fans who turn casual if the trophy is renamed
 * (content order): renameShare × its strength × the ethos × the Culture hold, abroad at the
 * follower share.
 */
export function renameShares(state: GameState, world: World, trophy: Tradition): number[] {
  const factor = world.config.culture.renameShare * ethosFactor(world, state.identity, "rename");
  return heldStrength([trophy], state, world).map((held) => Math.min(1, factor * held));
}

/** Why the trophy cannot be renamed now, or null when it can. */
export type RenameTrophyBlocker = "window" | "trophy" | "name" | "same" | "naming";
export function renameTrophyBlocker(
  state: GameState,
  world: World,
  name: string,
  windowOpen: boolean,
): RenameTrophyBlocker | null {
  const trophy = seatTrophy(state);
  if (!trophy) return "trophy";
  if (state.culture.naming === trophy.id) return "naming";
  if (!windowOpen) return "window";
  if (nameProblem(world, name)) return "name";
  if (trophy.name !== null && tidyName(name) === trophy.name) return "same";
  return null;
}

/**
 * Renames the seat's trophy (checked by the caller): the old trophy tradition ends (renamed, a
 * landmark), its followers' purists turn casual, and the new name is born as a fresh trophy.
 */
export function renameTrophy(state: GameState, world: World, name: string): GameState {
  const trophy = seatTrophy(state);
  if (!trophy) throw new Error("No trophy to rename");
  const shares = renameShares(state, world, trophy);
  const countries = state.countries.map((country, i) => {
    const share = shares[i] ?? 0;
    if (share <= 0) return country;
    return {
      ...country,
      fans: country.fans.map((fans, f) =>
        f === PLAYER_INDEX ? demoteHardcore(fans, share) : fans,
      ),
    };
  });
  const year = yearOfQuarter(state.quarter, world.config);
  const fresh: Tradition = {
    ...trophy,
    id: state.culture.nextId,
    name: tidyName(name),
    seasons: [],
    rules: ruleTraits(state.genome),
    bornTurn: state.turn,
    bornQuarter: state.quarter,
    strength: Math.min(
      1,
      world.config.culture.startStrength * birthEase(world, state.identity, "trophy"),
    ),
    renewedYear: year,
    followers: [trophy.countryId],
    lost: null,
    lapses: [],
    mode: null,
    brought: NOTHING_BROUGHT,
  };
  const traditions = [
    ...state.culture.traditions.map((t) =>
      t.id === trophy.id
        ? {
            ...t,
            strength: 0,
            lost: { turn: state.turn, quarter: state.quarter, reason: "renamed" as const, fans: 0 },
          }
        : t,
    ),
    fresh,
  ];
  return {
    ...state,
    countries,
    culture: { ...state.culture, traditions, nextId: fresh.id + 1 },
    landmarks: [
      ...state.landmarks,
      landmarks.traditionLost(
        state.turn,
        state.quarter,
        trophy.countryId,
        trophy.id,
        "trophy",
        "renamed",
      ),
      landmarks.traditionBorn(state.turn, state.quarter, fresh.countryId, fresh.id, "trophy"),
    ],
  };
}

// ---- Snapshot (GDD v1.22: what the player sees) -----------------------------------------------

/** A tradition as the UI shows it: recorded facts and a strength bar. Effects stay in the sim. */
export interface TraditionSnapshot {
  id: number;
  type: TraditionType;
  countryId: string;
  clubIds: number[];
  playerId: number | null;
  name: string | null;
  /** The flagship seasons whose facts made it. */
  seasons: number[];
  bornYear: number;
  strength: number;
  followers: string[];
  lost: { year: number; reason: TraditionLossReason; fans: number } | null;
  /** The years it was gone before it came back (GDD v1.60). */
  lapses: { from: number; to: number }[];
  mode: TraditionMode | null;
  brought: TraditionBrought;
  /** A derby's club down the table last season. */
  weakClubId: number | null;
  /** The rules it was born under: amending away from one offends it. */
  rules: { axis: AxisId; option: string }[];
}

export interface CultureSnapshot {
  traditions: TraditionSnapshot[];
  /** How many story traditions the seat's league has room for, now and at most (GDD v1.60). */
  places: number;
  mostPlaces: number;
  /** What the stories' answers do, for their words. */
  storyRules: World["config"]["culture"]["stories"] & {
    shelter: World["config"]["culture"]["shelter"];
    turnoverCut: number;
    turnoverPenalty: number;
    chantHardcore: number;
  };
  /** The newborn trophy the player may name for free now, or null. */
  naming: number | null;
  /** Renaming the seat's trophy: its id, why it cannot be renamed now, and the purists it costs. */
  rename: {
    trophyId: number;
    blocker: Exclude<RenameTrophyBlocker, "name" | "same"> | null;
    hardcore: number;
  } | null;
  nameLimits: { min: number; max: number };
  /** The derby rule the cards quote: meetings needed within how many seasons. */
  derby: { meetings: number; seasons: number };
}

export function cultureSnapshot(
  state: GameState,
  world: World,
  windowOpen: boolean,
): CultureSnapshot {
  const year = (quarter: number) => yearOfQuarter(quarter, world.config);
  const trophy = seatTrophy(state);
  const renameBlocker = trophy ? renameTrophyBlocker(state, world, "Valid Name", windowOpen) : null;
  const renameCost = trophy
    ? renameShares(state, world, trophy).reduce(
        (sum, share, i) =>
          sum + Math.floor((state.countries[i]?.fans[PLAYER_INDEX]?.hardcore ?? 0) * share),
        0,
      )
    : 0;
  const { identity, culture } = world.config;
  const last = state.flagship.seasons.at(-1);
  const seat = state.countries.find((c) => c.countryId === state.flagship.countryId);
  return {
    places: culture.places[seat?.league?.tier ?? "amateur"],
    mostPlaces: culture.places.professional,
    storyRules: {
      ...culture.stories,
      shelter: culture.shelter,
      turnoverCut: culture.turnoverCut,
      turnoverPenalty: culture.curse.turnoverPenalty,
      chantHardcore: culture.chant.hardcore,
    },
    traditions: state.culture.traditions.map((t) => ({
      id: t.id,
      type: t.type,
      countryId: t.countryId,
      clubIds: t.clubIds,
      playerId: t.playerId,
      name: t.name,
      seasons: t.seasons,
      bornYear: year(t.bornQuarter),
      strength: t.strength,
      followers: t.followers,
      lost: t.lost
        ? { year: year(t.lost.quarter), reason: t.lost.reason, fans: t.lost.fans }
        : null,
      lapses: t.lapses.map(({ from, to }) => ({ from: year(from), to: year(to) })),
      mode: t.mode,
      brought: t.brought,
      weakClubId: t.type === "derby" && t.lost === null && last ? weakClub(t, last, world) : null,
      rules: RULE_AXES.flatMap((axis) => {
        const option = t.rules[axis];
        return option === undefined ? [] : [{ axis, option }];
      }),
    })),
    naming: state.culture.naming,
    rename: trophy
      ? {
          trophyId: trophy.id,
          blocker: renameBlocker === "name" || renameBlocker === "same" ? null : renameBlocker,
          hardcore: renameCost,
        }
      : null,
    nameLimits: { min: identity.nameMinLength, max: identity.trophyNameMaxLength },
    derby: { meetings: culture.derby.meetings, seasons: culture.derby.seasons },
  };
}
