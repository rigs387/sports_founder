import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadMapSettings } from "../src/content/map";
import en from "../src/renderer/src/i18n/locales/en.json";
import { MARK, type MarkRow, placeRows } from "../src/renderer/src/recap/layout";
import {
  finished,
  landFade,
  landings,
  markAt,
  nextPlay,
  PLAY_ORDER,
  type RecapPlay,
} from "../src/renderer/src/recap/schedule";
import type { RecapMark, RecapMarkKind } from "../src/sim";

// How the turn recap plays (GDD v1.51 topic 2, build plan 2.42 step 2): the order and timing of the
// marks, when it waits and when it does not, finishing early, and where marks sit. The screen itself
// is the smoke test's `recap` step.

const settingsText = readFileSync("content/map.yaml", "utf8");
const timing = loadMapSettings(settingsText).recap;
const marksOf = (...kinds: RecapMarkKind[]) => kinds.map((kind) => ({ kind }));
/** As the sim lists them: lost ground first, leagues last. */
const busy = marksOf("ground", "ground", "leader", "leader", "following", "following", "league");

describe("the turn recap's order and timing", () => {
  it("lands followings, leagues, new #1s and lost ground last, a kind in its own order", () => {
    const times = landings(busy, timing);
    const order = busy
      .map((mark, i) => ({ ...mark, i, at: times[i] ?? 0 }))
      .sort((a, b) => a.at - b.at);
    expect(order.map(({ kind }) => kind)).toEqual([
      "following",
      "following",
      "league",
      "leader",
      "leader",
      "ground",
      "ground",
    ]);
    expect(order.map(({ i }) => i)).toEqual([4, 5, 6, 2, 3, 0, 1]);
  });

  it("lasts two seconds, with the land first and everything done by the end", () => {
    expect(timing.seconds).toBe(2);
    expect(landFade(0, timing)).toBe(0);
    expect(landFade(1, timing)).toBe(1);
    // Every mix of kinds, twelve marks of them, so the latest landing there can be.
    for (let mix = 1; mix < 16; mix += 1) {
      const kinds = PLAY_ORDER.filter((_, i) => mix & (1 << i));
      const marks = marksOf(
        ...Array.from({ length: 12 }, (_, i) => kinds[i % kinds.length] ?? "league"),
      );
      for (const at of landings(marks, timing)) {
        expect(at).toBeGreaterThan(timing.land.from);
        expect(markAt(0, at, timing).scale).toBe(0);
        expect(markAt(1, at, timing).scale).toBeCloseTo(1);
      }
      marks.forEach(({ kind }, i) => {
        if (kind === "leader")
          expect(markAt(1, landings(marks, timing)[i] ?? 0, timing).turned).toBe(1);
      });
    }
  });

  it("shows the old leader before the chip turns over", () => {
    const at = 0.5;
    expect(markAt(at + timing.turnAfter, at, timing).turned).toBe(0);
    expect(markAt(at + timing.turnAfter + timing.turn / 2, at, timing).turned).toBeCloseTo(0.5);
  });

  it("refuses timing that would run past the end", () => {
    const late = settingsText.replace(
      /marks: \{ from: 0\.25, to: 0\.85 \}/,
      "marks: { from: 0.25, to: 0.95 }",
    );
    expect(late).not.toBe(settingsText);
    expect(() => loadMapSettings(late)).toThrow(/before the recap ends/);
  });
});

describe("when the turn recap plays", () => {
  const start: RecapPlay = { revision: 1, quarter: 4, plays: 0, playing: false };
  const turn = { revision: 1, quarter: 5, marks: 3, onMap: true, stillMotion: false };

  it("plays a turn that ends in view of the map, once", () => {
    const play = nextPlay(start, turn);
    expect(play).toMatchObject({ playing: true, plays: 1 });
    // An action during it brings a new snapshot of the same turn.
    expect(nextPlay(play, turn)).toBe(play);
    const done = finished(play);
    expect(done).toMatchObject({ playing: false, plays: 1 });
    expect(finished(done)).toBe(done);
    expect(nextPlay(done, turn)).toBe(done);
  });

  it("fades the land on a quiet turn and waits for nobody", () => {
    expect(nextPlay(start, { ...turn, marks: 0 })).toMatchObject({ playing: false, plays: 1 });
  });

  it("shows the end state at once off the map, with reduced motion and after a load", () => {
    for (const now of [
      { ...turn, onMap: false },
      { ...turn, stillMotion: true },
      { ...turn, revision: 2 },
    ])
      expect(nextPlay(start, now)).toMatchObject({ playing: false, plays: 0, quarter: 5 });
    // A load in the middle of a recap ends it.
    const playing = nextPlay(start, turn);
    expect(nextPlay(playing, { ...turn, revision: 2 })).toMatchObject({ playing: false, plays: 1 });
  });
});

describe("where the marks sit", () => {
  const row = (countryId: string, x: number, y: number, more: Partial<MarkRow> = {}): MarkRow => ({
    countryId,
    x,
    y,
    count: 1,
    busy: false,
    below: false,
    ...more,
  });

  it("sits on a country with nothing else on it, and is lifted off one that has", () => {
    const places = placeRows(
      [
        row("free", 100, 100),
        row("ringed", 300, 100, { busy: true }),
        row("speaking", 500, 100, { busy: true, below: true }),
      ],
      MARK.size,
    );
    expect(places.get("free")).toEqual({ dx: 0, dy: 0 });
    // Clear of a ring's count and a pennant's top, 17 pixels up.
    expect((places.get("ringed")?.dy ?? 0) + MARK.size / 2).toBeLessThan(-17);
    expect(places.get("speaking")?.dy).toBeGreaterThan(0);
  });

  it("keeps twelve crowded marks apart", () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      row(`c${i}`, 200 + (i % 4) * 14, 200 + Math.floor(i / 4) * 14, {
        busy: i % 2 === 0,
        count: i === 0 ? 2 : 1,
      }),
    );
    const places = placeRows(rows, MARK.size);
    const boxes = rows.map((r) => {
      const { dx, dy } = places.get(r.countryId) ?? { dx: 0, dy: 0 };
      return { x: r.x + dx, y: r.y + dy, half: (r.count * (MARK.size + MARK.gap) - MARK.gap) / 2 };
    });
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= a.half + b.half || Math.abs(a.y - b.y) >= MARK.size).toBe(
          true,
        );
    });
  });
});

it("has a sentence for everything a mark can say", () => {
  const reasons: Record<RecapMark["reason"], true> = {
    reversalStarted: true,
    reversalSpread: true,
    leagueSteppedDown: true,
    leagueFolded: true,
    levelLost: true,
    leaderChanged: true,
    firstFollowing: true,
    leagueFormed: true,
    leaguePromoted: true,
  };
  expect(Object.keys(en.recap.marks).sort()).toEqual(Object.keys(reasons).sort());
});
