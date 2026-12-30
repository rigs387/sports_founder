import { useCallback, useEffect, useState } from "react";
import type { TurnSnapshot } from "../../../sim";
import { mapSettings } from "../map/model";
import { finished, nextPlay, type RecapPlay } from "./schedule";

/** The button that ends the turn: its own press finishes the recap (App.tsx). */
const NEXT_TURN = '[data-testid="end-turn"]';
/** Keys that move the focus or do nothing alone. */
const QUIET_KEYS = ["Tab", "Shift", "Control", "Alt", "Meta"];

/**
 * Plays the turn recap (GDD v1.51 topic 2): `playing` holds event windows and toasts back. It ends by
 * itself, or at once at any click or key. Next Turn finishes it too, without ending another turn.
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
    const onNext = (event: Event) =>
      event.target instanceof Element && event.target.closest(NEXT_TURN) !== null;
    const onClick = (event: MouseEvent) => {
      if (!onNext(event)) finish();
    };
    const onKey = (event: KeyboardEvent) => {
      if (QUIET_KEYS.includes(event.key)) return;
      // Enter or Space on Next Turn is a press of the button, which arrives as a click.
      if (onNext(event) && (event.key === "Enter" || event.key === " ")) return;
      finish();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [playing, plays, finish]);
  return { playing, plays, finish };
}
