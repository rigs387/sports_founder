import type { LifeStoryKind } from "../content";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { runningCostPerQuarter } from "./leagues";
import { createRngState } from "./rng";
import type {
  GameState,
  LeagueTierId,
  LifeStoriesState,
  LifeStory,
  LifeStoryEffect,
  LifeStoryFacts,
  World,
} from "./types";

// Personal stories (GDD v1.49, tech plan 2.40 step 6): people already in the game, followed for
// years. A story starts from recorded facts (story-turns.ts), asks for one choice, comes back years
// later as that choice made it, and ends. Coming back helps or hurts in one country: a rival's
// reversal there starts, grows or shrinks, better young players come from there, or the flagship
// wins more casual fans there. This file holds the state and what the rest of the simulation reads;
// each effect is read where it bites. Every number is config (`lifeStories`).

/** Distinguishes the stories' random stream from every other. */
const STORIES_STREAM = 0x51f0_9c27;

/** No story yet (older saves too). */
export function newLifeStories(seed: number): LifeStoriesState {
  return {
    rng: createRngState((seed ^ STORIES_STREAM) >>> 0),
    nextId: 1,
    running: [],
    finished: [],
  };
}

/** Every story: the finished, then the running, each oldest first. */
export function allStories(state: Pick<GameState, "lifeStories">): LifeStory[] {
  return [...state.lifeStories.finished, ...state.lifeStories.running];
}

/** What keeping one director on without the title costs a league of this tier a quarter. */
export function keepingCost(
  state: Pick<GameState, "growthNodes" | "growth">,
  world: World,
  index: number,
  tier: LeagueTierId,
): number {
  return (
    world.config.lifeStories.director.keptSalary *
    world.config.directors.salaryShare[tier] *
    runningCostPerQuarter(world, index, tier, state)
  );
}

/** What a league pays a quarter for directors kept on: from the choice until the story ends. */
export function keptOnSalary(
  state: Pick<GameState, "lifeStories" | "growthNodes" | "growth">,
  world: World,
  index: number,
  tier: LeagueTierId,
): number {
  const countryId = world.countries[index]?.id;
  const kept = state.lifeStories.running.filter(
    (s) => s.kind === "director" && s.choice === "kept" && s.countryId === countryId,
  ).length;
  return kept === 0 ? 0 : kept * keepingCost(state, world, index, tier);
}

/** On the flagship's gate in a season whose opening day a teenager runs. */
export function openingDayGate(
  state: Pick<GameState, "lifeStories">,
  world: World,
  season: number,
): number {
  return allStories(state).some(
    (s) =>
      s.openingSeason !== null &&
      season >= s.openingSeason &&
      season < s.openingSeason + s.openingDays,
  )
    ? 1 - world.config.lifeStories.heir.openingDayGate
    : 1;
}

const isAtWork = (
  s: LifeStory,
  quarter: number,
  countryId: string,
  effect: LifeStoryEffect,
): boolean =>
  s.effect === effect &&
  s.countryId === countryId &&
  s.effectUntil !== null &&
  quarter < s.effectUntil;

/** Whether a story's lasting effect of this kind is at work in a country now. */
function atWork(
  state: Pick<GameState, "lifeStories" | "quarter">,
  countryId: string,
  effect: LifeStoryEffect,
): boolean {
  return allStories(state).some((s) => isAtWork(s, state.quarter, countryId, effect));
}

/**
 * On a rival's countermoves against the player and its surges in a country: softer where someone
 * kept close tells the player its plans, stronger where someone passed over speaks for it.
 */
export function rivalPush(
  state: Pick<GameState, "lifeStories" | "quarter">,
  countryId: string,
  sportId: string | null,
): number {
  return allStories(state).reduce(
    (push, s) =>
      s.push !== null &&
      s.countryId === countryId &&
      s.sportId === sportId &&
      s.effectUntil !== null &&
      state.quarter < s.effectUntil
        ? push * s.push
        : push,
    1,
  );
}

