import type { FanMood } from "../content";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { feminineName } from "./family";
import { drawPlace, namePool } from "./flagship";
import { reversalStrength } from "./reversals";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { countryDirections, countryStandings } from "./standings";
import type { FanRegular, FanVoicesState, GameState, World } from "./types";
import { PLAYER_INDEX } from "./types";

// Fan stories (GDD v1.49, tech plan 2.40 step 7): one invented regular speaks for a market, for
// years, and what they say follows how the sport is doing there. No rule reads any of it: no
// choice, no reward, no effect. Only markets worth hearing from have one: a league, and either
// `fanVoices.minPopulation` people or a place in the player's attention (the birthplace, the
// seat, a focus country), so two hundred small leagues never repeat the same jokes. The mood is
// read live from the facts; the state keeps the person, when the market was last looked after and
// the last bubble. Every number is config (`fanVoices`).

/** Distinguishes the fans' random stream from every other. */
const FANS_STREAM = 0x3fa2_71e5;

/** Nobody met yet (older saves too). */
export function newFanVoices(seed: number): FanVoicesState {
  return { rng: createRngState((seed ^ FANS_STREAM) >>> 0), regulars: [], bubble: null };
}

/** Whether the player is looking after a market: its birthplace and seat always count. */
function attended(state: GameState, countryId: string): boolean {
  return (
    countryId === state.anchorCountryId ||
    countryId === state.flagship.countryId ||
    state.focus.includes(countryId)
  );
}

/** Whether a market has a regular to hear from now. */
export function hasVoice(state: GameState, world: World, index: number): boolean {
  const country = world.countries[index];
  if (!country || !state.countries[index]?.league) return false;
  return country.population >= world.config.fanVoices.minPopulation || attended(state, country.id);
}

/** How the sport is doing in a market, with the fact behind it. */
export interface FanReading {
  mood: FanMood;
  /** The player's Fandom Score there against five years ago (0.1 = +10%); null when unknown. */
  change: number | null;
  /** The rival in it: the one campaigning or surging, else the biggest there. */
  rivalId: string | null;
  /** Challenged by a surge (a reversal) rather than a campaign. */
  surge: boolean;
  /** Whole years since the market was last looked after. */
  neglectedYears: number;
}

/**
 * Reads a market: losing fans first, then a rival at work there, then #1, then gaining; a market
 * doing none of those is neglected once nobody has looked after it for years, else steady.
 */
export function readMarket(
  state: GameState,
  world: World,
  index: number,
  tendedQuarter: number,
): FanReading {
  const { changeShare, neglectQuarters } = world.config.fanVoices;
  const countryId = world.countries[index]?.id ?? "";
  const playerId = state.sports[PLAYER_INDEX]?.id ?? "";
  const standings = countryStandings(state, world, index);
  const change = countryDirections(state, world, index)[playerId]?.change ?? null;
  const surge = state.reversals.running.find(
    (reversal) =>
      reversal.sportId !== null &&
      reversalStrength(reversal, countryId, state.quarter, world.config) > 0,
  );
  const campaign = state.countries[index]?.countermoves.find((m) => m.targetId === undefined);
  const against = surge?.sportId ?? campaign?.sportId ?? null;
  const biggest = standings.find((sport) => sport.sportId !== playerId);
  const untended = attended(state, countryId) ? 0 : state.quarter - tendedQuarter;
  const leads = standings[0]?.sportId === playerId && standings[0].fandomScore > 0;
  const mood: FanMood =
    change !== null && change <= -changeShare
      ? "slipping"
      : against !== null
        ? "challenged"
        : leads
          ? "top"
          : change !== null && change >= changeShare
            ? "growing"
            : untended >= neglectQuarters
              ? "neglected"
              : "steady";
  return {
    mood,
    change,
    rivalId: mood === "challenged" ? against : (biggest?.sportId ?? null),
    surge: surge !== undefined,
    neglectedYears: Math.floor(untended / QUARTERS_PER_YEAR),
  };
}

/** Someone new in the stands: a woman or a man from the market's name pool, a job and an age. */
function meet(
  state: GameState,
  world: World,
  rng: Rng,
  countryId: string,
  regulars: readonly FanRegular[],
): FanRegular {
  const { age, jobs } = world.config.fanVoices;
  const pool = namePool(world, countryId);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(nextFloat(rng) * items.length)] as T;
  const woman = nextFloat(rng) < 0.5;
  const given = pick(woman ? pool.women : pool.given);
  const family = pick(pool.family);
  const surname = woman ? feminineName(world, countryId, family) : family;
  // The least heard jobs first, so neighbors rarely share one.
  const heard = (job: string) => regulars.filter((regular) => regular.job === job).length;
  const fewest = Math.min(...jobs.map(heard));
  const years = age.min + Math.floor(nextFloat(rng) * (age.max - age.min + 1));
  return {
    countryId,
    name: pool.order === "familyFirst" ? `${surname} ${given}` : `${given} ${surname}`,
    job: pick(jobs.filter((job) => heard(job) === fewest)),
    place: drawPlace(world, rng, countryId),
    ageWhenMet: years,
    metQuarter: state.quarter,
    tendedQuarter: state.quarter,
    mood: "steady",
    moodQuarter: state.quarter,
    bubbleQuarter: null,
  };
}

