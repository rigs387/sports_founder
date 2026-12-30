import type { RecapTiming } from "../../../content/map";
import type { RecapMark, RecapMarkKind } from "../../../sim";

// How the turn recap plays (GDD v1.51 topic 2), as pure functions of the time that has passed, from 0
// to 1 of its length: the land fades, then the marks land kind by kind, good news first and lost
// ground last. All numbers are `recap` in content/map.yaml.

/** The order the kinds land in. */
export const PLAY_ORDER: readonly RecapMarkKind[] = ["following", "league", "leader", "ground"];

const share = (t: number, from: number, length: number) =>
  Math.min(1, Math.max(0, (t - from) / length));

/** When each mark lands, in the marks' own order; a turn without a kind leaves no gap for it. */
export function landings(marks: readonly Pick<RecapMark, "kind">[], timing: RecapTiming): number[] {
  const kinds = PLAY_ORDER.filter((kind) => marks.some((mark) => mark.kind === kind));
  const slot = (timing.marks.to - timing.marks.from) / Math.max(1, kinds.length);
  const placed = new Map<RecapMarkKind, number>();
  return marks.map(({ kind }) => {
    const index = placed.get(kind) ?? 0;
    placed.set(kind, index + 1);
    const total = marks.filter((mark) => mark.kind === kind).length;
    return timing.marks.from + slot * (kinds.indexOf(kind) + (index / total) * timing.spread);
  });
}

/** How far the land's fade has come. */
export const landFade = (t: number, { land }: RecapTiming) =>
  share(t, land.from, land.to - land.from);

/** A mark's size (it swells a little past full as it lands) and how far a new #1 has turned over. */
export function markAt(t: number, landsAt: number, timing: RecapTiming) {
  const p = share(t, landsAt, timing.pop) - 1;
  return {
    scale: p <= -1 ? 0 : 1 + 2.7 * p ** 3 + 1.7 * p ** 2,
    turned: share(t, landsAt + timing.turnAfter, timing.turn),
  };
}

/** Whether the recap is playing. `plays` counts the turns whose land fades, quiet ones included. */
export interface RecapPlay {
  revision: number;
  quarter: number | null;
  plays: number;
  playing: boolean;
}

/**
 * The next state once a snapshot arrives. A turn that ends in view of the map plays; one that ends on
 * another screen, or with reduced motion, shows its end state at once, as a loaded campaign does. A
 * turn with nothing to mark fades the land and keeps nobody waiting.
 */
export function nextPlay(
  last: RecapPlay,
  now: {
    revision: number;
    quarter: number | null;
    marks: number;
    onMap: boolean;
    stillMotion: boolean;
  },
): RecapPlay {
  const { revision, quarter } = now;
  if (revision === last.revision && quarter === last.quarter) return last;
  if (revision !== last.revision || quarter === null || !now.onMap || now.stillMotion)
    return { revision, quarter, plays: last.plays, playing: false };
  return { revision, quarter, plays: last.plays + 1, playing: now.marks > 0 };
}

/** The recap over, by itself or at a click: everything lands at once. */
export const finished = (play: RecapPlay): RecapPlay =>
  play.playing ? { ...play, playing: false } : play;
