import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { RecapMark, TurnSnapshot } from "../../../sim";
import type { MarkHover } from "../map/WorldMap";
import { hasStory } from "../news/news";
import { SportChip } from "../sports/SportChip";
import { sportName } from "../standings/StandingsPanel";
import { ICON_GRID, RECAP_ICONS } from "./icons";
import "./recap.css";

// The turn recap in words (GDD v1.51 topic 1): the bottom bar's line (the change in fans, a count of
// each kind of mark, how many are not marked) and what a mark says when pointed at.

function RecapIcon({ kind }: { kind: keyof typeof RECAP_ICONS }) {
  return (
    <svg viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`} width={17} height={17} aria-hidden="true">
      {RECAP_ICONS[kind].map((part) => (
        <path
          key={part.d}
          d={part.d}
          fill={part.fill ?? "none"}
          stroke={part.stroke}
          strokeWidth={part.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/** What happened, in one sentence. */
export function useMarkWords(snapshot: TurnSnapshot, names: Names | null) {
  const { t } = useTranslation();
  const sport = (id: string | null) => (id ? sportName(snapshot, names, id) : "");
  return (mark: RecapMark) =>
    t(`recap.marks.${mark.reason}`, {
      country: names?.countries[mark.countryId] ?? mark.countryId,
      from: sport(mark.fromId),
      to: sport(mark.toId),
      tier: mark.tier ? t(`league.tiers.${mark.tier}`) : "",
    });
}

export function RecapLine({ snapshot, names }: { snapshot: TurnSnapshot; names: Names | null }) {
  const { t } = useTranslation();
  const words = useMarkWords(snapshot, names);
  const { recap } = snapshot;
  if (!recap) return null;
  const { counts, marks, hidden } = recap;
  const rival = marks.find((mark) => mark.kind === "leader" && mark.toId !== "player")?.toId;
  const parts: [key: string, count: number, icon: ReactNode][] = [
    ["ground", counts.ground, <RecapIcon key="icon" kind="ground" />],
    ["taken", counts.taken, <SportChip key="icon" sportId="player" size={17} />],
    ["rivalLeads", counts.rivalLeads, rival && <SportChip key="icon" sportId={rival} size={17} />],
    ["following", counts.following, <RecapIcon key="icon" kind="following" />],
    ["league", counts.league, <RecapIcon key="icon" kind="league" />],
  ];
  const told = parts.filter(([, count]) => count > 0);
  return (
    <div className="recap-line" data-testid="recap-line" data-quarter={recap.quarter}>
      <b>{t("recap.fans", { value: recap.fansChange })}</b>
      {told.length === 0 && <span>{t("recap.quiet")}</span>}
      {told.map(([key, count, icon]) => (
        <span key={key} data-kind={key} data-count={count}>
          {icon}
          {t(`recap.counts.${key}`, { count })}
        </span>
      ))}
      {hidden > 0 && <span data-kind="hidden">{t("recap.hidden", { count: hidden })}</span>}
      {/* The map's marks for a screen reader. */}
      {marks.length > 0 && (
        <ul className="sr-only" aria-label={t("recap.heading")} data-testid="recap-marks">
          {marks.map((mark) => (
            <li key={`${mark.kind}/${mark.countryId}`}>{words(mark)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A mark's sentence, over the mark the pointer is on. */
export function RecapTip({
  hover,
  snapshot,
  names,
}: {
  hover: MarkHover;
  snapshot: TurnSnapshot;
  names: Names | null;
}) {
  const { t } = useTranslation();
  const words = useMarkWords(snapshot, names);
  const mark = snapshot.recap?.marks[hover.index];
  if (!mark) return null;
  return (
    <p
      className={`recap-tip${hover.y < 90 ? " is-under" : ""}`}
      role="tooltip"
      data-testid="recap-tip"
      style={{
        left: Math.max(130, Math.min(hover.x, window.innerWidth - 130)),
        top: hover.y,
      }}
    >
      {words(mark)}
      {hasStory(snapshot, mark) && <small>{t("recap.story")}</small>}
    </p>
  );
}
