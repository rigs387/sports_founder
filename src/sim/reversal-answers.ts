import { type AxisId, GENOME_AXES, type ReversalAnswerKind, type ReversalCause } from "../content";
import { betweenSeasons, QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import type { EventRecord } from "./events-state";
import { fundPrice } from "./federation";
import { seatStars } from "./flagship";
import {
  answerSaves,
  focusHeld,
  focusQuarters,
  heldRuleYears,
  openingMonthAway,
  pacedCurve,
  playersAway,
  reversalLength,
} from "./reversals";
import { amendedThisYear, amendRule, backlashTotal } from "./rules";
import type { GameState, Reversal, World } from "./types";

// Answering a reversal (GDD v1.49, tech plan 2.40 step 3; every number in config
// `reversals.answers`). Each cause's card offers two answers that cost attention and one paid by
// the federation fund, plus letting it run:
//   focus     a focus slot in the starting country, held there for focusQuarters
//   flagship  the flagship opens its next season there: a cut in that season's gate, and some of
//             the seat's hardcore fans turn casual as it starts
//   rule      this year's rule change, one step on the cause's first rule that can move, at once,
//             with the usual purist backlash
//   players   the biggest star spends the flagship's next season there: their club plays without
//             them
//   money     the card's quarters of the federation fund's income
// Attention can be on config attentionAtOnce reversals at a time, for as long as its answer is in
// force; money has no such limit. An answer takes a share off the reversal's strength everywhere it runs (reversals.ts). Stepping
// in at the turning point costs lateCost times as much. An answer given at the start lasts to the
// turning point: keeping it going takes the same again, and pulling out (the default) brings the
// strength back.

/** Why an answer cannot be given now. */
export type ReversalAnswerBlocker =
  | "reversalOver"
  | "focusHeld"
  | "flagshipHome"
  /** Attention is already on another reversal (config `attentionAtOnce`). */
  | "attentionBusy"
  | "flagshipAway"
  | "noStar"
  | "ruleUsed"
  | "noRule";

/** The season the flagship plays next: between seasons the one coming, else the one after this. */
export function nextSeason(state: Pick<GameState, "flagship">): number {
  return state.flagship.season + (betweenSeasons(state) ? 0 : 1);
}

/** How many times its early price an answer costs now. */
function answerScale(world: World, late: boolean): number {
  return late ? world.config.reversals.answers.lateCost : 1;
}

/** The running reversal an event tells, or null once it is over. */
export function toldReversal(
  state: Pick<GameState, "reversals">,
  event: Pick<EventRecord, "facts">,
): Reversal | null {
  const id = event.facts.reversal?.reversalId;
  return state.reversals.running.find((r) => r.id === id) ?? null;
}

/** The slot a focus answer takes: the country's own, an empty one, else the last one not held. */
export function answerSlot(state: GameState, world: World, countryId: string): number {
  const own = state.focus.indexOf(countryId);
  if (own >= 0) return own;
  const empty = state.focus.indexOf(null);
  if (empty >= 0) return empty;
  for (let slot = state.focus.length - 1; slot >= 0; slot -= 1)
    if (!focusHeld(state, world, state.focus[slot] ?? null)) return slot;
  return -1;
}

/** The stars an answer sends: the most influential backed star first, then the longest a star. */
export function answerStars(state: GameState, world: World, late: boolean): number[] {
  const away = new Set(playersAway(state, world, nextSeason(state)));
  return seatStars(state.flagship)
    .filter((star) => !away.has(star.id) && !star.finalSeason)
    .sort(
      (a, b) =>
        (b.backing?.influence ?? -1) - (a.backing?.influence ?? -1) ||
        (a.starSince ?? 0) - (b.starSince ?? 0) ||
        a.id - b.id,
    )
    .slice(0, answerScale(world, late))
    .map((star) => star.id);
}

/** The rule change a cause asks for now: one step on the first of its rules that can move. */
export function answerRule(
  state: Pick<GameState, "genome">,
  world: World,
  causeId: string,
): { axis: AxisId; from: string; to: string } | null {
  for (const want of world.config.reversals.answers.rules[causeId as ReversalCause] ?? []) {
    const options = GENOME_AXES[want.axis].options as readonly string[];
    const from = state.genome[want.axis];
    const to = options[options.indexOf(from) + (want.toward === "first" ? -1 : 1)];
    if (to !== undefined) return { axis: want.axis, from, to };
  }
  return null;
}

/**
 * The money answer's price: quarters of the federation fund's own income, wherever it started.
 * League running costs level off while the fund's income grows, so they priced it at pocket change.
 */
export function answerPrice(
  state: GameState,
  world: World,
  quarters: number,
  late: boolean,
): number {
  return fundPrice(state, world, quarters * answerScale(world, late));
}

/** The other reversals that an answer of attention, not money, is in force for. */
function attentionElsewhere(state: GameState, reversalId: number): number {
  return state.reversals.running.filter(
    ({ id, answer }) =>
      id !== reversalId && answer !== null && answer.kind !== "money" && answer.pulledOut === null,
  ).length;
}

/** Why an answer cannot be given now, or null when it can. Money is checked by its price. */
export function answerBlocker(
  state: GameState,
  world: World,
  reversal: Reversal | null,
  kind: ReversalAnswerKind,
  late: boolean,
  /** Whether it gives the running answer once more. */
  renew = false,
): ReversalAnswerBlocker | null {
  if (!reversal || (reversal.answer !== null) !== renew) return "reversalOver";
  const { answers } = world.config.reversals;
  if (kind !== "money" && attentionElsewhere(state, reversal.id) >= answers.attentionAtOnce)
    return "attentionBusy";
  switch (kind) {
    case "money":
      return null;
    case "focus":
      return answerSlot(state, world, reversal.countryId) < 0 ? "focusHeld" : null;
    case "flagship": {
      if (state.flagship.countryId === reversal.countryId) return "flagshipHome";
      const first = nextSeason(state);
      for (let i = 0; i < answerScale(world, late); i += 1)
        if (openingMonthAway(state, world, first + i)) return "flagshipAway";
      return null;
    }
    case "players":
      return answerStars(state, world, late).length < answerScale(world, late) ? "noStar" : null;
    case "rule":
      if (amendedThisYear(state, world)) return "ruleUsed";
      return answerRule(state, world, reversal.causeId) === null ? "noRule" : null;
  }
}

/** Gives the answer (checked by the caller): the commitment starts and the strength falls. */
export function answerReversal(
  state: GameState,
  world: World,
  reversalId: number,
  kind: ReversalAnswerKind,
  late: boolean,
): GameState {
  const reversal = state.reversals.running.find((r) => r.id === reversalId);
  if (!reversal) return state;
  let next = state;
  if (kind === "focus") {
    const focus = [...state.focus];
    focus[answerSlot(state, world, reversal.countryId)] = reversal.countryId;
    next = { ...next, focus };
  }
  if (kind === "rule") {
    const change = answerRule(state, world, reversal.causeId);
    if (change) next = amendRule(next, world, change.axis, change.to);
  }
  // Key order follows the save schema, so a loaded state re-serializes identically.
  const answer = {
    kind,
    quarter: state.quarter,
    late,
    season: kind === "flagship" || kind === "players" ? nextSeason(state) : null,
    playerIds: kind === "players" ? answerStars(state, world, late) : [],
    pulledOut: null,
  };
  return withReversal(next, { ...reversal, answer });
}

/**
 * Lets an answer go at the turning point, by hand or because its card was left alone (the default,
 * which has no effect of its own): whatever it still holds is free again, and the losses resume.
 */
export function pullOut(state: GameState, event: Pick<EventRecord, "facts">): GameState {
  const reversal = toldReversal(state, event);
  if (!reversal?.answer) return state;
  const answer = { ...reversal.answer, pulledOut: state.quarter };
  return withReversal(state, { ...reversal, answer });
}

/** The quarters of fund income a cause's money answer costs at its start. */
export function moneyQuarters(world: World, causeId: string): number {
  const card = world.events.cards.find((c) => c.reversal === causeId);
  return card?.choices.find((c) => c.id === "money")?.quarters ?? 0;
}

function withReversal(state: GameState, reversal: Reversal): GameState {
  const running = state.reversals.running.map((r) => (r.id === reversal.id ? reversal : r));
  return { ...state, reversals: { ...state.reversals, running } };
}

/** The share an answer to a pending card would take off its reversal (bots). */
export function answerShare(world: World, kind: ReversalAnswerKind, late: boolean): number {
  const answer = { kind, late, quarter: 0, season: null, playerIds: [], pulledOut: null };
  return answerSaves(answer, world.config);
}

/** What each answer on a reversal's card would commit now, for the card. */
export interface ReversalTerms {
  late: boolean;
  /** What stepping in late costs against now, and the years until then and until it is over. */
  lateCost: number;
  yearsToTurn: number;
  yearsToEnd: number;
  /** Years a focus answer holds its slot, and the country the slot leaves (null: none). */
  focusYears: number;
  focusLeaves: string | null;
  /** The seasons a flagship answer opens abroad, and what each costs at the seat. */
  openings: number;
  gateCut: number;
  hardcoreLoss: number;
  starIds: number[];
  rule: { axis: AxisId; from: string; to: string; demoted: number } | null;
}

export function reversalTerms(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts">,
): ReversalTerms | null {
  const told = event.facts.reversal;
  const reversal = toldReversal(state, event);
  if (!told || !reversal || told.chapter === "spread" || told.chapter === "ended") return null;
  const late = told.chapter === "late";
  const held = state.focus[answerSlot(state, world, reversal.countryId)] ?? null;
  const rule = answerRule(state, world, reversal.causeId);
  const { answers } = world.config.reversals;
  const curve = pacedCurve(world.config, reversal.pace);
  const elapsed = state.quarter - reversal.startQuarter;
  return {
    late,
    lateCost: answers.lateCost,
    yearsToTurn: Math.max(0, curve.buildQuarters - elapsed) / QUARTERS_PER_YEAR,
    yearsToEnd:
      Math.max(0, reversalLength(world.config, reversal.pace) - elapsed) / QUARTERS_PER_YEAR,
    focusYears:
      (focusQuarters(world.config, reversal.pace) * answerScale(world, late)) / QUARTERS_PER_YEAR,
    focusLeaves: held === reversal.countryId ? null : held,
    openings: answerScale(world, late),
    ...answers.openingMonth,
    starIds: answerStars(state, world, late),
    rule: rule && { ...rule, demoted: backlashTotal(state, world, rule.axis, rule.to) },
  };
}

/** Every way the answers given disagree with the state (invariants.ts). */
export function answerProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  for (const { id, startQuarter, answer } of state.reversals.running) {
    if (!answer) continue;
    const where = `reversal ${id}'s answer`;
    if (answer.quarter < startQuarter || answer.quarter > state.quarter)
      problems.push(`${where}: given at an impossible quarter ${answer.quarter}`);
    if (answer.pulledOut !== null && answer.pulledOut < answer.quarter)
      problems.push(`${where}: pulled out before it was given`);
    if ((answer.season !== null) !== (answer.kind === "flagship" || answer.kind === "players"))
      problems.push(`${where}: a season on the wrong kind`);
    if (answer.playerIds.length > 0 !== (answer.kind === "players"))
      problems.push(`${where}: players on the wrong kind`);
    if (answer.playerIds.some((player) => player >= state.flagship.nextPlayerId))
      problems.push(`${where}: names an unknown player`);
    const years = heldRuleYears(answer, world);
    if (
      answer.kind === "rule" &&
      !state.rules.amendments.some(
        (amendment) => amendment.year === years[0] && amendment.quarter === answer.quarter,
      )
    )
      problems.push(
        `${where}: no rule changed in ${yearOfQuarter(answer.quarter, world.config)} for it`,
      );
  }
  return problems;
}
