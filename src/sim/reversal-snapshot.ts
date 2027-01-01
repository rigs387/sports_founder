import type { ReversalAnswerKind } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import { rivalPush } from "./life-stories";
import { answerSaves, fansOf, pacedCurve, reversalLength } from "./reversals";
import { reversalStar } from "./rival-stars";
import { type GameState, PLAYER_INDEX, type Reversal, type World } from "./types";

// What the player sees of the reversals running (GDD v1.49, tech plan 2.40 step 4): a line each in
// the strip above the map, marks on the map and lines on the country card. Read-only, no rule reads
// it. Fans at risk are always a range.

export interface ReversalSnapshot {
  id: number;
  causeId: string;
  sportId: string | null;
  countryId: string;
  /** Neighbors reached, in order. */
  reached: string[];
  chapter: "growing" | "peak" | "fading";
  /** The answer in force, or null: none given, or pulled out. */
  answer: ReversalAnswerKind | null;
  /** The player's fans at risk over its life. */
  low: number;
  high: number;
  /** The once-in-a-generation star it is about (GDD v1.50 topic 3); null for other causes. */
  star: string | null;
  /** Years until it is over, rounded up. */
  yearsLeft: number;
}

/**
 * The range of the player's fans a reversal could cost, less what an answer in force saves. It
 * narrows year by year until the turning point; from there it is over the countries reached.
 */
export function reversalRisk(
  state: GameState,
  world: World,
  reversal: Reversal,
): { low: number; high: number } {
  const { risk } = world.config.reversals;
  const curve = pacedCurve(world.config, reversal.pace);
  const elapsed = state.quarter - reversal.startQuarter;
  const grown = Math.min(1, Math.max(0, elapsed / curve.buildQuarters));
  const started = state.landmarks.find(
    (landmark) => landmark.kind === "reversalStarted" && landmark.reversalId === reversal.id,
  );
  const reached = new Set([reversal.countryId, ...reversal.reached.map((r) => r.countryId)]);
  const now = state.countries.reduce(
    (sum, country) => sum + (reached.has(country.countryId) ? fansOf(country, PLAYER_INDEX) : 0),
    0,
  );
  const region =
    grown < 1 && started?.kind === "reversalStarted" && started.atStake > 0 ? started.atStake : now;
  const left = 1 - answerSaves(reversal.answer, world.config);
  // Someone's story moves what is at stake where it began (GDD v1.49, step 6).
  const home = state.countries.find((country) => country.countryId === reversal.countryId);
  const push = rivalPush(state, reversal.countryId, reversal.sportId);
  const pushed = Math.max(0, region - (1 - push) * fansOf(home, PLAYER_INDEX));
  const share = (end: "low" | "high") =>
    risk.start[end] + (risk.turning[end] - risk.start[end]) * grown;
  return {
    low: Math.round(pushed * share("low") * left),
    high: Math.round(pushed * share("high") * left),
  };
}

export function reversalsSnapshot(state: GameState, world: World): ReversalSnapshot[] {
  return state.reversals.running.map((reversal) => {
    const { buildQuarters, peakQuarters } = pacedCurve(world.config, reversal.pace);
    const elapsed = state.quarter - reversal.startQuarter;
    const { answer } = reversal;
    return {
      id: reversal.id,
      causeId: reversal.causeId,
      sportId: reversal.sportId,
      countryId: reversal.countryId,
      reached: reversal.reached.map((r) => r.countryId),
      chapter:
        elapsed < buildQuarters
          ? "growing"
          : elapsed < buildQuarters + peakQuarters
            ? "peak"
            : "fading",
      answer: answer && answer.pulledOut === null ? answer.kind : null,
      ...reversalRisk(state, world, reversal),
      star: reversalStar(state, reversal.id)?.name ?? null,
      yearsLeft: Math.max(
        1,
        Math.ceil((reversalLength(world.config, reversal.pace) - elapsed) / QUARTERS_PER_YEAR),
      ),
    };
  });
}
