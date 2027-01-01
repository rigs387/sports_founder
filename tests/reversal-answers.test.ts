import { describe, expect, it } from "vitest";
import {
  type Action,
  amendedThisYear,
  answerProblems,
  applyAction,
  checkAction,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  eventChoiceCost,
  fundIncomePerQuarter,
  type GameState,
  leagueIncomePerQuarter,
  openingMonthAway,
  type ReversalAnswer,
  type ReversalStart,
  reversalCurve,
  reversalStrength,
  rivalryShelter,
  rivalSurge,
  serializeSave,
  snapshot,
  startReversal,
  stepQuarter,
} from "../src/sim";
import { countryIndex, funded, setupFor, withConfig, world } from "./helpers";

// Answering a reversal (GDD v1.49, tech plan 2.40 step 3): the cards, what each answer takes and
// gives, and what is left at the end. One anchor, no bot; the reversal is forced on Japan.

const quiet = withConfig(world, (config) => {
  config.reversals.start.fromYear = 9999;
});
const { answers, curve, marks } = world.config.reversals;
const STAR: ReversalStart = {
  causeId: "generational-star",
  sportId: "baseball",
  countryId: "japan",
};
const SMALL: ReversalStart = {
  causeId: "ignored-small-countries",
  sportId: null,
  countryId: "japan",
};
const STREET: ReversalStart = { causeId: "street-version", sportId: null, countryId: "japan" };

/** Turn 2, with fans in Japan and the reversal's opening card on the board. */
function told(start: ReversalStart): GameState {
  const state = funded(createCampaign(quiet, setupFor(3, "brazil")));
  const japan = countryIndex(world, "japan");
  const withFans: GameState = {
    ...state,
    countries: state.countries.map((country, i) =>
      i === japan
        ? {
            ...country,
            fans: country.fans.map((fans, s) => (s === 0 ? { ...fans, casual: 20_000_000 } : fans)),
          }
        : country,
    ),
  };
  return endTurn(startReversal(withFans, quiet, start), quiet);
}

const card = (state: GameState, chapter: string) =>
  state.events.pending.find((e) => e.facts.reversal?.chapter === chapter);

function choice(state: GameState, chapter: string, choiceId: string): Action {
  return { type: "chooseEvent", eventId: card(state, chapter)?.id ?? 0, choiceId };
}

/** Steps bare quarters until the turning point's turn, then ends one turn so its card is told. */
function toTurningPoint(state: GameState): GameState {
  let current = state;
  const start = current.reversals.running[0]?.startQuarter ?? 0;
  while (current.quarter < start + curve.buildQuarters - 1) current = stepQuarter(current, quiet);
  for (let i = 0; i < 2 && !card(current, "late") && !card(current, "holding"); i += 1)
    current = endTurn(current, quiet);
  return current;
}

const answered = (
  kind: ReversalAnswer["kind"],
  late = false,
  pulledOut: number | null = null,
): ReversalAnswer => ({ kind, quarter: 0, late, season: null, playerIds: [], pulledOut });

describe("the opening card", () => {
  const state = told(STAR);

  it("gives a range, never a number, and four choices", () => {
    const event = card(state, "start");
    expect(event?.templateId).toBe("reversal-generational-star");
    expect(event?.facts.reversal?.high).toBeGreaterThan(event?.facts.reversal?.low ?? 0);
    const shown = snapshot(state, quiet).events.find((e) => e.id === event?.id);
    expect(shown?.choices.map((c) => c.id)).toEqual(["players", "focus", "money", "let-run"]);
    // A young league has no star: greyed out, with the reason.
    expect(shown?.choices[0]?.blocker).toBe("noStar");
    expect(checkInvariants(state, quiet)).toEqual([]);
  });

  it("focus: the slot moves there and is held until its term is over", () => {
    const next = applyAction(state, quiet, choice(state, "start", "focus"));
    expect(next.focus).toEqual(["japan"]);
    expect(checkAction(next, quiet, { type: "assignFocus", slot: 0, countryId: "brazil" })).toMatch(
      /held by an answer/,
    );
    const later = { ...next, quarter: next.quarter + answers.focusQuarters };
    expect(checkAction(later, quiet, { type: "assignFocus", slot: 0, countryId: "brazil" })).toBe(
      null,
    );
    expect(checkInvariants(next, quiet)).toEqual([]);
  });

  it("money: quarters of the fund's income, and nothing else is committed", () => {
    const event = card(state, "start");
    const template = world.events.cards.find((c) => c.id === event?.templateId);
    if (!event || !template) throw new Error("no card");
    const quarters = template.choices.find((c) => c.id === "money")?.quarters ?? 0;
    const cost = eventChoiceCost(state, quiet, template, event, "money");
    expect(cost).toBeCloseTo(quarters * fundIncomePerQuarter(state, quiet), 6);
    const next = applyAction(state, quiet, choice(state, "start", "money"));
    expect(next.federation.cash).toBeCloseTo(state.federation.cash - cost, 6);
    expect(next.focus).toEqual(state.focus);
  });

  it("round-trips through a save with its answer", () => {
    const next = applyAction(state, quiet, choice(state, "start", "focus"));
    const saved = serializeSave(next);
    expect(serializeSave(deserializeSave(saved, quiet))).toBe(saved);
  });
});

