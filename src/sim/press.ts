import type { SeasonStory } from "../content";
import { seasonStories } from "./season-stories";
import type { GameState, World } from "./types";

// Press (GDD v1.33, v1.55): presentation only. Every story runs on the sport's own news site, named
// on screen after the sport. Nothing here is saved or changes a number.

/**
 * The rare story the season's front page leads with (GDD v1.32, v1.33): the first of the
 * configured headline stories the season tells, or null for an ordinary title.
 */
export function leadStory(
  state: Pick<GameState, "flagship">,
  world: World,
  index: number,
): SeasonStory | null {
  const { headlineStories } = world.events.settings;
  const told = seasonStories(state.flagship.seasons, index, world);
  return headlineStories.find((story) => told.includes(story)) ?? null;
}
