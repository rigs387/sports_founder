import { describe, expect, it } from "vitest";
import { FAN_MOODS } from "../src/content";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  ageOf,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  type FanRegular,
  fanVoicesSnapshot,
  type GameState,
  hasVoice,
  newLeague,
  PLAYER_INDEX,
  readMarket,
  serializeSave,
  startReversal,
  updateFanVoices,
} from "../src/sim";
import { countryIndex, setupFor, world } from "./helpers";

// Fan stories (GDD v1.49, tech plan 2.40 step 7): who has a regular, what their words follow, and
// that nothing reads them. One anchor and forced facts.

const settings = world.config.fanVoices;
const argentina = countryIndex(world, "argentina");
const guyana = countryIndex(world, "guyana");

/** Brazil in 2036 with leagues in Argentina (large) and Guyana (small), and no regular yet. */
function base(): GameState {
  const state = createCampaign(world, setupFor(3, "brazil"));
  return {
    ...state,
    quarter: 40,
    countries: state.countries.map((country, i) =>
      i === argentina || i === guyana
        ? { ...country, countermoves: [], league: newLeague(world, i, 0, 500, []) }
        : country,
    ),
  };
}
const withFans = (state: GameState, casual: number): GameState => ({
  ...state,
  countries: state.countries.map((country, i) =>
    i === argentina
      ? {
          ...country,
          fans: country.fans.map((fans, s) =>
            s === PLAYER_INDEX ? { ...fans, casual, hardcore: casual / 10 } : fans,
          ),
        }
      : country,
  ),
});
/** Yearly records in which the player's fans in every country went from `from` to `to`. */
function recorded(state: GameState, from: number, to: number): GameState {
  const stride = state.sports.length * 2;
  const years = world.config.standings.directionYears + 1;
  const yearly = Array.from({ length: years }, (_, y) => ({
    year: 2030 + y,
    fans: Array.from({ length: state.countries.length * stride }, (_, i) =>
      i % stride < 2 ? from + ((to - from) * y) / (years - 1) : 1000,
    ),
  }));
  return { ...state, yearly: yearly as GameState["yearly"] };
}
const mood = (state: GameState, tended = state.quarter) =>
  readMarket(state, world, argentina, tended).mood;
const regular = (state: GameState, id = "argentina") =>
  state.fanVoices.regulars.find((r) => r.countryId === id) as FanRegular;

describe("who speaks", () => {
  it("only large markets with a league, and small ones the player looks after", () => {
    const state = base();
    expect(hasVoice(state, world, argentina)).toBe(true);
    expect(hasVoice(state, world, guyana)).toBe(false);
    expect(hasVoice({ ...state, focus: ["guyana"] }, world, guyana)).toBe(true);
    expect(hasVoice(state, world, countryIndex(world, "japan"))).toBe(false);
    expect(hasVoice(state, world, countryIndex(world, "brazil"))).toBe(true);
  });

  it("one regular for years, then someone new", () => {
    const met = updateFanVoices(base(), world);
    const first = regular(met);
    expect(settings.jobs).toContain(first.job);
    expect(world.places.argentina?.map((p) => p.name)).toContain(first.place);
    const years = settings.leaveAge - first.ageWhenMet;
    const last = updateFanVoices({ ...met, quarter: met.quarter + years * 4 - 1 }, world);
    expect(regular(last).name).toBe(first.name);
    const gone = updateFanVoices({ ...met, quarter: met.quarter + years * 4 }, world);
    expect(regular(gone).metQuarter).toBe(gone.quarter);
    expect(ageOf(regular(gone), gone.quarter)).toBeLessThanOrEqual(settings.age.max);
    expect(gone.fanVoices.regulars).toHaveLength(met.fanVoices.regulars.length);
  });
});

describe("what they say follows the market", () => {
  const small = withFans(base(), 1000);

  it("reads slipping, challenged, #1, growing, neglected and steady from the facts", () => {
    expect(mood(recorded(small, 1000, 1200))).toBe("growing");
    expect(mood(recorded(small, 1000, 800))).toBe("slipping");
    expect(mood(recorded(small, 1000, 1000))).toBe("steady");
    expect(mood(recorded(small, 1000, 1000), small.quarter - settings.neglectQuarters)).toBe(
      "neglected",
    );
    expect(mood(withFans(small, 400_000_000))).toBe("top");
    const surged = startReversal(small, world, {
      causeId: "generational-star",
      sportId: "basketball",
      countryId: "argentina",
    });
    expect(readMarket(surged, world, argentina, small.quarter)).toMatchObject({
      mood: "challenged",
      rivalId: "basketball",
      surge: true,
    });
    // Losing fans is said first, whoever is behind it.
    expect(mood(recorded(surged, 1000, 800))).toBe("slipping");
  });

  it("a focus slot is attention; without one the years count", () => {
    const met = updateFanVoices(recorded(small, 1000, 1000), world);
    const later = { ...met, quarter: met.quarter + settings.neglectQuarters };
    expect(regular(updateFanVoices(later, world)).mood).toBe("neglected");
    const focused = updateFanVoices({ ...later, focus: ["argentina"] }, world);
    expect(regular(focused)).toMatchObject({ mood: "steady", tendedQuarter: later.quarter });
  });

  it("speaks on the map when the mood changes, not on meeting, and seldom", () => {
    const met = updateFanVoices(recorded(small, 1000, 1000), world);
    expect(met.fanVoices.bubble).toBeNull();
    const turn = (s: GameState, to: number, quarters: number) =>
      updateFanVoices(recorded({ ...s, quarter: s.quarter + quarters }, 1000, to), world);
    const up = turn(met, 1200, 1);
    expect(up.fanVoices.bubble).toEqual({ countryId: expect.any(String), quarter: up.quarter });
    expect(fanVoicesSnapshot(up, world).filter((v) => v.bubble)).toHaveLength(1);
    const down = turn(up, 800, 1);
    expect(down.fanVoices.bubble).toEqual(up.fanVoices.bubble);
    expect(fanVoicesSnapshot(down, world).some((v) => v.bubble)).toBe(false);
  });
});

it("changes nothing else: the same campaign without them plays the same", () => {
  let heard = createCampaign(world, setupFor(3, "brazil"));
  let unheard = heard;
  const mute = heard.fanVoices;
  for (let i = 0; i < 6; i += 1) {
    heard = endTurn(heard, world);
    unheard = { ...endTurn(unheard, world), fanVoices: mute };
  }
  expect(heard.fanVoices.regulars.length).toBeGreaterThan(0);
  expect({ ...heard, fanVoices: mute }).toEqual(unheard);
  expect(checkInvariants(heard, world)).toEqual([]);
  const text = serializeSave(heard);
  expect(serializeSave(deserializeSave(text, world))).toBe(text);
  const older = JSON.parse(text);
  delete older.state.fanVoices;
  expect(deserializeSave(JSON.stringify(older), world).fanVoices.regulars).toEqual([]);
});

it("every job has its lines for every mood, all different", () => {
  const lines = en.stands.lines as Record<string, Record<string, string[]>>;
  const all = settings.jobs.flatMap((job) =>
    FAN_MOODS.flatMap((m) => {
      expect(lines[job]?.[m], `${job} ${m}`).toHaveLength(settings.linesPerMood);
      return lines[job]?.[m] ?? [];
    }),
  );
  expect(new Set(all).size).toBe(all.length);
  expect(Object.keys(en.stands.jobs).sort()).toEqual([...settings.jobs].sort());
});
