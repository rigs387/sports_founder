import { useCallback, useEffect, useState } from "react";
import type { TurnSnapshot } from "../../../sim";
import { mapSettings } from "../map/model";
import { finished, nextPlay, type RecapPlay } from "./schedule";

/**
 * Plays the turn recap (GDD v1.51 topic 2): `playing` holds event windows and Next Turn back. It ends
 * by itself, or at once at Escape (GDD v1.52); no click skips it.
 */
export function useRecap(snapshot: TurnSnapshot | null, revision: number, onMap: boolean) {
  const [last, setPlay] = useState<RecapPlay>({
    revision,
    quarter: snapshot?.recap?.quarter ?? null,
    plays: 0,
    playing: false,
  });
  // Worked out while rendering, so no event window shows for a frame before the recap begins.
  const play = nextPlay(last, {
    revision,
    quarter: snapshot?.recap?.quarter ?? null,
    marks: snapshot?.recap?.marks.length ?? 0,
    onMap,
    stillMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  if (play !== last) setPlay(play);
  const { playing, plays } = play;
  const finish = useCallback(() => setPlay(finished), []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each turn's recap has its own clock
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(finish, mapSettings.recap.seconds * 1000);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [playing, plays, finish]);
  return { playing, plays };
}
