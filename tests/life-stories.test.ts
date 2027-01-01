import { describe, expect, it } from "vitest";
import {
  allStories,
  applyAction,
  checkInvariants,
  childFrom,
  createCampaign,
  type DirectorTerm,
  deserializeSave,
  endTurn,
  fieldLevels,
  type GameState,
  keepingCost,
  type LifeStory,
  leagueCosts,
  newLeague,
  openingDayGate,
  PLAYER_INDEX,
  reversalPlaces,
  rivalPush,
  rivalSurge,
  serializeSave,
  snapshot,
  startReversal,
  storyCasual,
  updateFamily,
  updateLifeStories,
  type World,
} from "../src/sim";
import { countryIndex, seatFunded, setupFor, withConfig, world } from "./helpers";

// Personal stories (GDD v1.49, tech plan 2.40 step 6): what starts one, what each choice brings
// back, and what is kept. One anchor and forced facts: the years between chapters are skipped.

const settings = world.config.lifeStories;
/** Stories may start at once, and no reversal comes by the draw. */
const early = (edit: (config: World["config"]) => void = () => {}) =>
  withConfig(world, (config) => {
    config.reversals.start.fromYear = 9999;
    config.lifeStories.fromYear = 2026;
    edit(config);
  });
const content = early();
const argentina = countryIndex(world, "argentina");

/** Brazil, with a league in Argentina and its director just let go because the focus moved. */
function letGo(at: World = content, leaving = 40_000): GameState {
  const state = createCampaign(at, setupFor(3, "brazil"));
  const term: DirectorTerm = {
    id: 1,
    name: "Tevin Reid",
    countryId: "argentina",
    trait: Object.keys(world.config.directors.traits)[0] ?? "",
    fromQuarter: 0,
    tierOnArrival: "amateur",
    declines: 0,
    hardcoreOnArrival: 9_000,
    toQuarter: 20,
    tierOnLeaving: "amateur",
    promotions: 0,
    reason: "focus",
    hardcoreOnLeaving: leaving,
    healthOnLeaving: "healthy",
  };
  return {
    ...state,
    quarter: 20,
    directors: { ...state.directors, nextId: 2, past: [term] },
    countries: state.countries.map((country, i) =>
      i === argentina
        ? {
            ...country,
            league: { ...newLeague(world, argentina, 0, 500, []), cash: 1e9 },
            fans: country.fans.map((fans, s) =>
              s === PLAYER_INDEX ? { ...fans, casual: 5_000_000, hardcore: 40_000 } : fans,
            ),
          }
        : country,
    ),
  };
}

const only = (state: GameState): LifeStory => {
  const [story] = allStories(state);
  if (!story) throw new Error("no story");
  return story;
};
const card = (state: GameState, chapter: string) =>
  state.events.pending.find((e) => e.facts.story?.chapter === chapter);
const keep = (state: GameState, at: World = content) =>
  applyAction(state, at, {
    type: "chooseEvent",
    eventId: card(state, "decision")?.id ?? 0,
    choiceId: "keep",
  });

/** Skips to the quarter the story's next chapter is due. */
function skip(state: GameState): GameState {
  const { returnedQuarter, returnDue, endDue } = only(state);
  return {
    ...state,
    quarter: Math.max(state.quarter, (returnedQuarter ? endDue : returnDue) ?? 0),
  };
}

/** The story's turn when its next chapter is due: End Turn's part of it only. */
const later = (state: GameState, at: World = content) => updateLifeStories(skip(state), at);

