import { allStarStories, type GameState } from "../sim";

// The flagship's stars in one campaign (GDD v1.59, build plan 2.51): how they came and went, and
// what came of their stories. Recorded on CampaignResult.starStories.

export interface StarTally {
  stars: number;
  seasons: number;
  movedClub: number;
  wentAbroad: number;
  /** Each story as "kind answer outcome". */
  stories: string[];
}

export function starTally(state: GameState): StarTally {
  const count = (kind: string) => state.landmarks.filter((l) => l.kind === kind).length;
  const stories = allStarStories(state);
  return {
    stars: state.flagship.players.filter((p) => p.starSince !== null).length,
    seasons: state.flagship.seasons.length,
    movedClub: count("starMoved"),
    // A backed star's leaving is their contract story's ending, not a landmark of its own.
    wentAbroad: state.flagship.players.filter((p) => p.starSince !== null && p.leftFor).length,
    stories: stories.map((s) => `${s.kind} ${s.answer ?? "asked"} ${s.outcome ?? "running"}`),
  };
}

export function starsLine(tallies: readonly StarTally[]): string {
  const sum = (read: (t: StarTally) => number) => tallies.reduce((n, t) => n + read(t), 0);
  const counts = new Map<string, number>();
  for (const story of tallies.flatMap((t) => t.stories))
    counts.set(story, (counts.get(story) ?? 0) + 1);
  const told = [...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`);
  return `Star stories: ${sum((t) => t.stars)} stars in ${sum((t) => t.seasons)} seasons, ${sum((t) => t.movedClub)} changed clubs and ${sum((t) => t.wentAbroad)} signed abroad when a contract ended; ${told.join(", ") || "no stories"}`;
}