export function ageOf(regular: FanRegular, quarter: number): number {
  return regular.ageWhenMet + Math.floor((quarter - regular.metQuarter) / QUARTERS_PER_YEAR);
}

/**
 * At End Turn's end: new markets get a regular, the old make way for someone new, moods are read,
 * and at most one market whose mood changed gets the map's bubble, the biggest first.
 */
export function updateFanVoices(state: GameState, world: World): GameState {
  const settings = world.config.fanVoices;
  const rng = restoreRng(state.fanVoices.rng);
  const regulars = [...state.fanVoices.regulars];
  // Leagues promoted this turn count as looked after.
  const promoted = new Set<string>();
  for (let i = state.landmarks.length - 1; i >= 0; i -= 1) {
    const landmark = state.landmarks[i];
    if (!landmark || landmark.turn < state.turn) break;
    if (landmark.kind === "leaguePromoted") promoted.add(landmark.countryId);
  }
  const changed: { countryId: string; fans: number }[] = [];
  world.countries.forEach((country, index) => {
    if (!hasVoice(state, world, index)) return;
    let at = regulars.findIndex((regular) => regular.countryId === country.id);
    const known = regulars[at];
    const met = !known || ageOf(known, state.quarter) >= settings.leaveAge;
    let regular = met ? meet(state, world, rng, country.id, regulars) : known;
    // Someone new speaks for the same market: what was neglected still is.
    if (known && met) regular = { ...regular, tendedQuarter: known.tendedQuarter };
    if (at < 0) at = regulars.length;
    const tended =
      attended(state, country.id) ||
      promoted.has(country.id) ||
      state.countries[index]?.league?.youth.building !== null;
    if (tended) regular = { ...regular, tendedQuarter: state.quarter };
    const { mood } = readMarket(state, world, index, regular.tendedQuarter);
    if (mood !== regular.mood) {
      const heardAt = known?.bubbleQuarter ?? null;
      const quiet =
        heardAt === null || state.quarter - heardAt >= settings.bubble.countryGapQuarters;
      // Meeting someone is not news, and neither is nothing happening.
      if (!met && mood !== "steady" && quiet) {
        const fans = state.countries[index]?.fans[PLAYER_INDEX];
        changed.push({ countryId: country.id, fans: (fans?.casual ?? 0) + (fans?.hardcore ?? 0) });
      }
      regular = { ...regular, mood, moodQuarter: state.quarter };
    }
    regulars[at] = regular;
  });
  const last = state.fanVoices.bubble;
  let bubble = last;
  if (last === null || state.quarter - last.quarter >= settings.bubble.gapQuarters) {
    const loudest = changed.sort((a, b) => b.fans - a.fans)[0];
    if (loudest) {
      bubble = { countryId: loudest.countryId, quarter: state.quarter };
      const at = regulars.findIndex((regular) => regular.countryId === loudest.countryId);
      const regular = regulars[at];
      if (regular) regulars[at] = { ...regular, bubbleQuarter: state.quarter };
    }
  }
  return { ...state, fanVoices: { rng: saveRng(rng), regulars, bubble } };
}

/** A regular as the UI shows them. The words are the locale file's: `stands.lines.<job>.<mood>`. */
export interface FanVoiceSnapshot extends FanReading {
  countryId: string;
  name: string;
  job: string;
  place: string;
  age: number;
  sinceYear: number;
  /** Which of the job's lines for this mood; it changes when the mood does. */
  line: number;
  /** Speaks on the map this turn. */
  bubble: boolean;
}

export function fanVoicesSnapshot(state: GameState, world: World): FanVoiceSnapshot[] {
  const { regulars, bubble } = state.fanVoices;
  const { linesPerMood } = world.config.fanVoices;
  return regulars.flatMap((regular) => {
    const index = world.countries.findIndex((country) => country.id === regular.countryId);
    if (!hasVoice(state, world, index)) return [];
    return {
      ...readMarket(state, world, index, regular.tendedQuarter),
      countryId: regular.countryId,
      name: regular.name,
      job: regular.job,
      place: regular.place,
      age: ageOf(regular, state.quarter),
      sinceYear: yearOfQuarter(regular.metQuarter, world.config),
      line: (index + regular.moodQuarter) % linesPerMood,
      bubble: bubble?.countryId === regular.countryId && bubble.quarter === state.quarter,
    };
  });
}

/** Every way the fans' state is invalid (invariants.ts). */
export function fanVoiceProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const regular of state.fanVoices.regulars) {
    const where = `the regular in "${regular.countryId}"`;
    if (seen.has(regular.countryId)) problems.push(`${where} is not the only one`);
    seen.add(regular.countryId);
    if (!world.countries.some((country) => country.id === regular.countryId))
      problems.push(`${where} is in an unknown country`);
    if (!world.config.fanVoices.jobs.includes(regular.job))
      problems.push(`${where} has an unknown job "${regular.job}"`);
    if (Math.max(regular.metQuarter, regular.tendedQuarter, regular.moodQuarter) > state.quarter)
      problems.push(`${where} is ahead of time`);
  }
  return problems;
}
