import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { sportColor } from "../sports/palette";
import { SportChip } from "../sports/SportChip";
import { coloredSports, spreadLabels } from "./chart-layout";
import "./standings.css";

// Standings (GDD v1.35): the player's sport against the rival sports. Every number comes from
// the snapshot; the chart is the world Fandom Score of each sport by recorded year.

/** The chart's widest drawing and the narrowest it is laid out for, in pixels. */
const CHART_WIDTH = 640;
const MIN_CHART_WIDTH = 300;
/** The least space between two end labels, in chart units. */
const LABEL_GAP = 17;

/** A sport's display name: the player's own, or the rival's. */
export function sportName(snapshot: TurnSnapshot, names: Names | null, sportId: string): string {
  return sportId === "player" ? snapshot.identity.sportName : (names?.sports[sportId] ?? sportId);
}

/** The world Fandom Score of each sport by recorded year; the retrospective shows it too. */
export function StandingsChart({
  snapshot,
  names,
  testId = "standings-chart",
}: {
  snapshot: TurnSnapshot;
  names: Names | null;
  testId?: string;
}) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  // The chart draws at its width on screen, so its text keeps its size in a narrow window.
  const [figure, setFigure] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(CHART_WIDTH);
  useEffect(() => {
    if (!figure) return;
    const observer = new ResizeObserver(([entry]) => {
      const measured = Math.round(entry?.contentRect.width ?? 0);
      if (measured > 0) setWidth(Math.min(CHART_WIDTH, Math.max(MIN_CHART_WIDTH, measured)));
    });
    observer.observe(figure);
    return () => observer.disconnect();
  }, [figure]);
  const series = snapshot.standings.series;
  const sports = snapshot.standings.sports.map((s) => s.sportId);
  if (series.length < 2) return <p className="standings-empty">{t("standings.noHistory")}</p>;
  const colored = coloredSports(snapshot);
  const visible = sports.filter((id) => !hidden.has(id));
  // Grey lines first, so the colored ones sit on top.
  const drawn = [
    ...visible.filter((id) => !colored.has(id)),
    ...visible.filter((id) => colored.has(id)),
  ];
  const height = 240;
  const pad = { left: 52, right: 132, top: 12, bottom: 26 };
  const max = Math.max(1, ...series.flatMap((point) => visible.map((id) => point.scores[id] ?? 0)));
  const x = (i: number) => pad.left + (i / (series.length - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - v / max) * (height - pad.top - pad.bottom);
  const compact = (value: number) => t("format.compact", { value });
  const first = series[0]?.year ?? 0;
  const last = series.at(-1)?.year ?? 0;
  const endX = x(series.length - 1);
  const ends = drawn.map((id) => y(series.at(-1)?.scores[id] ?? 0));
  const labels = spreadLabels(ends, LABEL_GAP, pad.top + 4, height - pad.bottom);
  // Passes between sports both on the chart (hidden sports' marks go with their lines).
  const passes = snapshot.standings.passes.filter(
    (pass) => !hidden.has(pass.sportId) && !hidden.has(pass.passedId),
  );
  const toggle = (id: string) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <div className="standings-figure" ref={setFigure}>
      <svg
        className="standings-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t("standings.chartLabel", { from: first, to: last })}
        data-testid={testId}
        data-lines={drawn.length}
      >
        {[0, 0.5, 1].map((share) => (
          <g key={share}>
            <line
              className="standings-grid"
              x1={pad.left}
              x2={width - pad.right}
              y1={y(max * share)}
              y2={y(max * share)}
            />
            <text
              className="standings-axis"
              x={pad.left - 6}
              y={y(max * share) + 4}
              textAnchor="end"
            >
              {compact(max * share)}
            </text>
          </g>
        ))}
        <text className="standings-axis" x={pad.left} y={height - 6}>
          {first}
        </text>
        <text className="standings-axis" x={endX} y={height - 6} textAnchor="end">
          {last}
        </text>
        {drawn.map((id, index) => {
          const points = series.map((point, i) => `${x(i)},${y(point.scores[id] ?? 0)}`).join(" ");
          const lead = colored.has(id);
          const endY = ends[index] ?? 0;
          const labelY = labels[index] ?? endY;
          return (
            <g key={id} data-sport={id} data-colored={lead}>
              {lead && <polyline className="standings-halo" points={points} />}
              <polyline
                className={lead ? "standings-line" : "standings-line rest"}
                points={points}
                stroke={lead ? sportColor(id) : "var(--sport-rest)"}
              />
              <circle
                className="standings-end"
                cx={endX}
                cy={endY}
                r={lead ? 4 : 2.5}
                fill={lead ? sportColor(id) : "var(--sport-rest)"}
              />
              {Math.abs(labelY - endY) > 2 && (
                <polyline
                  className="standings-leader"
                  points={`${endX + 5},${endY} ${endX + 9},${labelY - 4} ${endX + 11},${labelY - 4}`}
                />
              )}
              <text
                className={lead ? "standings-label" : "standings-label rest"}
                x={endX + 13}
                y={labelY}
              >
                {sportName(snapshot, names, id)}
              </text>
            </g>
          );
        })}
        {/* The hover layer: one band a year, its title the year's scores. */}
        {series.map((point, i) => (
          <rect
            key={point.year}
            className="standings-hit"
            x={x(i) - (width - pad.left - pad.right) / (series.length - 1) / 2}
            y={pad.top}
            width={(width - pad.left - pad.right) / (series.length - 1)}
            height={height - pad.top - pad.bottom}
          >
            <title>
              {t("standings.year", {
                year: point.year,
                scores: visible
                  .map((id) =>
                    t("standings.yearScore", {
                      sport: sportName(snapshot, names, id),
                      score: compact(point.scores[id] ?? 0),
                    }),
                  )
                  .join("\n"),
              })}
            </title>
          </rect>
        ))}
        {/* A sport passing another worldwide (GDD v1.47 topic 5.4): a dated mark on the passer,
            above the hover layer so its own title shows. */}
        {passes.map((pass) => {
          const i = series.findIndex((point) => point.year === pass.year);
          const score = series[i]?.scores[pass.sportId];
          if (i < 0 || score === undefined) return null;
          const lead = colored.has(pass.sportId);
          return (
            <g
              key={`${pass.year}/${pass.sportId}/${pass.passedId}`}
              className="standings-pass"
              data-testid="standings-pass"
              data-sport={pass.sportId}
            >
              <rect
                x={x(i) - 3.5}
                y={y(score) - 3.5}
                width={7}
                height={7}
                transform={`rotate(45 ${x(i)} ${y(score)})`}
                stroke={lead ? sportColor(pass.sportId) : "var(--sport-rest)"}
              />
              <title>
                {t("standings.pass", {
                  year: pass.year,
                  sport: sportName(snapshot, names, pass.sportId),
                  other: sportName(snapshot, names, pass.passedId),
                })}
              </title>
            </g>
          );
        })}
      </svg>
      <fieldset className="standings-legend">
        <legend className="sr-only">{t("standings.legend")}</legend>
        {sports.map((id) => (
          <button
            type="button"
            key={id}
            data-testid={`${testId}-toggle`}
            data-sport={id}
            aria-pressed={!hidden.has(id)}
            title={t(hidden.has(id) ? "standings.show" : "standings.hide", {
              sport: sportName(snapshot, names, id),
            })}
            onClick={() => toggle(id)}
          >
            <SportChip sportId={id} size={14} />
            {sportName(snapshot, names, id)}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** The Standings panel, opened from the top bar's Fandom Score. */
export function StandingsPanel({
  snapshot,
  names,
  open,
  onClose,
}: {
  snapshot: TurnSnapshot;
  names: Names | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  const { win } = snapshot;
  return (
    <dialog
      ref={dialog}
      className="standings-dialog"
      data-testid="standings"
      aria-labelledby="standings-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <span className="eyebrow">{t("standings.eyebrow")}</span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("standings.close")}
          onClick={onClose}
        >
          &times;
        </button>
      </header>
      <h2 id="standings-heading">{t("standings.heading", { rank: win.rank })}</h2>
      <p className="standings-hold" data-testid="standings-hold">
        {win.won
          ? t("win.won", { turn: win.won.turn })
          : t("standings.hold", {
              held: win.turnsHeld,
              needed: win.holdTurns,
              tier: win.requiredTier,
            })}
      </p>
      <table className="standings-table">
        <thead>
          <tr>
            <th scope="col">{t("standings.sport")}</th>
            <th scope="col">{t("standings.score")}</th>
            <th scope="col">{t("standings.casual")}</th>
            <th scope="col">{t("standings.hardcore")}</th>
            <th scope="col">{t("standings.numberOne")}</th>
            <th scope="col">{t("standings.change", { count: snapshot.directionYears })}</th>
          </tr>
        </thead>
        <tbody>
          {snapshot.standings.sports.map((sport) => {
            const { change, direction } = sport;
            const swing = snapshot.swings.find((s) => s.sportId === sport.sportId);
            return (
              <tr
                key={sport.sportId}
                data-sport={sport.sportId}
                data-direction={direction ?? "none"}
              >
                <th scope="row">
                  <SportChip sportId={sport.sportId} />
                  {sportName(snapshot, names, sport.sportId)}
                  {swing && (
                    <small className="standings-swing" data-swing={swing.boom ? "boom" : "slump"}>
                      {t(swing.boom ? "swings.boom" : "swings.slump", { year: swing.sinceYear })}
                    </small>
                  )}
                </th>
                <td>{t("format.compact", { value: sport.fandomScore })}</td>
                <td>{t("format.compact", { value: sport.casual })}</td>
                <td>{t("format.compact", { value: sport.hardcore })}</td>
                <td>{sport.numberOne}</td>
                <td className={direction ? `standings-direction ${direction}` : undefined}>
                  {change === null || direction === null
                    ? "—"
                    : t("standings.changeValue", { value: change, context: direction })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <StandingsChart snapshot={snapshot} names={names} />
      <p className="standings-note">{t("standings.note")}</p>
    </dialog>
  );
}
