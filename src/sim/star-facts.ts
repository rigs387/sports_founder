import { leagueScores, seatStars, starForm } from "./flagship";
import { createRngState } from "./rng";
import type { FlagshipState, GameState, Player, StarStoriesState, StarStory, World } from "./types";

// What the running star stories mean to the league (GDD v1.59, build plan 2.51), read where it bites;
// how they start, ask and end is src/sim/star-stories.ts.

const STAR_STORIES_STREAM = 0x51a9_5700;

export function newStarStories(seed: number): StarStoriesState {
  return {
    rng: createRngState((seed ^ STAR_STORIES_STREAM) >>> 0),
    nextId: 1,
    running: [],
    finished: [],
  };
}

/** Every star story: the finished, then the running. */
export const allStarStories = (state: Pick<GameState, "starStories">): StarStory[] => [
  ...state.starStories.finished,
  ...state.starStories.running,
];

/** Stars who turned an offer down or were told to go: they leave when their contract ends. */
export function leavingStars(state: Pick<GameState, "starStories">): Set<number> {
  return new Set(
    state.starStories.running
      .filter((s) => s.kind === "contract" && s.outcome === null && s.answer !== null)
      .map((s) => s.playerId),
  );
}

/** What a player gives in matches: less when angry about an offer, or teaching a successor. */
export function storyForm(
  state: Pick<GameState, "starStories">,
  world: World,
  playerId: number | undefined,
): number {
  const { contracts, starStories } = world.config.flagship;
  let form = 1;
  for (const story of state.starStories.running) {
    if (story.playerId !== playerId || story.outcome !== null) continue;
    if (story.kind === "contract" && story.answer === "half") form *= contracts.angryForm;
    if (story.kind === "decline" && story.answer === "teach") form *= starStories.decline.teachForm;
  }
  return form;
}

/** Whether a story holds one of the places for stories running at once. */
export const takesPlace = (story: StarStory): boolean =>
  story.outcome === null && story.answer !== "teach";

/** The scoring record of the seat's league, and how far short of it a player is; null for its holder. */
export function recordChase(
  flagship: FlagshipState,
  player: Player,
): { scores: number; record: number; holderId: number } | null {
  const total = leagueScores(flagship, flagship.countryId);
  const best = [...flagship.players]
    .filter((p) => p.id !== player.id)
    .sort((a, b) => total(b) - total(a) || a.id - b.id)[0];
  const scores = total(player);
  return best && total(best) >= scores ? { scores, record: total(best), holderId: best.id } : null;
}

/** Whether a star who has just played their final season is a good season short of the record. */
export function chasesRecord(
  state: Pick<GameState, "starStories">,
  world: World,
  flagship: FlagshipState,
  player: Player,
): boolean {
  const { starStories, stars } = world.config.flagship;
  if (player.starSince === null || !seatStars(flagship).some((p) => p.id === player.id))
    return false;
  const seasons = flagship.seasons.filter((s) => s.countryId === flagship.countryId).length + 1;
  if (seasons < stars.recordMinSeasons) return false;
  if (state.starStories.running.filter(takesPlace).length >= starStories.running) return false;
  if (allStarStories(state).some((s) => s.kind === "record" && s.playerId === player.id))
    return false;
  const chase = recordChase(flagship, player);
  const last = player.career.at(-1)?.scores ?? 0;
  return chase !== null && chase.record - chase.scores < last * starStories.record.reach;
}

/** What a rivalry the player has sold, or put on one poster, does to casual fans at the seat. */
export function rivalryLift(
  state: Pick<GameState, "starStories" | "flagship">,
  world: World,
): number {
  const { rivalry } = world.config.flagship.starStories;
  const stars = new Map(seatStars(state.flagship).map((star) => [star.id, star]));
  let lift = 1;
  for (const story of allStarStories(state)) {
    if (story.kind !== "rivalry" || (story.outcome !== null && story.outcome !== "poster"))
      continue;
    const pair = [stars.get(story.playerId), stars.get(story.otherId ?? 0)];
    if (!pair.every((p) => p && starForm(p, state.flagship, world) >= rivalry.minForm)) continue;
    if (story.stage === 2) lift *= story.answer === "calm" ? 1 : rivalry.boiling;
    else if (story.answer === "sell") lift *= rivalry.sold;
    else if (story.answer === "poster" && pair.every((p) => p?.backing)) lift *= rivalry.poster;
  }
  return lift;
}
