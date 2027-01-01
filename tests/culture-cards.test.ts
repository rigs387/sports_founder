import { describe, expect, it } from "vitest";
import {
  RULE_AXES,
  TRADITION_OUTCOMES,
  TRADITION_STORY_ANSWERS,
  TRADITION_TYPES,
} from "../src/content";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  applyAction,
  type EventRecord,
  eventEffects,
  type GameState,
  offerEvents,
  PLAYER_INDEX,
  seasonFacts,
  snapshot,
  updateCulture,
} from "../src/sim";
import { clubIds, fresh, ofType, withSeason, withTradition } from "./culture-helpers";
import { ppInvested, withConfig, world } from "./helpers";

// Culture, first build (GDD v1.22): traditions as cards.

const card = (id: string) => {
  const found = world.events.cards.find((c) => c.id === id);
  if (!found) throw new Error(`no card ${id}`);
  return found;
};

describe("tradition moments", () => {
  it("every birth is a moment that pays PP by the tradition's type", () => {
    const state = fresh();
    const [, a = 0, b = 0] = clubIds(state);
    const offered = offerEvents(updateCulture(withSeason(state, a, b), world), world, 4);
    const born = offered.events.pending.find((e) => e.templateId === "tradition-born");
    expect(born?.facts.tradition).toMatchObject({ type: "trophy" });
    expect(born?.countryId).toBe(state.anchorCountryId);
    if (!born) throw new Error("no birth moment");
    expect(eventEffects(offered, world, card("tradition-born"), born, null)).toEqual([
      { type: "pp", amount: world.config.culture.birthPP.trophy },
    ]);
    const collected = applyAction(offered, world, { type: "collectMoment", eventId: born.id });
    expect(ppInvested(offered, collected)).toBeCloseTo(world.config.culture.birthPP.trophy);
  });

  it("every loss is a moment with no reward", () => {
    let state = fresh();
    const [, a = 0, b = 0] = clubIds(state);
    state = offerEvents(updateCulture(withSeason(state, a, b), world), world, 4);
    state = updateCulture({ ...state, quarter: state.quarter + 80 }, world);
    const offered = offerEvents(state, world, 4);
    const lost = offered.events.pending.find((e) => e.templateId === "tradition-lost");
    if (!lost) throw new Error("no loss moment");
    expect(eventEffects(offered, world, card("tradition-lost"), lost, null)).toEqual([]);
  });
});

describe("stoking a repeat final", () => {
  it("records one meeting toward a derby, which a third season can complete", () => {
    // Beach: derbies need 3 meetings.
    let state = fresh("beach");
    const [, a = 0, b = 0] = clubIds(state);
    state = updateCulture(withSeason(state, a, b), world);
    state = updateCulture(withSeason(state, b, a), world);
    const seasons = state.flagship.seasons;
    const fans = state.countries.find((c) => c.countryId === state.anchorCountryId)?.fans[
      PLAYER_INDEX
    ];
    const event: EventRecord = {
      id: state.events.nextId,
      templateId: "season-repeat-final",
      countryId: state.anchorCountryId,
      turn: state.turn,
      quarter: state.quarter,
      facts: {
        casual: fans?.casual ?? 0,
        hardcore: fans?.hardcore ?? 0,
        leagueTier: "amateur",
        health: "healthy",
        rivalId: null,
        season: seasonFacts(seasons, seasons.length - 1, state.flagship.players),
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        legacy: null,
        stoppage: null,
      },
      resolution: null,
    };
    const pending: GameState = {
      ...state,
      events: { ...state.events, pending: [event], nextId: event.id + 1 },
    };
    const stoked = applyAction(pending, world, {
      type: "chooseEvent",
      eventId: event.id,
      choiceId: "stoke-it",
    });
    expect(stoked.culture.stokes).toEqual([
      { clubIds: [Math.min(a, b), Math.max(a, b)], season: seasons.at(-1)?.season },
    ]);
    expect(ofType(updateCulture(stoked, world), "derby")).toHaveLength(1);
    expect(ofType(updateCulture(state, world), "derby")).toHaveLength(0);
  });
});

