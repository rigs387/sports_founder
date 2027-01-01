import { describe, expect, it } from "vitest";
import type { TraditionAnswer, TraditionType } from "../src/content";
import {
  allTraditionStories,
  answerTraditionStory,
  askGround,
  deserializeSave,
  type GameState,
  PLAYER_INDEX,
  serializeSave,
  settleTraditionStories,
  type Tradition,
  traditionStoryProblems,
  updateTraditionStories,
} from "../src/sim";
import { clubIds, fresh, ofType, withSeason, withTradition } from "./culture-helpers";
import { countryIndex, world } from "./helpers";

// The traditions' stories (GDD v1.60, build plan 2.52): what each asks, and what comes of the answers.

const { stories, curse: curseRules } = world.config.culture;

/** The anchor with a living tradition of these clubs, and fans to win and lose. */
function held(type: TraditionType, extra: Partial<Tradition> = {}) {
  const start = fresh();
  const [, a = 0, b = 0, c = 0] = clubIds(start);
  const i = countryIndex(world, start.anchorCountryId);
  const based: GameState = {
    ...start,
    quarter: 40,
    countries: start.countries.map((country, at) =>
      at === i
        ? {
            ...country,
            fans: country.fans.map((f, s) =>
              s === PLAYER_INDEX ? { ...f, casual: 200_000, hardcore: 50_000 } : f,
            ),
          }
        : country,
    ),
  };
  const clubs = type === "derby" ? [Math.min(a, b), Math.max(a, b)] : [a];
  const state = withTradition(based, type, start.anchorCountryId, {
    clubIds: clubs,
    bornQuarter: 0,
    ...extra,
  });
  const fans = (s: GameState) => s.countries[i]?.fans[PLAYER_INDEX] ?? { casual: 0, hardcore: 0 };
  return { state, a, b, c, i, fans };
}

const closed = (state: GameState): GameState => ({
  ...state,
  flagship: { ...state.flagship, offseason: false },
});

/** The offseason closes: a question may be asked. */
const ask = (state: GameState) => updateTraditionStories(closed(state), world, state, true);

/** A season ends with this champion and runner-up, and the stories move on. */
const season = (state: GameState, champion: number, second: number) =>
  updateTraditionStories(withSeason(state, champion, second), world, state, false);

const answer = (state: GameState, given: TraditionAnswer) => {
  const story = state.traditionStories.running.find((s) => s.answer === null);
  return answerTraditionStory(state, world, story?.id ?? -1, given);
};
const told = (state: GameState) =>
  allTraditionStories(state).map((s) => [s.ask, s.answer, s.outcome]);
const outcomes = (state: GameState) =>
  state.landmarks.flatMap((l) => (l.kind === "traditionStory" && l.outcome ? [l.outcome] : []));

describe("asking", () => {
  it("one question a season, as it opens, and a derby's only once", () => {
    const { state, a, b } = held("derby");
    const asked = ask(state);
    expect(told(asked)).toEqual([["derby", null, null]]);
    expect(ask(asked).traditionStories.running).toHaveLength(1);
    const next = ask(season(answer(asked, "weekend"), a, b));
    expect(told(next)).toEqual([["derby", "weekend", "faded"]]);
    expect(ofType(next, "derby")[0]?.mode).toBe("weekend");
  });

  it("an unanswered question takes its free default at End Turn", () => {
    const settled = settleTraditionStories(ask(held("derby").state), world);
    expect(settled.traditionStories.running[0]?.answer).toBe("leave");
  });

  it("a cursed club asks only when it has come close", () => {
    const { state, a, b, c } = held("curse");
    const near = ask(season(state, b, a));
    expect(told(near)).toEqual([["curse", null, null]]);
    const order = clubIds(state).filter((id) => id !== a);
    const far = withSeason(state, b, c);
    const last = far.flagship.seasons.at(-1);
    if (!last) throw new Error("No season");
    const standings = [...last.standings].sort(
      (x, y) => Number(x.clubId === a) - Number(y.clubId === a),
    );
    expect(standings.at(-1)?.clubId).toBe(a);
    expect(order).not.toContain(a);
    const bottom = { ...far, flagship: { ...far.flagship, seasons: [{ ...last, standings }] } };
    expect(told(ask(bottom))).toEqual([]);
  });
});

describe("the derby", () => {
  it("kept apart, or left alone, is told after some seasons", () => {
    for (const [given, outcome] of [
      ["apart", "quiet"],
      ["leave", "still"],
    ] as const) {
      const { state, a, b } = held("derby");
      let next = answer(ask(state), given);
      for (let n = 0; n < stories.derby.later; n += 1) {
        expect(outcomes(next)).toEqual([]);
        next = season(next, a, b);
      }
      expect(outcomes(next)).toEqual([outcome]);
    }
  });
});