describe("a director let go", () => {
  const told = updateLifeStories(letGo(), content);

  it("starts from the recorded term, and only from one worth telling", () => {
    expect(only(told)).toMatchObject({
      kind: "director",
      name: "Tevin Reid",
      countryId: "argentina",
      sportId: "soccer",
      choice: null,
      facts: { hardcoreFrom: 9_000, hardcoreTo: 40_000 },
    });
    expect(told.landmarks.at(-1)).toMatchObject({ kind: "lifeStory", chapter: "decision" });
    const small = settings.director.minHardcore - 1;
    expect(allStories(updateLifeStories(letGo(content, small), content))).toHaveLength(0);
    // Nobody is told twice, and not before the year stories begin.
    expect(allStories(updateLifeStories(told, content))).toHaveLength(1);
    expect(allStories(updateLifeStories(letGo(world), world))).toHaveLength(0);
  });

  it("let go by an unanswered card, works for the rival: a surge starts with its own card", () => {
    const offered = endTurn(letGo(), content);
    expect(card(offered, "decision")?.templateId).toBe("story-director");
    const back = endTurn(skip(endTurn(offered, content)), content);
    expect(only(back)).toMatchObject({ choice: "passed", effect: "starts" });
    expect(back.reversals.running).toMatchObject([
      { causeId: "one-of-yours", sportId: "soccer", countryId: "argentina" },
    ]);
    const cards = back.events.pending.map((e) => e.templateId);
    expect(cards).toContain("story-return");
    expect(cards).toContain("reversal-one-of-yours");
    // It leaves the draw as it was: no place taken, no quiet year lost.
    expect(back.reversals.quietSince).toBe(0);
    expect(reversalPlaces(back, content)).toBeGreaterThan(0);
    expect(checkInvariants(back, content)).toEqual([]);
    const saved = serializeSave(back);
    expect(serializeSave(deserializeSave(saved, content))).toBe(saved);
  });

  it("kept on, costs the league until the story ends and softens the rival's pushes there", () => {
    const kept = keep(endTurn(letGo(), content));
    const league = kept.countries[argentina]?.league;
    if (!league) throw new Error("no league");
    const cost = (s: GameState) => leagueCosts(s, content, argentina).director;
    expect(cost(kept)).toBeCloseTo(keepingCost(kept, content, argentina, league.tier));
    const back = later(kept);
    expect(only(back)).toMatchObject({ choice: "kept", effect: "softens" });
    expect(rivalPush(back, "argentina", "soccer")).toBe(settings.director.soften);
    expect(rivalPush(back, "argentina", "basketball")).toBe(1);
    // A soccer surge there is weaker for it, once it has built up.
    const surge = (s: GameState) => {
      const start = { causeId: "generational-star", sportId: "soccer", countryId: "argentina" };
      const running = startReversal(s, content, { ...start, causeId: "generational-star" });
      const quarter = running.quarter + 16;
      return rivalSurge({ ...running, quarter }, content, "argentina", "soccer").hardcore - 1;
    };
    const without = { ...back, lifeStories: { ...back.lifeStories, running: [] } };
    expect(surge(back)).toBeCloseTo(surge(without) * settings.director.soften);
    const over = later(back);
    expect(over.lifeStories.running).toHaveLength(0);
    expect(only(over).endedQuarter).toBe(over.quarter);
    expect(cost(over)).toBe(0);
    const lasted = { ...back, quarter: back.quarter + settings.pushQuarters };
    expect(rivalPush(lasted, "argentina", "soccer")).toBe(1);
    expect(snapshot(over, content).lifeStories[0]).toMatchObject({ choice: "kept", share: 0.5 });
  });
});

