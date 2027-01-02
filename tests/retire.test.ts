import { describe, expect, it } from "vitest";
import { BOT_IDS, runBot } from "../src/runner/policy";
import {
  applyAction,
  CampaignOverError,
  checkAction,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  IllegalActionError,
  serializeSave,
  snapshot,
} from "../src/sim";
import { setupFor, world } from "./helpers";

// Retiring and the retrospective (GDD v1.38): after the win the player may end the campaign; the
// retired campaign plays no more, stays loadable and looks back on its retained records.

const ANCHOR = "austria";
const played = endTurn(endTurn(createCampaign(world, setupFor(11, ANCHOR)), world), world);
/** The campaign as if it had been won on its first turn. */
const won: GameState = { ...played, win: { ...played.win, won: { turn: 1, quarter: 1 } } };

describe("retiring", () => {
  it("is illegal before the win", () => {
    expect(checkAction(played, world, { type: "retire" })).toMatch(/after the win/);
    expect(() => applyAction(played, world, { type: "retire" })).toThrow(IllegalActionError);
    expect(snapshot(played, world).canRetire).toBe(false);
    expect(snapshot(played, world).retrospective).toBeNull();
  });

  it("ends the campaign after the win: no more turns, no more actions", () => {
    expect(snapshot(won, world).canRetire).toBe(true);
    const retired = applyAction(won, world, { type: "retire" });
    expect(retired.outcome).toEqual({
      kind: "retired",
      turn: won.turn,
      quarter: won.quarter,
      countryId: ANCHOR,
    });
    expect(checkInvariants(retired, world)).toEqual([]);
    expect(() => endTurn(retired, world)).toThrow(CampaignOverError);
    expect(checkAction(retired, world, { type: "retire" })).toMatch(/ended/);
    expect(snapshot(retired, world).canRetire).toBe(false);
    // Everything but the outcome is as it was, and the family's last head has stepped down.
    expect({ ...retired, outcome: null, identity: won.identity }).toEqual(won);
    expect(retired.identity.family.heads.at(-1)?.handedOver).toBe(won.quarter);
  });

  it("stays loadable: the save round-trips with its retrospective", () => {
    const retired = applyAction(won, world, { type: "retire" });
    const loaded = deserializeSave(serializeSave(retired), world);
    expect(loaded).toEqual(retired);
    expect(snapshot(loaded, world).retrospective).toEqual(snapshot(retired, world).retrospective);
  });

  it("is never chosen by a bot", () => {
    for (const bot of BOT_IDS)
      expect(runBot(bot, won, world).actions.map((action) => action.type)).not.toContain("retire");
  });
});

describe("the retrospective", () => {
  it("has its years, and the book closes with the retirement", () => {
    const retired = applyAction(won, world, { type: "retire" });
    const view = snapshot(retired, world);
    expect(view.retrospective).toEqual({
      foundedYear: world.config.calendar.startYear,
      retiredYear: world.config.calendar.startYear + Math.floor(won.quarter / 4),
    });
    const events = view.storyBook.chapters.flatMap((chapter) => chapter.events);
    expect(events[0]).toMatchObject({ kind: "founded", facts: { countryId: ANCHOR } });
    expect(events.at(-1)).toMatchObject({
      kind: "retired",
      facts: { from: view.family.at(-1)?.name },
    });
  });
});