it("flagship: next season's gate is cut, and only that season's", () => {
  const state = told(SMALL);
  const next = applyAction(state, quiet, choice(state, "start", "flagship"));
  const season = next.reversals.running[0]?.answer?.season ?? 0;
  expect(openingMonthAway(next, quiet, season)).toBe(true);
  expect(openingMonthAway(next, quiet, season + 1)).toBe(false);
  const income = (s: GameState) =>
    leagueIncomePerQuarter(
      { ...s, flagship: { ...s.flagship, season } },
      quiet,
      countryIndex(world, "brazil"),
    );
  expect(income(next)).toBeLessThan(income(state));
});

it("rule: one step at once, using up the year's rule change", () => {
  const state = told(STREET);
  const next = applyAction(state, quiet, choice(state, "start", "rule"));
  expect(next.genome).not.toEqual(state.genome);
  expect(amendedThisYear(next, quiet)).toBe(true);
  expect(answerProblems(next, quiet)).toEqual([]);
  // The other way round: a rule already changed greys the answer out.
  const used = { ...state, rules: next.rules };
  expect(checkAction(used, quiet, choice(state, "start", "rule"))).not.toBe(null);
});

describe("what an answer takes off", () => {
  it("attention more than money, late less than early, and nothing once pulled out", () => {
    const quarter = curve.buildQuarters;
    const strength = (answer: ReversalAnswer | null) =>
      reversalStrength(
        { id: 1, ...STAR, startQuarter: 0, pace: 1, reached: [], answer },
        "japan",
        quarter,
        world.config,
      );
    const run = strength(null);
    expect(run).toBe(reversalCurve(quarter, world.config));
    expect(strength(answered("focus"))).toBeCloseTo(run * (1 - answers.saves.attention));
    expect(strength(answered("money"))).toBeCloseTo(run * (1 - answers.saves.money));
    expect(strength(answered("focus"))).toBeLessThan(strength(answered("money")));
    expect(strength(answered("focus", true))).toBeGreaterThan(strength(answered("focus")));
    expect(strength(answered("focus", false, 3))).toBe(run);
  });
});

describe("the turning point", () => {
  it("let run: the same answers at double the price", () => {
    const state = toTurningPoint(told(STAR));
    const event = card(state, "late");
    const template = world.events.cards.find((c) => c.id === event?.templateId);
    if (!event || !template) throw new Error("no card");
    const quarters = template.choices.find((c) => c.id === "money")?.quarters ?? 0;
    expect(eventChoiceCost(state, quiet, template, event, "money")).toBeCloseTo(
      quarters * answers.lateCost * fundIncomePerQuarter(state, quiet),
      6,
    );
    const next = applyAction(state, quiet, choice(state, "late", "focus"));
    expect(next.reversals.running[0]?.answer?.late).toBe(true);
  });

  it("answered: keeping on takes the same again, and the default lets go", () => {
    const start = told(STAR);
    const state = toTurningPoint(applyAction(start, quiet, choice(start, "start", "focus")));
    expect(card(state, "holding")?.facts.reversal?.answer).toBe("focus");
    const kept = applyAction(state, quiet, choice(state, "holding", "keep"));
    const answer = kept.reversals.running[0]?.answer;
    expect(answer).toMatchObject({ kind: "focus", quarter: state.quarter, late: false });
    expect(checkInvariants(kept, quiet)).toEqual([]);
    // Left alone, the card lets the answer go, like pulling out by hand.
    expect(endTurn(state, quiet).reversals.running[0]?.answer?.pulledOut).toBe(state.quarter);
    const out = applyAction(state, quiet, choice(state, "holding", "pull-out"));
    expect(out.reversals.running[0]?.answer?.pulledOut).toBe(state.quarter);
    expect(checkAction(out, quiet, { type: "assignFocus", slot: 0, countryId: "brazil" })).toBe(
      null,
    );
    expect(checkInvariants(out, quiet)).toEqual([]);
  });
});