describe("a star made late", () => {
  const stars = early((config) => {
    config.flagship.players.credit = { base: 1, perSkill: 0, pivot: 50, min: 1, max: 1 };
    config.flagship.contracts.renewChance = 1;
    config.lifeStories.lateBloomer.minSeasons = 1;
    config.lifeStories.lateBloomer.maxAge = 99;
  });
  let offered = createCampaign(stars, setupFor(12, "brazil"));
  while (offered.flagship.seasons.length < 1) offered = endTurn(offered, stars);
  offered = seatFunded(offered, 1e6);
  const starId = only(offered).subjectId;
  /** The star's career is over. */
  const retired = (state: GameState): GameState => ({
    ...state,
    flagship: {
      ...state.flagship,
      players: state.flagship.players.map((p) =>
        p.id === starId ? { ...p, retiredSeason: 1, backing: null } : p,
      ),
    },
  });

  it("asks in place of the backing card, and backs the star at the backing's price", () => {
    expect(card(offered, "decision")?.templateId).toBe("story-late-bloomer");
    const backable = offered.events.pending.filter((e) => e.templateId === "star-backable");
    expect(backable.some((e) => e.facts.star?.playerId === starId)).toBe(false);
    const kept = keep(offered, stars);
    expect(kept.flagship.players.find((p) => p.id === starId)?.backing).not.toBeNull();
    const cash = (s: GameState) => s.countries[countryIndex(world, "brazil")]?.league?.cash ?? 0;
    expect(cash(kept)).toBeLessThan(cash(offered));
    // They come back only once retired: a field, and better young players from there.
    expect(only(later(kept, stars)).returnedQuarter).toBeNull();
    const back = later(retired(kept), stars);
    expect(only(back)).toMatchObject({ choice: "kept", effect: "youth" });
    expect(fieldLevels(back, stars, "brazil")).toBe(settings.lateBloomer.fieldLevels);
  });

  it("passed over, speaks for the rival: its pushes there are stronger", () => {
    const back = later(retired(offered), stars);
    expect(only(back)).toMatchObject({ choice: "passed", effect: "strengthens" });
    expect(rivalPush(back, "brazil", only(back).sportId)).toBe(settings.lateBloomer.strengthen);
  });
});

describe("the heir's child", () => {
  /** The founder's heir took over years ago, and the child is old enough to choose. */
  const grown = (): GameState => {
    const state = createCampaign(content, setupFor(5, "brazil"));
    const quarter = world.config.family.generationYears * 4;
    const handed = updateFamily(
      { ...state, quarter, flagship: { ...state.flagship, offseason: true } },
      content,
    );
    return updateLifeStories({ ...handed, quarter: quarter + childFrom(handed, content) }, content);
  };
  const asked = grown();
  const answered = (choice: "kept" | "passed"): GameState => ({
    ...asked,
    lifeStories: {
      ...asked.lifeStories,
      running: [
        { ...only(asked), choice, openingSeason: choice === "kept" ? 1 : null, openingDays: 1 },
      ],
    },
  });
  const nextHead = (state: GameState) => {
    const quarter = state.quarter + world.config.family.generationYears * 4;
    const passed = updateFamily(
      { ...state, quarter, flagship: { ...state.flagship, offseason: true } },
      content,
    );
    return passed.identity.family.heads.at(-1)?.given;
  };

  it("brought in: an opening day's gate, then casual fans at home, then the family's next head", () => {
    expect(only(asked)).toMatchObject({ kind: "heir", countryId: "brazil", subjectId: 1 });
    const kept = answered("kept");
    expect(openingDayGate(kept, content, 1)).toBe(1 - settings.heir.openingDayGate);
    expect(openingDayGate(kept, content, 2)).toBe(1);
    const back = later(kept);
    expect(only(back).effect).toBe("fans");
    expect(storyCasual(back, content, "brazil")).toBe(settings.heir.casualConversion);
    expect(storyCasual(back, content, "argentina")).toBe(1);
    expect(nextHead(back)).toBe(only(back).facts.child?.given);
  });

  it("left alone: plays for the rival, and never heads the family", () => {
    const back = later(answered("passed"));
    expect(only(back).effect).toBe("starts");
    expect(back.reversals.running[0]).toMatchObject({ countryId: "brazil" });
    expect(nextHead(back)).not.toBe(only(back).facts.child?.given);
  });
});

it("an older save without stories loads with none", () => {
  const save = JSON.parse(serializeSave(createCampaign(content, setupFor(3, "brazil"))));
  delete save.state.lifeStories;
  expect(allStories(deserializeSave(JSON.stringify(save), content))).toEqual([]);
});
