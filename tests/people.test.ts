import { describe, expect, it } from "vitest";
import { FAMILY_TOPICS, FAN_TIES, FAN_TOPICS } from "../src/content";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  allStories,
  applyAction,
  checkInvariants,
  childFrom,
  childIsDistant,
  createCampaign,
  deserializeSave,
  endTurn,
  type FanNews,
  type FanRegular,
  familyElder,
  familyGrievances,
  familyViewSnapshot,
  fanNews,
  fanVoicesSnapshot,
  type GameState,
  keepPrice,
  type Landmark,
  type LifeStory,
  landmarks,
  nearness,
  newLeague,
  openingDayGate,
  PLAYER_INDEX,
  reaches,
  remember,
  rivalPush,
  serializeSave,
  storyCasual,
  updateFamily,
  updateFanVoices,
  updateLifeStories,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// Fans, family and lives (GDD v1.61, build plan 2.53). One anchor and forced facts.

const voices = world.config.fanVoices;
const { heir, fan } = world.config.lifeStories;
const content = withConfig(world, (config) => {
  config.reversals.start.fromYear = 9999;
  config.lifeStories.fromYear = 2026;
});
const brazil = countryIndex(world, "brazil");
const start = createCampaign(content, setupFor(3, "brazil"));
const regular = (state: GameState, id = "brazil") =>
  state.fanVoices.regulars.find((r) => r.countryId === id) as FanRegular;
const withRegular = (state: GameState, edit: Partial<FanRegular>): GameState => ({
  ...state,
  fanVoices: {
    ...state.fanVoices,
    regulars: state.fanVoices.regulars.map((r) =>
      r.countryId === "brazil" ? { ...r, ...edit } : r,
    ),
  },
});
const withFacts = (state: GameState, ...facts: Landmark[]): GameState => ({
  ...state,
  landmarks: [...state.landmarks, ...facts],
});
const said = (state: GameState) =>
  fanVoicesSnapshot(state, content).find((v) => v.countryId === "brazil");
const news = (topic: FanNews["topic"], quarter: number): FanNews => ({
  topic,
  quarter,
  clubId: null,
  name: null,
  sportId: null,
  countryId: null,
});

describe("what a regular talks about", () => {
  const met = updateFanVoices({ ...start, quarter: 40 }, content);
  const club = met.flagship.clubs[0];
  if (!club) throw new Error("no club");
  const champion = landmarks.seasonChampion(40, 40, "brazil", 1, club.id);

  it("their own city first, then their country, then what everyone hears", () => {
    const heard = fanNews(met, [
      champion,
      landmarks.leaguePromoted(40, 40, "brazil", "amateur", "semi-pro"),
    ]);
    const at = (countryId: string, place: string, hears = true) =>
      reaches(heard, { countryId, place }, hears)?.topic;
    expect(at("brazil", club.place)).toBe("club-champion");
    expect(at("brazil", "Nowhere")).toBe("league-up");
    expect(at("japan", "Tokyo")).toBe("champion");
    expect(at("japan", "Tokyo", false)).toBeUndefined();
  });

  it("tells it for a year, remembers what was near, and says an ordinary line in between", () => {
    const home = withRegular(met, { place: club.place });
    expect(said(home)?.says).toBe("mood");
    const told = updateFanVoices(withFacts(home, champion), content);
    expect(said(told)).toMatchObject({ says: "news", told: { topic: "club-champion" } });
    expect(regular(told).memories).toHaveLength(1);
    const quiet = {
      ...told,
      events: { ...told.events, landmarkCursor: told.landmarks.length },
    };
    const later = (quarters: number) =>
      updateFanVoices({ ...quiet, quarter: quiet.quarter + quarters }, content);
    expect(said(later(voices.newsQuarters - 1))?.says).toBe("news");
    expect(regular(later(voices.newsQuarters)).news).toBeNull();
    // Later years: the memory every few years, otherwise another ordinary line each year.
    const years = Array.from({ length: voices.memoryEvery }, (_, y) =>
      said(later(voices.memoryQuarters + y * 4)),
    );
    expect(years.filter((v) => v?.says === "memory")).toHaveLength(1);
    expect(new Set(years.map((v) => v?.line)).size).toBe(voices.memoryEvery);
  });

  it("keeps a few memories: how it began, then the nearest and the latest", () => {
    const list = [
      news("league-new", 1),
      news("rival-first", 2),
      news("club-champion", 3),
      news("league-up", 4),
      news("elite-won", 5),
    ];
    const kept = list.reduce<readonly FanNews[]>((all, one) => remember(all, one, 4), []);
    expect(kept.map((m) => m.topic)).toEqual([
      "league-new",
      "club-champion",
      "league-up",
      "elite-won",
    ]);
  });

  it("says goodbye, and someone they know takes over the job", () => {
    const before = regular(met);
    const years = voices.leaveAge - before.ageWhenMet;
    const due = { ...met, quarter: met.quarter + years * 4 };
    const gone = updateFanVoices(due, content);
    const next = regular(gone);
    expect(next).toMatchObject({ job: before.job, place: before.place });
    expect(next.before?.name).toBe(before.name);
    expect(FAN_TIES).toContain(next.before?.tie);
    expect(said(gone)?.says).toBe("first");
    const left = gone.landmarks.filter((l) => l.kind === "regularLeft" && l.countryId === "brazil");
    expect(left).toMatchObject([{ farewell: { name: before.name, years, next: next.name } }]);
  });

  it("an old friend's goodbye at home is a story; anyone else's is a line in brief", () => {
    const leaving = (known: number) =>
      endTurn(
        withRegular(met, {
          ageWhenMet: voices.leaveAge - known,
          metQuarter: met.quarter - known * 4,
        }),
        content,
      );
    const cards = (state: GameState) =>
      state.events.pending.filter((e) => e.facts.farewell).map((e) => e.templateId);
    const old = leaving(voices.farewellYears);
    expect(cards(old)).toEqual(["fan-farewell"]);
    expect(cards(leaving(voices.farewellYears - 10))).toEqual(["fan-goodbye"]);
    expect(checkInvariants(old, content)).toEqual([]);
    const saved = serializeSave(old);
    expect(serializeSave(deserializeSave(saved, content))).toBe(saved);
  });
});

