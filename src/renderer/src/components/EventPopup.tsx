import { useEffect, useState } from "react";
import type { TurnSnapshot } from "../../../sim";
import { DecisionWindow } from "../decisions/DecisionWindow";
import { asksNow } from "../decisions/decisions";
import { NewsPage } from "../news/NewsPage";
import { NewsSlip } from "../news/NewsSlip";
import { bigMoments, newsSize } from "../news/news";
import { useGameStore } from "../state/game-store";

// Event windows (GDD v1.25, v1.51): after Next Turn the turn's news comes first, on one page, then its
// decisions, in one window. A page of news cannot be skipped. The board stays as the journal.

/**
 * The decisions put away to look at the map, kept while the player looks at other screens: the window
 * opens again for one it has not asked about, such as a star once a backing slot is free, and when
 * Next Turn, which waits for every answer (GDD v1.52), brings it back.
 */
export function useLeftDecisions(snapshot: TurnSnapshot | null, revision: number) {
  const [left, setLeft] = useState<{ revision: number; ids: number[] }>({ revision, ids: [] });
  const ids = left.revision === revision ? left.ids : [];
  return {
    ids,
    asks: !!snapshot && !snapshot.outcome && asksNow(snapshot.events, ids),
    leave: (more: number[]) => setLeft({ revision, ids: [...ids, ...more] }),
    bringBack: () => setLeft({ revision, ids: [] }),
  };
}

/** The turn's cards over the map, one thing at a time: the news page, then the decision window. */
export function EventLayer({
  left,
  onHighlight,
  onBurst,
}: {
  left: ReturnType<typeof useLeftDecisions>;
  onHighlight: (countryId: string | null) => void;
  onBurst: (countryId: string) => void;
}) {
  const { snapshot } = useGameStore();
  const news = bigMoments(snapshot?.events ?? [])[0];
  // One ordinary story is a card beside the map (GDD v1.55), once the decisions are out of the way.
  const card = newsSize(snapshot?.events ?? []) === "card";
  const shown = snapshot?.outcome || (card && left.asks) ? null : (news ?? null);
  // The lead story's country is outlined on the map; the decision window outlines its own.
  const outlined = shown?.countryId ?? null;
  const told = shown?.id ?? null;
  useEffect(() => {
    if (!outlined || told === null) return;
    onHighlight(outlined);
    return () => onHighlight(null);
  }, [outlined, told, onHighlight]);
  if (!snapshot || snapshot.outcome) return null;
  if (news && !card) return <NewsPage onBurst={onBurst} />;
  if (!left.asks) return card ? <NewsSlip key={news?.id} /> : null;
  return (
    <DecisionWindow
      key={snapshot.turn}
      snapshot={snapshot}
      onLeave={left.leave}
      onHighlight={onHighlight}
    />
  );
}