it("gives attention to one reversal at a time, until its answer is let go", () => {
  const first = told(STAR);
  const elsewhere = (answer: ReversalAnswer | null): GameState => {
    const other = { ...first.reversals.running[0], id: 99, countryId: "spain", answer };
    const running = [...first.reversals.running, other as (typeof first.reversals.running)[0]];
    return { ...first, reversals: { ...first.reversals, running } };
  };
  const answer: ReversalAnswer = {
    kind: "flagship",
    quarter: first.quarter,
    late: false,
    season: 1,
    playerIds: [],
    pulledOut: null,
  };
  const check = (state: GameState, id: string) =>
    checkAction(state, quiet, choice(state, "start", id));
  expect(check(elsewhere(answer), "focus")).toBe("attentionBusy");
  expect(check(elsewhere(answer), "money")).toBe(null);
  for (const free of [null, { ...answer, pulledOut: first.quarter }])
    expect(check(elsewhere(free), "focus")).toBe(null);
  expect(check(elsewhere({ ...answer, kind: "money", season: null }), "focus")).toBe(null);
});

it("keeping a money answer going costs its first price again", () => {
  const start = told(STAR);
  const state = funded(toTurningPoint(applyAction(start, quiet, choice(start, "start", "money"))));
  const cash = state.federation.cash;
  const kept = applyAction(state, quiet, choice(state, "holding", "keep"));
  const template = world.events.cards.find((c) => c.reversal === STAR.causeId);
  const quarters = template?.choices.find((c) => c.id === "money")?.quarters ?? 0;
  expect(cash - kept.federation.cash).toBeCloseTo(quarters * fundIncomePerQuarter(state, quiet), 6);
});

it("the strip's range narrows, falls once answered, and marks reach the snapshot", () => {
  const start = told(STAR);
  const line = (state: GameState) => snapshot(state, quiet).reversals[0];
  const width = (state: GameState) => (line(state)?.high ?? 0) / Math.max(1, line(state)?.low ?? 0);
  expect(line(start)).toMatchObject({ countryId: "japan", chapter: "growing", answer: null });
  const later = { ...start, quarter: start.quarter + curve.buildQuarters / 2 };
  expect(width(later)).toBeLessThan(width(start));
  const paid = applyAction(start, quiet, choice(start, "start", "money"));
  expect(line(paid)?.answer).toBe("money");
  expect(line(paid)?.high).toBeLessThan(line(start)?.high ?? 0);
});

it("ends as a rivalry if answered early, a scar if let run or pulled out, else nothing", () => {
  const end = (answer: ReversalAnswer | null) => {
    const state = told(STAR);
    const running = state.reversals.running.map((r) => ({ ...r, startQuarter: -200, answer }));
    return stepQuarter({ ...state, reversals: { ...state.reversals, running } }, quiet);
  };
  const kinds = (state: GameState) => state.reversals.marks.map((mark) => mark.kind);
  const rivalry = end(answered("money"));
  expect(kinds(rivalry)).toEqual(["rivalry"]);
  expect(rivalryShelter(rivalry, quiet, "japan")).toBe(1 - marks.rivalryShelter);
  expect(kinds(end(answered("money", true)))).toEqual([]);
  expect(kinds(end(answered("money", false, 0)))).toEqual(["scar"]);
  const scar = end(null);
  expect(kinds(scar)).toEqual(["scar"]);
  // The rival keeps some of its pull there, for good.
  expect(rivalSurge(scar, quiet, "japan", "baseball").casual).toBeGreaterThan(1);
});