describe("the family's opinion", () => {
  const { cares } = familyElder(start, content);
  // One recorded fact for each thing a relative may care about, by a year.
  const against = (topic: (typeof FAMILY_TOPICS)[number], year: number): Landmark => {
    const at = { turn: year * 4, quarter: year * 4 };
    const facts: Record<typeof topic, Landmark> = {
      rules: { kind: "ruleAmended", ...at, axis: "contact", from: "a", to: "b", demoted: 1 },
      grounds: { kind: "clubMoved", ...at, countryId: "brazil", clubId: 1, from: "A", to: "B" },
      home: landmarks.seatMoved(at.turn, at.quarter, "brazil", "japan", "moved"),
      prices: {
        kind: "ticketsSet",
        ...at,
        countryId: "brazil",
        from: "standard",
        to: "premium",
        demoted: 1,
      },
      players: landmarks.seasonLost(at.turn, at.quarter, "brazil", 1),
      championship: {
        kind: "championshipCalledOff",
        ...at,
        countryId: "brazil",
        season: 1,
      },
    };
    return facts[topic];
  };
  const one = cares[0] ?? "rules";
  const other = FAMILY_TOPICS.find((topic) => !cares.includes(topic)) ?? "rules";

  it("cares about a few things, the same for a seed, and counts only those, once a year", () => {
    expect(cares).toHaveLength(world.config.family.cares);
    expect(familyElder(start, content)).toEqual(familyElder(start, content));
    const state = withFacts(
      { ...start, quarter: 13 },
      against(one, 1),
      against(one, 1),
      against(other, 2),
      against(one, 3),
    );
    expect(familyGrievances(state, content).map((g) => g.quarter)).toEqual([4, 12]);
    expect(familyViewSnapshot(state, content)).toMatchObject({ againstNow: one });
    expect(childIsDistant(state, content)).toBe(heir.distantAfter <= 2);
    expect(childIsDistant(start, content)).toBe(false);
  });

  it("the head before speaks up under the next, and the count starts over", () => {
    const quarter = world.config.family.generationYears * 4;
    const state = withFacts(
      { ...start, quarter, flagship: { ...start.flagship, offseason: true } },
      against(one, 1),
    );
    const next = updateFamily(state, content);
    expect(familyElder(next, content).tie).toBe("founder");
    expect(familyGrievances(next, content)).toEqual([]);
  });

  it("a distant child turns the first offer down, and costs two opening days a year later", () => {
    const quarter = world.config.family.generationYears * 4;
    const offseason = { ...start.flagship, offseason: true };
    const handed = updateFamily({ ...start, quarter, flagship: offseason }, content);
    const topic = familyElder(handed, content).cares[0] ?? "rules";
    const year = quarter / 4;
    const cross = Array.from({ length: heir.distantAfter }, (_, i) => against(topic, year + i));
    const from = childFrom(handed, content);
    expect(from).toBeGreaterThanOrEqual(heir.childAfterQuarters);
    expect(from).toBeLessThanOrEqual(heir.childAfterQuarters + heir.childSpreadQuarters);
    const grown = withFacts({ ...handed, quarter: quarter + from }, ...cross);
    const only = (s: GameState) => allStories(s)[0] as LifeStory;
    const offered = endTurn(
      { ...grown, flagship: { ...grown.flagship, offseason: false } },
      content,
    );
    expect(only(offered)).toMatchObject({ kind: "heir", facts: { distant: true } });
    const keep = (s: GameState) =>
      applyAction(s, content, {
        type: "chooseEvent",
        eventId: s.events.pending.find((e) => e.facts.story && e.resolution === null)?.id ?? 0,
        choiceId: "keep",
      });
    const refused = keep(offered);
    expect(only(refused)).toMatchObject({ choice: null, again: { asked: false } });
    const waiting = endTurn(refused, content);
    expect(only(waiting).choice).toBeNull();
    const asked = endTurn({ ...waiting, quarter: waiting.quarter + heir.againQuarters }, content);
    expect(asked.events.pending.find((e) => e.facts.story)?.facts.story?.chapter).toBe("again");
    const kept = only(keep(asked));
    expect(kept).toMatchObject({ choice: "kept", openingDays: heir.againDays });
    const season = kept.openingSeason ?? 0;
    const gate = (n: number) => openingDayGate(keep(asked), content, season + n);
    expect(gate(heir.againDays - 1)).toBeLessThan(1);
    expect(gate(heir.againDays)).toBe(1);
    // Left unanswered the second time, it is over.
    expect(only(endTurn(asked, content)).choice).toBe("passed");
  });
});

