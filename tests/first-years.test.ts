import { describe, expect, it } from "vitest";
import {
  applyAction,
  asksSomething,
  checkAction,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  eventBlocker,
  eventSnapshots,
  type GameState,
  serializeSave,
} from "../src/sim";
import { setupFor, world } from "./helpers";

// The first years (GDD v1.54): the season as it is played, the bet on a chase, and the founder's move.

const pending = (state: GameState, id: string) =>
  eventSnapshots(state, world).find((event) => event.templateId === id);
const asks = (state: GameState) =>
  asksSomething(state, world, (id, choice) => eventBlocker(state, world, id, choice) !== null);
const seeds = [3, 7, 11, 19];
const races = ["race-runaway", "race-close", "race-trouble"];

/** Plays until `done`, answering every decision with nothing. */
function until(state: GameState, done: (state: GameState) => boolean, turns = 40): GameState {
  let next = state;
  for (let i = 0; i < turns && !done(next); i += 1) next = endTurn(next, world);
  if (!done(next)) throw new Error("never came");
  return next;
}

describe("the season's quarters", () => {
  it("bring opening day, one title race decision, the champion, then the offseason", () => {
    for (const anchor of ["brazil", "finland"]) {
      let state = createCampaign(world, setupFor(7, anchor));
      for (let year = 0; year < 3; year += 1) {
        state = endTurn(state, world);
        const opening = pending(state, "opening-day");
        expect(opening?.facts.race?.kind).toBe("opening");
        expect(opening?.facts.race?.rows[0]?.points).toBeGreaterThan(0);
        state = endTurn(state, world);
        const race = eventSnapshots(state, world).filter((event) => event.kind === "decision");
        expect(race.filter((event) => races.includes(event.templateId))).toHaveLength(1);
        // Anything that can wait, waits a quarter.
        expect(
          race.filter((e) => ["open-doors", "crowded-sidelines"].includes(e.templateId)),
        ).toEqual([]);
        state = endTurn(state, world);
        expect(pending(state, "season-champion")).toBeDefined();
        expect(state.flagship.offseason).toBe(false);
        state = endTurn(state, world);
        expect(state.flagship.offseason).toBe(true);
        expect(checkInvariants(state, world)).toEqual([]);
      }
    }
  });
});

describe("a bet on the chase", () => {
  it("is settled by the final table, for or against, and counts only then", () => {
    const outcomes = new Set<boolean>();
    for (let seed = 1; seed <= 24 && outcomes.size < 2; seed += 1) {
      let state = createCampaign(world, setupFor(seed, "brazil"));
      state = endTurn(endTurn(state, world), world);
      const card = pending(state, "race-runaway");
      if (!card) continue;
      const leader = card.facts.race?.clubId;
      const before = state.events.modifiers.length;
      const sold = applyAction(state, world, {
        type: "chooseEvent",
        eventId: card.id,
        choiceId: "sell-the-chase",
      });
      expect(sold.events.modifiers).toHaveLength(before);
      const ended = endTurn(sold, world);
      const bet = pending(ended, "chase-settled")?.facts.race?.bet;
      const top = ended.flagship.seasons.at(-1)?.standings[0]?.clubId;
      expect(bet).toEqual({ won: top !== leader, topId: top });
      const told = ended.events.pending.find((e) => e.templateId === "chase-settled");
      const factor = ended.events.modifiers.find((m) => m.eventId === told?.id)?.effect.factor ?? 1;
      expect(factor > 1).toBe(bet?.won);
      expect(pending(endTurn(ended, world), "chase-settled")).toBeUndefined();
      if (bet) outcomes.add(bet.won);
    }
    expect(outcomes.size).toBeGreaterThan(0);
  });
});

describe("the founder's move", () => {
  const first = (seed: number) =>
    until(createCampaign(world, setupFor(seed, "finland")), (s) => !!pending(s, "founders-move"));

  it("offers three true ways to spend a turn that asks nothing else", () => {
    for (const seed of seeds) {
      const state = first(seed);
      const card = pending(state, "founders-move");
      const offers = card?.facts.founder?.offers ?? [];
      expect(offers).toHaveLength(3);
      expect(card?.choices.map((c) => c.id).sort()).toEqual(
        [...offers.map((o) => o.id as string), "rest"].sort(),
      );
      expect(card?.choices.every((c) => c.cost === 0)).toBe(true);
      expect(state.events.pending.filter((e) => e.facts.race?.kind === "runaway")).toEqual([]);
      const other = world.events.cards
        .find((c) => c.id === "founders-move")
        ?.choices.find((c) => !card?.choices.some((o) => o.id === c.id));
      expect(
        checkAction(state, world, {
          type: "chooseEvent",
          eventId: card?.id ?? 0,
          choiceId: other?.id ?? "",
        }),
      ).not.toBeNull();
      expect(asks(state)).toBe(true);
    }
  });

  it("works in the offer's own country, goes on record, and some come back once, years later", () => {
    const { returning, returnYears } = world.config.founder;
    let state = createCampaign(world, setupFor(7, "finland"));
    for (let turn = 0; turn < 30 && !state.founder.moves.some((m) => m.returnQuarter); turn += 1) {
      const card = pending(state, "founders-move");
      const offer = card?.facts.founder?.offers.find((o) => returning.includes(o.id));
      if (card && offer) {
        const funds = state.federation.cash;
        state = applyAction(state, world, {
          type: "chooseEvent",
          eventId: card.id,
          choiceId: offer.id,
        });
        expect(state.federation.cash).toBe(funds);
        expect(state.events.modifiers.filter((m) => m.eventId === card.id)[0]?.countryId).toBe(
          offer.countryId,
        );
      }
      state = endTurn(state, world);
    }
    const move = state.founder.moves.find((m) => m.returnQuarter !== null);
    if (!move?.returnQuarter) throw new Error("no move that comes back");
    const years = (move.returnQuarter - move.quarter) / 4;
    expect(years).toBeGreaterThanOrEqual(returnYears.min - 0.25);
    expect(years).toBeLessThanOrEqual(returnYears.max + 0.25);
    const soon = {
      ...state,
      founder: { ...state.founder, moves: [{ ...move, returnQuarter: 1 }] },
    };
    const back = endTurn(soon, world);
    expect(pending(back, "founder-return")?.facts.founder?.offers).toEqual([move.offer]);
    expect(pending(endTurn(back, world), "founder-return")).toBeUndefined();
    expect(deserializeSave(serializeSave(back), world)).toStrictEqual(back);
  });

  it("ends for good at tier 2", () => {
    const state = first(7);
    const grown = endTurn({ ...state, ppTier: world.config.founder.untilTier }, world);
    expect(grown.founder.over).toBe(true);
    expect(pending(grown, "founders-move")).toBeUndefined();
    const fallen = { ...grown, ppTier: 1 };
    expect(pending(endTurn(fallen, world), "founders-move")).toBeUndefined();
  });
});
