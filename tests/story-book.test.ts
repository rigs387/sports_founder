import { describe, expect, it } from "vitest";
import { BOOK_EVENTS, type BookEventKind } from "../src/content";
import en from "../src/renderer/src/i18n/locales/en.json";
import { drawing, drawingOf, landHeight, NOTES_PER_KIND } from "../src/renderer/src/sport/drawings";
import {
  createCampaign,
  endTurn,
  type GameState,
  type Landmark,
  landmarks,
  storyBookSnapshot,
} from "../src/sim";
import { setupFor, world } from "./helpers";

// The book of the sport (GDD v1.63, build plan 2.55): which turning points are told, and where the
// chapters begin.

const ANCHOR = "austria";
const START = world.config.calendar.startYear;
const settings = world.config.storyBook;
const base = endTurn(createCampaign(world, setupFor(11, ANCHOR)), world);

/** The campaign some years on, with these landmarks: [in-game year from the start, landmark]. */
const later = (years: number, list: Landmark[]): GameState => ({
  ...base,
  turn: years * 4 + 1,
  quarter: years * 4,
  landmarks: [...list].sort((a, b) => a.quarter - b.quarter),
});
const at = (year: number, quarter = 3) => ({
  turn: year * 4 + quarter + 1,
  quarter: year * 4 + quarter,
});
const champion = (year: number, clubId: number): Landmark => ({
  kind: "seasonChampion",
  ...at(year, 2),
  countryId: ANCHOR,
  season: year + 1,
  clubId,
});
const abroad = (year: number, countryId = "germany"): Landmark => ({
  kind: "leagueFormed",
  ...at(year, 0),
  countryId,
  reformed: false,
});
const reversal = (year: number, atStake: number): Landmark => ({
  kind: "reversalStarted",
  ...at(year, 0),
  reversalId: year,
  causeId: "underdog-run",
  sportId: "soccer",
  countryId: "italy",
  atStake,
});
const told = (state: GameState) =>
  storyBookSnapshot(state, world).chapters.flatMap((chapter) => chapter.events);
const kinds = (state: GameState) => told(state).map((event) => event.kind);

describe("the book of the sport", () => {
  it("begins with the founding, in one chapter still being lived", () => {
    const { chapters } = storyBookSnapshot(later(0, []), world);
    expect(chapters).toHaveLength(1);
    expect(chapters[0]).toMatchObject({
      fromYear: START,
      toYear: START,
      current: true,
      fansFrom: null,
    });
    expect(chapters[0]?.opener.kind).toBe("founded");
  });

  it("tells a first once, and only the weightiest two of a year", () => {
    const state = later(6, [
      champion(0, 1),
      champion(1, 2),
      abroad(5),
      abroad(5, "italy"),
      { kind: "rankOneTaken", ...at(5, 1) },
      reversal(5, 1000),
    ]);
    expect(kinds(state)).toEqual(["founded", "firstChampion", "firstAbroad", "rankOneTaken"]);
  });

  it("tells a repeat only when it is bigger and the book has been quiet", () => {
    const state = later(20, [
      reversal(4, 1000),
      reversal(8, 1000 * settings.bigger - 1),
      reversal(12, 1000 * settings.bigger),
    ]);
    const shown = told(state).filter((event) => event.kind === "reversal");
    expect(shown.map((event) => event.year - START)).toEqual([4, 12]);
    expect(shown.every((event) => event.bad)).toBe(true);
    const rushed = later(20, [reversal(4, 1000), reversal(5, 90_000)]);
    expect(told(rushed).filter((event) => event.kind === "reversal")).toHaveLength(1);
  });

  it("counts a run of titles up while it lasts, in the year it beat every other", () => {
    const run = (titles: number) =>
      told(
        later(12, [
          champion(0, 1),
          ...Array.from({ length: titles }, (_, i) => champion(4 + i, 3)),
        ]),
      ).find((event) => event.kind === "titleRun");
    expect(run(settings.streak - 1)).toBeUndefined();
    expect(run(settings.streak)?.facts.count).toBe(settings.streak);
    const longer = run(settings.streak + 2);
    expect(longer?.year).toBe(run(settings.streak)?.year);
    expect(longer?.facts).toMatchObject({
      count: settings.streak + 2,
      fromYear: START + 4,
      toYear: START + 4 + settings.streak + 1,
    });
  });

  it("starts no chapter before the last is old enough, and covers every year once", () => {
    const state = later(30, [
      champion(0, 1),
      abroad(settings.chapterYears - 1),
      { kind: "rankOneTaken", ...at(10) },
      landmarks.rankOneLost(51, 12 * 4, "soccer"),
      reversal(22, 1000),
    ]);
    const { chapters } = storyBookSnapshot(state, world);
    expect(chapters.map((chapter) => chapter.opener.kind)).toEqual([
      "founded",
      "rankOneTaken",
      "reversal",
    ]);
    for (const [i, chapter] of chapters.entries())
      expect(chapter.fromYear).toBe(i === 0 ? START : (chapters[i - 1]?.toYear ?? 0) + 1);
    // A chapter with a loss in it is remembered by it.
    expect(chapters[1]?.note.kind).toBe("rankOneLost");
    expect(chapters.map((chapter) => chapter.current)).toEqual([false, false, true]);
  });

  it("never takes back what a past year put in", () => {
    const all = [
      champion(0, 1),
      abroad(3),
      reversal(6, 1000),
      { kind: "rankOneTaken", ...at(9) } as Landmark,
      reversal(12, 5000),
      landmarks.rankOneLost(60, 59, "soccer"),
    ];
    const full = told(later(20, all));
    for (const years of [4, 7, 10, 13]) {
      const then = told(
        later(
          years,
          all.filter((l) => l.quarter < years * 4),
        ),
      );
      expect(full.slice(0, then.length)).toEqual(then);
    }
  });
});

describe("the book's words and pictures", () => {
  const { events, notes, chapters, firstChapter } = en.sport.book;
  it("has a title, a line, notes and a drawing for every kind of event", () => {
    for (const kind of BOOK_EVENTS) {
      const words: Record<string, string> = events[kind];
      expect(words.title ?? words.title_other, kind).toBeTruthy();
      expect(words.line, kind).toBeTruthy();
      expect(notes[kind], kind).toHaveLength(NOTES_PER_KIND);
      expect(drawing(drawingOf(kind, "factory")).length, kind).toBeGreaterThan(0);
    }
  });
  it("names every chapter a campaign can open", () => {
    const named = new Set(Object.keys(chapters));
    const opens: BookEventKind[] = [...settings.opens, ...settings.opensLong];
    expect(opens.filter((kind) => !named.has(kind))).toEqual([]);
    expect(Object.keys(firstChapter).sort()).toEqual([...world.identity.birthplaces].sort());
  });
  it("raises the land with the sport's share of the world", () => {
    expect(landHeight(0, 8e9)).toBe(0);
    expect(landHeight(30_000, 8e9)).toBeLessThan(landHeight(3e9, 8e9));
    expect(landHeight(8e9, 8e9)).toBe(1);
  });
});