/** Youth levels a retired star's field adds to the players drawn in a country now. */
export function fieldLevels(
  state: Pick<GameState, "lifeStories" | "quarter">,
  world: World,
  countryId: string,
): number {
  return atWork(state, countryId, "youth") ? world.config.lifeStories.lateBloomer.fieldLevels : 0;
}

/** On the player's casual conversion in a country: an heir who grew up in the job, or a fan helped. */
export function storyCasual(
  state: Pick<GameState, "lifeStories" | "quarter">,
  world: World,
  countryId: string,
): number {
  const { heir, fan } = world.config.lifeStories;
  return allStories(state).reduce(
    (most, s) =>
      isAtWork(s, state.quarter, countryId, "fans")
        ? Math.max(most, (s.kind === "fan" ? fan : heir).casualConversion)
        : most,
    1,
  );
}

/** A story as the UI tells it: its chapters' years, its facts, the choice and what came of it. */
export interface LifeStorySnapshot {
  id: number;
  kind: LifeStoryKind;
  name: string;
  countryId: string;
  /** The rival sport in it. */
  sportId: string;
  choice: LifeStory["choice"];
  /** Turned the first offer down (GDD v1.61). */
  turnedDown: boolean;
  beganYear: number;
  decidedYear: number;
  returnedYear: number | null;
  endedYear: number | null;
  effect: LifeStoryEffect | null;
  /** How much softer or stronger the rival's pushes are, as a share. */
  share: number;
  /** The year an effect that lasts for years stops. */
  effectUntilYear: number | null;
  facts: Omit<LifeStoryFacts, "child">;
  /** What keeping a director on costs the league a year now, in the simulation's cash. */
  keepingCostPerYear: number;
}

export function lifeStoriesSnapshot(state: GameState, world: World): LifeStorySnapshot[] {
  const year = (quarter: number) => yearOfQuarter(quarter, world.config);
  const orNull = (quarter: number | null) => (quarter === null ? null : year(quarter));
  return allStories(state).map((story) => {
    const index = world.countries.findIndex((country) => country.id === story.countryId);
    const tier = state.countries[index]?.league?.tier;
    const { child: _child, ...facts } = story.facts;
    return {
      id: story.id,
      kind: story.kind,
      name: story.name,
      countryId: story.countryId,
      sportId: story.sportId,
      choice: story.choice,
      turnedDown: story.again !== null,
      beganYear: year(story.beganQuarter),
      decidedYear: year(story.decidedQuarter),
      returnedYear: orNull(story.returnedQuarter),
      endedYear: orNull(story.endedQuarter),
      effect: story.effect,
      share: story.push === null ? 0 : Math.abs(story.push - 1),
      effectUntilYear: orNull(story.effectUntil),
      facts,
      keepingCostPerYear:
        story.kind === "director" && tier
          ? QUARTERS_PER_YEAR * keepingCost(state, world, index, tier)
          : 0,
    };
  });
}

/** Every way the stories' state is invalid (invariants.ts). */
export function lifeStoryProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const { running, finished, nextId } = state.lifeStories;
  const ids = new Set<number>();
  for (const story of [...finished, ...running]) {
    const where = `life story ${story.id}`;
    if (ids.has(story.id) || story.id >= nextId) problems.push(`${where} has a wrong id`);
    ids.add(story.id);
    if (!world.countries.some((country) => country.id === story.countryId))
      problems.push(`${where} is in unknown country "${story.countryId}"`);
    if (!state.sports.some((sport) => sport.kind === "rival" && sport.id === story.sportId))
      problems.push(`${where}: "${story.sportId}" is not a rival sport`);
    if (story.beganQuarter > story.decidedQuarter || story.decidedQuarter > state.quarter)
      problems.push(`${where} has chapters out of order`);
    if ((story.returnedQuarter !== null) !== (story.effect !== null))
      problems.push(`${where} must have an effect once it comes back, and only then`);
  }
  if (finished.some((s) => s.endedQuarter === null) || running.some((s) => s.endedQuarter !== null))
    problems.push("a life story is on the wrong list");
  return problems;
}
