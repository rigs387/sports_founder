import type { ChampionshipDraw, ChampionshipMatch } from "../../../sim";

// What a World Championship's round has to tell (GDD v1.58), read from the matches on record. Pure:
// the words are the screen's.

/** A played stage: all the groups, or one round of the knockout. */
export interface Stage {
  /** The knockout round's matches; empty for the groups. */
  matches: ChampionshipMatch[];
  groups: boolean;
}

export function stagesOf(draw: ChampionshipDraw): Stage[] {
  const groups = draw.groups.some((group) => group.matches.length > 0);
  return [
    ...(groups ? [{ matches: [], groups: true }] : []),
    ...draw.rounds.map((matches) => ({ matches, groups: false })),
  ];
}

/** The name of a stage by how many matches it has; the groups have their own. */
export type StageName = "groups" | "first" | "thirtyTwo" | "sixteen" | "quarter" | "semi" | "final";

export function roundName(matches: number, teams: number): StageName {
  if (matches === 1) return "final";
  if (matches === 2) return "semi";
  if (matches === 4) return "quarter";
  if (matches * 2 === teams) return "first";
  return matches === 8 ? "sixteen" : "thirtyTwo";
}

/** Every stage's name, played or not, in order. */
export function stageNames(draw: ChampionshipDraw): StageName[] {
  const names: StageName[] = draw.groups.length > 0 ? ["groups"] : [];
  const entering = draw.groups.length > 0 ? draw.groups.length * 2 : draw.teams.length;
  // After groups, a knockout's opening round is known by its size.
  const teams = draw.groups.length > 0 ? 0 : draw.teams.length;
  for (let matches = entering / 2; matches >= 1; matches /= 2)
    names.push(roundName(matches, teams));
  return names;
}

export const seedOf = (draw: ChampionshipDraw, countryId: string) =>
  draw.teams.find((team) => team.countryId === countryId)?.seed ?? 0;

export const loserOf = (match: ChampionshipMatch) => (match.winner === match.a ? match.b : match.a);

/** The winner's score, then the loser's. */
export const scoreOf = ({ score: [a, b] }: ChampionshipMatch): [number, number] =>
  a > b ? [a, b] : [b, a];

export type StageStory =
  | { kind: "favoriteOut" | "upset"; winner: string; loser: string; score: [number, number] }
  | { kind: "groupFavoriteOut" | "groupUpset"; loser: string }
  | { kind: "calm" };

/** A stage's headline: the favorites out, else its biggest upset, else that nothing much fell. */
export function storyOf(draw: ChampionshipDraw, stage: Stage): StageStory {
  if (stage.groups) {
    const through = new Set(draw.groups.flatMap((group) => group.through));
    // The best seed of each group is expected through: the best of those who are not is the story.
    const out = draw.teams.find(
      (team) => team.seed <= draw.groups.length && !through.has(team.countryId),
    );
    if (!out) return { kind: "calm" };
    return { kind: out.seed === 1 ? "groupFavoriteOut" : "groupUpset", loser: out.countryId };
  }
  const gap = (match: ChampionshipMatch) =>
    seedOf(draw, match.winner) - seedOf(draw, loserOf(match));
  const top = stage.matches.find((match) => seedOf(draw, loserOf(match)) === 1);
  const match = top ?? [...stage.matches].sort((x, y) => gap(y) - gap(x))[0];
  if (!match || (!top && match.kind !== "upset")) return { kind: "calm" };
  return {
    kind: top ? "favoriteOut" : "upset",
    winner: match.winner,
    loser: loserOf(match),
    score: scoreOf(match),
  };
}

/** How a country did in a stage: still in, out to an opponent, out in its group, or not there. */
export type Fate =
  | { kind: "through" }
  | { kind: "out"; to: string; score: [number, number] }
  | { kind: "outInGroup" }
  | null;

export function fateOf(draw: ChampionshipDraw, stage: Stage, countryId: string): Fate {
  if (stage.groups) {
    const group = draw.groups.find((entry) => entry.teams.includes(countryId));
    if (!group) return null;
    return { kind: group.through.includes(countryId) ? "through" : "outInGroup" };
  }
  const match = stage.matches.find((entry) => entry.a === countryId || entry.b === countryId);
  if (!match) return null;
  return match.winner === countryId
    ? { kind: "through" }
    : { kind: "out", to: match.winner, score: scoreOf(match) };
}

/** The match a stage had in prime time, if any. */
export const primeOf = (draw: ChampionshipDraw, stage: Stage) =>
  (stage.groups ? draw.groups.flatMap((group) => group.matches) : stage.matches).find(
    (match) => match.primeTime !== null,
  ) ?? null;