describe("the Culture category: reach", () => {
  /** England with a full-strength derby and fans across the region, ten years on. */
  // Traveling Fans (GDD v1.35) reach along borders and sea links; a high reach rate makes ten
  // years enough to see it every time.
  const eager = withConfig(world, (c) => {
    c.culture.reach.chancePerReach = 5;
  });
  function tenYears(nodes: string[]): GameState {
    const base = fresh("beach", 3);
    let state: GameState = {
      ...withTradition(base, "derby", "england", { renewedYear: 9999 }),
      growthNodes: nodes,
      countries: base.countries.map((country) => ({
        ...country,
        fans: country.fans.map((f, s) =>
          s === PLAYER_INDEX ? { ...f, hardcore: Math.max(f.hardcore, 1_000_000) } : f,
        ),
      })),
    };
    for (let year = 0; year < 10; year += 1)
      state = updateCulture({ ...state, quarter: state.quarter + 4 }, eager);
    return state;
  }

  it("spreads followers only with reach nodes, and only along the links they name", () => {
    expect(ofType(tenYears([]), "derby")[0]?.followers).toEqual(["england"]);
    const followers = ofType(tenYears(["traveling-fans"]), "derby")[0]?.followers;
    expect(followers?.length).toBeGreaterThan(1);
    // Traveling fans reach along borders and sea links only.
    const index = new Map(world.countries.map((c, i) => [c.id, i]));
    const followerIndexes = new Set((followers ?? []).map((id) => index.get(id)));
    for (const id of followers?.slice(1) ?? []) {
      const links = world.inbound[index.get(id) ?? -1] ?? [];
      expect(links.some((l) => l.proximity > 0 && followerIndexes.has(l.source))).toBe(true);
    }
  });
});

describe("what the player sees", () => {
  it("snapshots traditions, the trophy's rename cost and rivals' traditions", () => {
    const state = fresh();
    const [, a = 0, b = 0] = clubIds(state);
    const view = snapshot(updateCulture(withSeason(state, a, b), world), world);
    const [trophy] = view.culture.traditions;
    expect(trophy).toMatchObject({
      type: "trophy",
      lost: null,
      followers: [state.anchorCountryId],
    });
    expect(trophy?.rules.map((r) => r.axis)).toEqual(RULE_AXES);
    expect(view.culture.naming).toBe(trophy?.id);
    expect(view.culture.rename).toMatchObject({ trophyId: trophy?.id, blocker: "naming" });
    expect(view.rivalTraditions.length).toBeGreaterThan(0);
    expect(view.flagship.clubs.every((club) => club.ground.length > 0)).toBe(true);
  });

  it("has words for every tradition type, origin fact, loss and card", () => {
    const culture = en.culture as unknown as Record<string, Record<string, string>>;
    const cards = en.events.cards as unknown as Record<string, Record<string, string>>;
    for (const type of TRADITION_TYPES) {
      expect(culture.types?.[type]).toBeTruthy();
      expect(culture.byType?.[type]).toBeTruthy();
      expect(culture.facts?.[type]).toBeTruthy();
    }
    for (const type of ["derby", "venue", "chant", "trophy", "matchdayFood", "redemption"])
      expect(cards["tradition-born"]?.[`body_${type}`], type).toBeTruthy();
    for (const type of ["derby", "venue", "chant"]) {
      expect(cards["tradition-returned"]?.[`body_${type}`], type).toBeTruthy();
      for (const reason of ["faded", "folded", "broken"])
        expect(cards["tradition-lost"]?.[`body_${type}_${reason}`], type).toBeTruthy();
    }
    expect(cards["tradition-lost"]?.body_venue_modernized).toBeTruthy();
    expect(cards["tradition-lost"]?.body_trophy_renamed).toBeTruthy();
    for (const reason of ["faded", "folded", "broken", "renamed", "lifted", "sold", "modernized"])
      expect(culture.lost?.[reason]).toBeTruthy();
    // Every answer and every ending of the stories (GDD v1.60).
    const answers = en.traditionStories.answers as Record<string, string>;
    for (const [ask, given] of Object.entries(TRADITION_STORY_ANSWERS))
      for (const answer of given) {
        expect(answers[answer], answer).toBeTruthy();
        const choices = cards[`tradition-${ask}`]?.choices as unknown as Record<string, string>;
        expect(choices[answer], answer).toBeTruthy();
      }
    for (const outcome of TRADITION_OUTCOMES.filter((id) => id !== "faded")) {
      expect(cards["tradition-story"]?.[`title_${outcome}`], outcome).toBeTruthy();
      expect(cards["tradition-story"]?.[`body_${outcome}`], outcome).toBeTruthy();
    }
  });
});