describe("the curse", () => {
  it("watched by everyone, costs casual fans when there is no title", () => {
    const { state, a, b, fans } = held("curse", { mode: null, seasons: [1] });
    const invited = answer(ask(season(state, b, a)), "invite");
    expect(ofType(invited, "curse")[0]?.mode).toBe("invited");
    const before = fans(invited).casual;
    const after = season(invited, b, a);
    expect(outcomes(after)).toEqual(["watched"]);
    expect(fans(after).casual).toBe(before - Math.floor(before * stories.curse.stayAway));
  });

  it("lifted, turns casual fans hardcore by how long it lasted, more once it was sold", () => {
    const won = (mode: "sold" | null) => {
      const { state, a, b, fans } = held("curse", { mode, seasons: [1] });
      const home = state.anchorCountryId;
      const lifted = {
        ...state,
        culture: {
          ...state.culture,
          traditions: state.culture.traditions.map((t) => ({
            ...t,
            strength: 0,
            lost: { turn: 1, quarter: 40, reason: "lifted" as const, fans: 0 },
          })),
        },
      };
      const miracle = withTradition(lifted, "redemption", home, { clubIds: [a], seasons: [1, 11] });
      const next = updateTraditionStories(miracle, world, state, false);
      expect(b).not.toBe(a);
      expect(ofType(next, "redemption")[0]?.brought.fans).toBe(
        fans(next).hardcore - fans(state).hardcore,
      );
      return fans(next).hardcore - fans(state).hardcore;
    };
    const plain = won(null);
    expect(plain).toBe(Math.floor(200_000 * curseRules.crowdPerSeason * 10));
    expect(won("sold")).toBe(Math.floor(200_000 * curseRules.crowdPerSeason * 10 * 2));
  });
});

describe("the famous ground", () => {
  const building = (level: number) => {
    const { state, i } = held("venue");
    return {
      ...state,
      countries: state.countries.map((country, at) =>
        at === i && country.league
          ? {
              ...country,
              league: {
                ...country.league,
                venue: { ...country.league.venue, building: { level, opensSeason: 99 } },
              },
            }
          : country,
      ),
    } as GameState;
  };

  it("asks only when modern stands are ordered, and waiting gives the money back", () => {
    const { fromLevel } = world.config.leagues.venue.modernize;
    expect(askGround(building(fromLevel - 1), world, 500)).toBeNull();
    const asked = askGround(building(fromLevel), world, 500);
    if (!asked) throw new Error("No question");
    const league = (s: GameState) =>
      s.countries.find((c) => c.countryId === s.anchorCountryId)?.league;
    const waited = answer(asked.state, "wait");
    expect(league(waited)?.venue.building).toBeNull();
    expect(league(waited)?.cash).toBe((league(asked.state)?.cash ?? 0) + 500);
    const around = answer(asked.state, "around");
    expect(league(around)?.venue.building?.level).toBe(fromLevel);
    expect(ofType(around, "venue")[0]?.mode).toBe("around");
  });
});

describe("the chant", () => {
  const sung = (count: number) => {
    const made = held("chant");
    const abroad = world.countries.filter((c) => c.id !== made.state.anchorCountryId);
    const followers = [made.state.anchorCountryId, ...abroad.slice(0, count - 1).map((c) => c.id)];
    const traditions = made.state.culture.traditions.map((t) => ({ ...t, followers }));
    return { ...made, state: { ...made.state, culture: { ...made.state.culture, traditions } } };
  };

  it("sold, pays the league and is lost when the commercial ends", () => {
    const { state, a, b, fans } = sung(2);
    const sold = answer(ask(state), "sell-chant");
    const cash = (s: GameState) =>
      s.countries.find((c) => c.countryId === s.anchorCountryId)?.league?.cash ?? 0;
    expect(cash(sold)).toBeGreaterThan(cash(state));
    let next = sold;
    for (let n = 0; n < stories.chant.seasons; n += 1) next = season(next, a, b);
    expect(outcomes(next)).toEqual(["advert"]);
    expect(ofType(next, "chant")[0]?.lost?.reason).toBe("sold");
    expect(fans(next).hardcore).toBeLessThan(fans(sold).hardcore);
  });

  it("kept, becomes the sport's song only where enough countries sing it", () => {
    const modeAfter = (count: number) => {
      const { state, a, b } = sung(count);
      let next = answer(ask(state), "keep-chant");
      for (let n = 0; n < stories.chant.songSeasons; n += 1) next = season(next, a, b);
      return ofType(next, "chant")[0]?.mode;
    };
    expect(modeAfter(stories.chant.countries)).toBe("song");
    expect(modeAfter(stories.chant.countries - 1)).toBe("kept");
  });
});

describe("the record", () => {
  it("has no problems, survives a save, and cannot be answered twice", () => {
    const asked = ask(held("derby").state);
    expect(traditionStoryProblems(asked)).toEqual([]);
    const text = serializeSave(asked);
    expect(serializeSave(deserializeSave(text, world))).toBe(text);
    const done = answer(asked, "apart");
    const again = answerTraditionStory(done, world, 1, "weekend");
    expect(again).toBe(done);
  });
});
