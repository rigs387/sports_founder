import { describe, expect, it } from "vitest";
import { withoutSwings } from "../src/runner/content-from-disk";
import {
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  eventRecordSchema,
  type GameState,
  honorPoints,
  isLegend,
  landmarks,
  newRivalStars,
  offerRivalChampionshipCards,
  offerRivalNewsCards,
  type RivalStar,
  reversalStar,
  runTurns,
  serializeSave,
  snapshot,
  startReversal,
  updateRivalStars,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// Rival stars (GDD v1.50 topic 3, build plan 2.41 step 4): who they are, what they win, how they
// leave, and that nothing in the world changes because of them.

const settings = world.config.rivalStars;
const quiet = withConfig(world, (config) => {
  config.reversals.start.chancePerQuietYear = 0;
});
const start = createCampaign(quiet, setupFor(4, "nigeria"));
const stars = (state: GameState) => [...state.rivalStars.active, ...state.rivalStars.past];
const placesFilled = (state: GameState) =>
  Object.fromEntries(
    Object.keys(settings.places).map((id) => [
      id,
      state.rivalStars.active.filter((s) => s.sportId === id).length,
    ]),
  );

/** The stars' own turns alone, `years` from the start, with the world standing still. */
function live(state: GameState, years: number): GameState {
  let next = state;
  for (let i = 0; i < years * 4; i += 1)
    next = updateRivalStars({ ...next, quarter: next.quarter + 1 }, quiet, next.quarter);
  return next;
}
const century = live(start, 100);

describe("rival stars", () => {
  it("fill each sport's places from the start, and stay filled for a century", () => {
    expect(placesFilled(start)).toEqual(settings.places);
    expect(placesFilled(century)).toEqual(settings.places);
    expect(new Set(stars(century).map((s) => s.name)).size).toBe(stars(century).length);
    // Born where the sport is: no cricketer from a country without cricket.
    for (const star of stars(century)) {
      const s = start.sports.findIndex((sport) => sport.id === star.sportId);
      const home = start.countries[countryIndex(world, star.countryId)];
      expect(home?.fans[s]?.hardcore ?? 0).toBeGreaterThan(0);
    }
  });

  it("win one Player of the Year a sport a year, and MVPs only with the champions, from the first quarter", () => {
    for (const sportId of Object.keys(settings.places)) {
      const years = stars(century)
        .filter((s) => s.sportId === sportId)
        .flatMap((s) => s.awardYears)
        .sort((a, b) => a - b);
      expect(years).toEqual(Array.from({ length: 100 }, (_, i) => 2026 + i));
    }
    const { championships } = century.rivalStars;
    expect(Math.min(...championships.map((e) => e.quarter))).toBe(0);
    // Every edition has a final in its sport's own scale (GDD v1.52), an outsider's told as an upset.
    for (const { sportId, championId, final } of championships) {
      if (!final) throw new Error(`${sportId} has an edition without a final`);
      expect(final.runnerUpId).not.toBe(championId);
      const scale = settings.finals.scores[sportId];
      const played =
        final.kind === "upset" ? [scale?.thriller, scale?.tight] : [scale?.[final.kind]];
      const [won, lost] = final.score;
      expect(
        played.some(
          (s) =>
            s &&
            lost >= s.loser[0] &&
            lost <= s.loser[1] &&
            won - lost >= s.margin[0] &&
            won - lost <= s.margin[1],
        ),
      ).toBe(true);
    }
    expect(new Set(championships.map((e) => e.final?.kind)).size).toBe(4);
    for (const edition of championships) {
      const mvp = stars(century).find((s) => s.id === edition.mvpId);
      expect(mvp).toMatchObject({ sportId: edition.sportId, countryId: edition.championId });
      expect(mvp?.mvpYears).toContain(2026 + Math.floor(edition.quarter / 4));
    }
    // Two sports have no world championship.
    expect(new Set(championships.map((e) => e.sportId)).size).toBe(6);
  });

  it("take a reversal's recorded champion, never a second draw", () => {
    const quarter = 4 * (2042 - 2026) + 1;
    const edition = {
      sportId: "soccer",
      quarter,
      hostId: "japan",
      championId: "japan",
      runnerUpId: "brazil",
      underdogId: null,
    };
    const state = {
      ...start,
      quarter,
      reversals: { ...start.reversals, championships: [edition] },
    };
    const after = updateRivalStars(state, quiet, quarter - 1);
    expect(after.rivalStars.championships).toMatchObject([
      { sportId: "soccer", championId: "japan" },
    ]);
    expect(placesFilled(after)).toEqual(settings.places);
  });

  it("retire as legends on honor points, once each", () => {
    const legends = century.landmarks.filter((l) => l.kind === "rivalLegendRetired");
    const earned = century.rivalStars.past.filter((s) => isLegend(s, world));
    expect(legends.map((l) => l.starId).sort((a, b) => a - b)).toEqual(
      earned.map((s) => s.id).sort((a, b) => a - b),
    );
    expect(earned.length).toBeGreaterThan(10);
    expect(honorPoints({ mvpYears: [2030, 2034], awardYears: [2031] }, world)).toBe(7);
  });

  it("name a once-in-a-generation star: the best in the sport, and in the reversal's country", () => {
    const begun = startReversal(start, quiet, {
      causeId: "generational-star",
      sportId: "soccer",
      countryId: "japan",
    });
    const id = begun.reversals.running[0]?.id ?? 0;
    const named = endTurn(begun, quiet);
    const star = reversalStar(named, id) as RivalStar;
    expect(star).toMatchObject({ sportId: "soccer", countryId: "japan", leftYear: null });
    const rivals = named.rivalStars.active.filter((s) => s.sportId === "soccer");
    expect(star.skill).toBe(Math.max(...rivals.map((s) => s.skill)));
    expect(placesFilled(named)).toEqual(settings.places);
    const card = named.events.pending.find((e) => e.templateId === "reversal-generational-star");
    expect(card?.facts.reversal?.star).toBe(star.name);
    expect(snapshot(named, quiet).reversals[0]?.star).toBe(star.name);
    expect(checkInvariants(named, quiet)).toEqual([]);
    // The same person a turn later.
    expect(reversalStar(endTurn(named, quiet), id)?.id).toBe(star.id);
  });

  it("change no fan number but by a boom or slump: another cast plays the same campaign", () => {
    const calm = withoutSwings(world);
    const other: GameState = {
      ...createCampaign(world, setupFor(4, "nigeria")),
      rivalStars: newRivalStars(99, world, start.countries, start.sports, 0),
    };
    const a = runTurns(createCampaign(world, setupFor(4, "nigeria")), calm, 60);
    const b = runTurns(other, calm, 60);
    expect(a.rivalStars.active).not.toEqual(b.rivalStars.active);
    expect(b.countries).toEqual(a.countries);
    expect(b.rivalLeagues).toEqual(a.rivalLeagues);
  });

  it("are news as a legend's farewell and on the championship's card", () => {
    const legend = century.rivalStars.past.find((s) => isLegend(s, world)) as RivalStar;
    const known: GameState = {
      ...century,
      landmarks: [landmarks.rivalLegendRetired(1, century.quarter, legend)],
      countries: century.countries.map((c) => ({
        ...c,
        fans: c.fans.map((f, i) => (i === 0 ? { ...f, casual: 50_000 } : f)),
      })),
    };
    const news = offerRivalNewsCards(known, quiet, [], { ...known.events, pending: [] }).pending[0];
    expect(news?.templateId).toBe("rival-legend-retired");
    expect(news?.facts.rivalNews?.legend).toEqual({
      name: legend.name,
      mvps: legend.mvpYears.length,
      awards: legend.awardYears.length,
    });
    expect(JSON.stringify(eventRecordSchema.parse(news))).toBe(JSON.stringify(news));

    const edition = century.rivalStars.championships.find((e) => e.sportId === "soccer");
    if (!edition) throw new Error("no soccer championship");
    const told = offerRivalChampionshipCards(
      { ...known, ppTier: 3 },
      quiet,
      [landmarks.rivalTournament(1, edition.quarter + 1, "soccer", 2030)],
      { ...known.events, pending: [] },
      1,
    ).pending[0];
    expect(told?.facts.rivalChampion?.countryId).toBe(edition.championId);
    expect(told?.facts.rivalChampion?.final?.score).toEqual(edition.final?.score);
    expect(JSON.stringify(eventRecordSchema.parse(told))).toBe(JSON.stringify(told));
  });

  it("are saved, and an older save meets its first ones as it loads", () => {
    const played = runTurns(start, quiet, 20);
    const saved = serializeSave(played);
    expect(serializeSave(deserializeSave(saved, quiet))).toBe(saved);
    const { rivalStars: _, ...older } = JSON.parse(saved).state;
    const loaded = deserializeSave(
      JSON.stringify({ formatVersion: JSON.parse(saved).formatVersion, state: older }),
      quiet,
    );
    expect(placesFilled(loaded)).toEqual(settings.places);
    expect(loaded.rivalStars.past).toEqual([]);
  });
});