describe("a fan who asks for something", () => {
  const quarter = 200;
  const base = (): GameState => {
    const state = updateFanVoices({ ...start, quarter }, content);
    const old = withRegular(state, { ageWhenMet: 20, metQuarter: 20 });
    return {
      ...old,
      countries: old.countries.map((country, i) =>
        i === brazil
          ? { ...country, league: country.league ?? newLeague(content, i, 0, 500, []) }
          : country,
      ),
    };
  };
  const told = updateLifeStories(base(), content);
  const story = allStories(told)[0] as LifeStory;
  const finish = (choice: "kept" | "passed") =>
    updateLifeStories(
      {
        ...told,
        quarter: story.returnDue ?? 0,
        lifeStories: { ...told.lifeStories, running: [{ ...story, choice }] },
      },
      content,
    );

  it("only one known for decades", () => {
    expect(story).toMatchObject({ kind: "fan", countryId: "brazil", facts: { known: 45 } });
    const young = withRegular(base(), { metQuarter: quarter - fan.knownQuarters + 4 });
    expect(allStories(updateLifeStories(young, content))).toEqual([]);
  });

  it("helped, wins casual fans there; not, makes the rival's pushes stronger", () => {
    expect(storyCasual(finish("kept"), content, "brazil")).toBe(fan.casualConversion);
    expect(rivalPush(finish("passed"), "brazil", story.sportId)).toBe(fan.strengthen);
  });

  it("is paid by the fund", () => {
    const offered = endTurn(base(), content);
    const event = offered.events.pending.find((e) => e.templateId === "story-fan");
    if (!event) throw new Error("no request");
    expect(keepPrice(offered, content, event)).toBeGreaterThan(0);
  });
});

it("has words for every piece of news, memory, tie, opinion and job", () => {
  const { stands, people, stories } = en;
  const lines = (at: unknown, key: string) => (at as Record<string, string[]>)[key] ?? [];
  for (const topic of FAN_TOPICS) {
    expect(lines(stands.news, topic).length, topic).toBeGreaterThan(1);
    expect(stands.newsFacts).toHaveProperty(topic);
    expect(lines(stands.memory, topic).length > 0, topic).toBe(nearness({ topic }) > 1);
  }
  for (const tie of FAN_TIES) expect(lines(stands.first, tie).length).toBeGreaterThan(1);
  for (const topic of FAMILY_TOPICS) {
    expect(lines(people.family.says, topic)).toHaveLength(3);
    expect(people.family.after).toHaveProperty(topic);
    expect(people.family.topics).toHaveProperty(topic);
  }
  expect(Object.keys(stories.fan.ask).sort()).toEqual([...voices.jobs].sort());
  const all = [stands.news, stands.memory, stands.first, people.family.says].flatMap((group) =>
    Object.values(group).flat(),
  );
  expect(new Set(all).size).toBe(all.length);
  expect(PLAYER_INDEX).toBe(0);
});
