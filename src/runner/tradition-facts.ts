import { allTraditionStories, type GameState, hasStory } from "../sim";

// The traditions with a story in one campaign (GDD v1.60, build plan 2.52): how they came and went,
// what they brought and what their questions led to. Recorded on CampaignResult.traditionStories.

export interface TraditionTally {
  seasons: number;
  /** Each birth, return and loss as "born derby", "returned venue", "lost chant sold". */
  lives: string[];
  /** Each question as "ask answer outcome". */
  stories: string[];
  /** What each brought, in fans and cash, and the seasons it lived (gaps included). */
  brought: { type: string; fans: number; income: number; seasons: number }[];
}

export function traditionTally(state: GameState): TraditionTally {
  const lives = state.landmarks.flatMap((l) => {
    if (l.kind === "traditionBorn" && hasStory(l.type)) return [`born ${l.type}`];
    if (l.kind === "traditionReturned") return [`returned ${l.type}`];
    if (l.kind === "traditionLost" && hasStory(l.type)) return [`lost ${l.type} ${l.reason}`];
    return [];
  });
  return {
    seasons: state.flagship.seasons.length,
    lives,
    stories: allTraditionStories(state).map(
      (s) => `${s.ask} ${s.answer ?? "asked"} ${s.outcome ?? "running"}`,
    ),
    brought: state.culture.traditions
      .filter((t) => hasStory(t.type))
      .map((t) => ({
        type: t.type,
        fans: t.brought.fans,
        income: t.brought.income,
        seasons: ((t.lost?.quarter ?? state.quarter) - t.bornQuarter) / 4,
      })),
  };
}

export function traditionsLine(tallies: readonly TraditionTally[]): string {
  const counts = (lists: string[][]) => {
    const found = new Map<string, number>();
    for (const id of lists.flat()) found.set(id, (found.get(id) ?? 0) + 1);
    return [...found].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`);
  };
  const seasons = tallies.reduce((n, t) => n + t.seasons, 0);
  return `Tradition stories: ${counts(tallies.map((t) => t.lives)).join(", ") || "none"} in ${seasons} seasons; ${counts(tallies.map((t) => t.stories)).join(", ") || "no questions"}`;
}
