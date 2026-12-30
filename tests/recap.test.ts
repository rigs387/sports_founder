import { describe, expect, it } from "vitest";
import {
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  newRecap,
  PLAYER_INDEX,
  type RecapMark,
  serializeSave,
  snapshot,
  startReversal,
  updateRecap,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// The turn recap's facts (GDD v1.51, build plan 2.42 step 1): which marks a turn gets, their order
// and limit, the repeat rule across a save, and that nothing reads them. Forced facts, one anchor.

const { maxMarks, repeatQuarters } = world.config.recap;
const soccer = world.rivals.findIndex((rival) => rival.id === "soccer") + 1;

/** A campaign a few years in, its recap up to date and nothing waiting to be told. */
function base(): GameState {
  const start = createCampaign(world, setupFor(3, "brazil"));
  // Argentina's other sports hold a tenth of their fans, so there is room for the player's.
  const room = countryIndex(world, "argentina");
  const countries = start.countries.map((country, i) =>
    i === room
      ? {
          ...country,
          fans: country.fans.map((f) => ({
            ...f,
            casual: Math.round(f.casual / 10),
            hardcore: Math.round(f.hardcore / 10),
          })),
        }
      : country,
  );
  const state = { ...start, countries, turn: 41, quarter: 40 };
  return { ...state, recap: newRecap(state, world) };
}
/** The player's fans in a country set to shares of its people. */
const withShare = (state: GameState, id: string, casual: number, hardcore = 0): GameState => {
  const index = countryIndex(world, id);
  const people = world.countries[index]?.population ?? 0;
  return {
    ...state,
    countries: state.countries.map((country, i) =>
      i === index
        ? {
            ...country,
            fans: country.fans.map((fans, s) =>
              s === PLAYER_INDEX
                ? {
                    ...fans,
                    casual: Math.round(people * casual),
                    hardcore: Math.round(people * hardcore),
                  }
                : fans,
            ),
          }
        : country,
    ),
  };
};
const later = (state: GameState, quarters: number): GameState => ({
  ...state,
  turn: state.turn + quarters,
  quarter: state.quarter + quarters,
});
const recapOf = (state: GameState) => {
  const { last } = state.recap;
  if (!last) throw new Error("No recap");
  return last;
};
const kinds = (marks: RecapMark[]) => marks.map((m) => [m.kind, m.countryId, m.reason]);
const promoted = (state: GameState, ids: string[]): GameState => ({
  ...state,
  landmarks: [
    ...state.landmarks,
    ...ids.map((countryId) => ({
      kind: "leaguePromoted" as const,
      turn: state.turn,
      quarter: state.quarter,
      countryId,
      from: "amateur" as const,
      to: "semi-pro" as const,
    })),
  ],
});

describe("turn recap", () => {
  it("has nothing to tell before the first turn, nor on a turn where nothing crossed a line", () => {
    const state = createCampaign(world, setupFor(3, "brazil"));
    expect(snapshot(state, world).recap).toBeNull();
    expect(recapOf(updateRecap(base(), world))).toMatchObject({
      quarter: 40,
      fansChange: 0,
      marks: [],
      hidden: 0,
    });
  });

  it("marks a new #1 with both sports, for the player and for a rival", () => {
    const top = updateRecap(withShare(base(), "argentina", 0.2, 0.6), world);
    expect(recapOf(top).marks).toEqual([
      {
        kind: "leader",
        countryId: "argentina",
        reason: "leaderChanged",
        fromId: "soccer",
        toId: "player",
        tier: null,
        eventId: null,
      },
    ]);
    expect(recapOf(top).counts).toMatchObject({ taken: 1, rivalLeads: 0 });
    expect(recapOf(top).fansChange).toBeGreaterThan(0);
    const lost = updateRecap(later(withShare(top, "argentina", 0.02), repeatQuarters + 1), world);
    // Soccer is back on top, and the player fell a fandom level: two marks, lost ground first.
    expect(kinds(recapOf(lost).marks)).toEqual([
      ["ground", "argentina", "levelLost"],
      ["leader", "argentina", "leaderChanged"],
    ]);
    expect(recapOf(lost).counts).toMatchObject({ ground: 1, taken: 0, rivalLeads: 1 });
  });

  it("does not call a few fans drifting away lost ground", () => {
    const few = updateRecap(withShare(base(), "peru", 0.0005), world);
    expect(recapOf(updateRecap(withShare(few, "peru", 0), world)).marks).toEqual([]);
    const real = updateRecap(withShare(base(), "peru", 0.005), world);
    expect(kinds(recapOf(updateRecap(withShare(real, "peru", 0), world)).marks)).toEqual([
      ["ground", "peru", "levelLost"],
    ]);
  });

  it("holds back a repeat inside the window, across a save", () => {
    const top = updateRecap(withShare(base(), "argentina", 0.2, 0.6), world);
    const saved = deserializeSave(serializeSave(top), world);
    expect(saved.recap).toEqual(top.recap);
    expect(serializeSave(saved)).toBe(serializeSave(top));
    const back = updateRecap(later(withShare(saved, "argentina", 0.02), repeatQuarters), world);
    expect(recapOf(back).counts).toMatchObject({ taken: 0, rivalLeads: 0 });
    expect(back.recap.leaders[countryIndex(world, "argentina")]).toBe(world.rivals[soccer - 1]?.id);
  });

  it("puts lost ground first and counts what is over the limit", () => {
    const ids = world.countries.slice(0, maxMarks + 5).map((country) => country.id);
    const hit = startReversal(promoted(base(), ids), world, {
      causeId: "hot-summers",
      sportId: null,
      countryId: "chile",
    });
    const recap = recapOf(updateRecap(hit, world));
    expect(recap.marks).toHaveLength(maxMarks);
    expect(recap.marks[0]).toMatchObject({ kind: "ground", countryId: "chile" });
    expect(recap.counts).toMatchObject({ ground: 1, league: ids.length });
    expect(recap.hidden).toBe(ids.length + 1 - maxMarks);
    // Told once: the next recap starts after these landmarks.
    expect(recapOf(updateRecap(updateRecap(hit, world), world)).marks).toEqual([]);
  });

  it("names the league's new tier and the card that tells a first following", () => {
    const state = promoted(base(), ["chile", "chile"]);
    const event = {
      ...state.events.pending[0],
      id: 900,
      templateId: "first-following",
      countryId: "peru",
      turn: state.turn,
      quarter: state.quarter,
    } as GameState["events"]["pending"][number];
    const recap = recapOf(
      updateRecap({ ...state, events: { ...state.events, pending: [event] } }, world),
    );
    expect(recap.marks.map((m) => [m.kind, m.countryId, m.tier, m.eventId])).toEqual([
      ["following", "peru", null, 900],
      ["league", "chile", "semi-pro", null],
    ]);
  });

  it("starts an older save with nothing to tell, and changes no fan number", () => {
    let state = createCampaign(world, setupFor(3, "brazil"));
    let other = state;
    const quiet = withConfig(world, (config) => {
      config.recap.maxMarks = 1;
      config.recap.repeatQuarters = 0;
    });
    for (let turn = 0; turn < 12; turn += 1) {
      state = endTurn(state, world);
      other = endTurn({ ...other, recap: newRecap(other, quiet) }, quiet);
    }
    const { recap, ...rest } = state;
    const { recap: _, ...otherRest } = other;
    expect(rest).toEqual(otherRest);
    expect(recap.last?.quarter).toBe(state.quarter);
    const file = JSON.parse(serializeSave(state));
    delete file.state.recap;
    const old = deserializeSave(JSON.stringify(file), world);
    expect(old.recap).toEqual({ ...newRecap(state, world), last: null });
  });
});
