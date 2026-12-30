import { describe, expect, it } from "vitest";
import { createSimWorkerApi } from "../src/renderer/src/worker/api";
import { applyAction, createCampaign, endTurn, focusCost, snapshot } from "../src/sim";
import { setupFor, withConfig, world } from "./helpers";

const funded = withConfig(world, (config) => {
  config.federation.seedQuarters = 1000;
});

describe("worker action boundary", () => {
  it("sets the dials, rejects a bad split, and invests by them in the next turn", () => {
    const api = createSimWorkerApi(funded);
    const before = api.newCampaign(setupFor(12));
    const dials = { grassroots: 100, media: 0, institutions: 0, culture: 0 };
    const action = { type: "setDials", dials } as const;
    const set = api.applyAction(action);
    expect(set.ok).toBe(true);
    expect(set.snapshot.turn).toBe(before.turn);
    expect(set.snapshot.growth.map((track) => track.dial)).toEqual([100, 0, 0, 0]);
    const bad = { type: "setDials", dials: { ...dials, media: 5 } } as const;
    expect(api.applyAction(bad)).toEqual({
      ok: false,
      reason: "illegal-action",
      snapshot: set.snapshot,
    });
    const expected = applyAction(createCampaign(funded, setupFor(12)), funded, action);
    const turned = api.endTurn();
    // The turn's small rewards are banked with it (GDD v1.51).
    const banked = applyAction(endTurn(expected, funded), funded, { type: "collectMinorMoments" });
    expect(turned).toEqual(snapshot(banked, funded));
    const units = (track: string) =>
      turned.growth.find((entry) => entry.track === track)?.units ?? 0;
    expect(units("grassroots")).toBeGreaterThan(0);
    expect(units("media")).toBe(0);
  });

  it("quotes authoritative focus costs, replaces the selected slot, and rejects a duplicate", () => {
    const api = createSimWorkerApi(funded);
    const before = api.newCampaign(setupFor(12));
    const state = createCampaign(funded, setupFor(12));
    for (const id of ["albania", "italy", "tuvalu"])
      expect(before.countries.find((country) => country.countryId === id)?.focusCost).toBe(
        focusCost(state, funded, id),
      );
    const action = { type: "assignFocus", slot: 0, countryId: "tuvalu" } as const;
    const assigned = api.applyAction(action);
    expect(assigned.ok).toBe(true);
    expect(assigned.snapshot.focus).toEqual(["tuvalu"]);
    expect(
      assigned.snapshot.countries.find((country) => country.countryId === "tuvalu")?.focused,
    ).toBe(true);
    expect(
      assigned.snapshot.countries.find((country) => country.countryId === before.anchorCountryId)
        ?.focused,
    ).toBe(false);
    // The federation fund pays for focus (GDD v1.44).
    expect(assigned.snapshot.federation.cash).toBe(
      before.federation.cash - focusCost(state, funded, "tuvalu"),
    );
    expect(assigned.snapshot.growth).toEqual(before.growth);
    expect(assigned.snapshot.turn).toBe(before.turn);
    expect(api.applyAction(action).ok).toBe(false);
    expect(api.applyAction({ ...action, slot: 999 }).snapshot).toEqual(assigned.snapshot);
    expect(api.endTurn().focus).toEqual(["tuvalu"]);
  });

  it("refuses fork sides and spending without money, without damaging the campaign", () => {
    const api = createSimWorkerApi(funded);
    const start = api.newCampaign(setupFor(3));
    // No growth level can be bought; a fork side is taken only on its card (GDD v1.44).
    expect(
      api.applyAction({ type: "chooseEvent", eventId: 999_999, choiceId: "first" }).snapshot,
    ).toEqual(start);
    const poor = createSimWorkerApi(
      withConfig(world, (config) => {
        config.federation.seedQuarters = 0;
      }),
    );
    const empty = poor.newCampaign(setupFor(4));
    expect(
      poor.applyAction({ type: "assignFocus", slot: 0, countryId: "tuvalu" }).snapshot,
    ).toEqual(empty);
    expect(poor.endTurn().turn).toBe(2);
  });

  it("lets the player choose the slot to lose after a demotion", () => {
    const demoting = withConfig(funded, (config) => {
      config.start.startingTier = 2;
      config.tierTrack.demotionQuarters = 1;
      config.tierTrack.cooldownQuarters = 0;
    });
    const api = createSimWorkerApi(demoting);
    api.newCampaign(setupFor(4));
    api.applyAction({ type: "assignFocus", slot: 1, countryId: "tuvalu" });
    const demoted = api.endTurn();
    expect(demoted.tierTrack.slotsToDrop).toBe(1);
    const dropped = api.applyAction({ type: "dropFocusSlot", slot: 0 });
    expect(dropped.ok).toBe(true);
    expect(dropped.snapshot.focus).toEqual(["tuvalu"]);
    expect(dropped.snapshot.tierTrack.slotsToDrop).toBe(0);
    expect(dropped.snapshot.growth).toEqual(demoted.growth);
    expect(api.applyAction({ type: "dropFocusSlot", slot: 0 }).ok).toBe(false);
  });

  it("refuses an action before any campaign exists", () => {
    expect(() =>
      createSimWorkerApi(world).applyAction({
        type: "setDials",
        dials: { grassroots: 100, media: 0, institutions: 0, culture: 0 },
      }),
    ).toThrow("No campaign");
  });
});
