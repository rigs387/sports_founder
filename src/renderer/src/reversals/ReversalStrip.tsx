import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { ReversalSnapshot, TurnSnapshot } from "../../../sim";
import { NewTag, Note, useIsNew } from "../notes/Note";
import { SportChip } from "../sports/SportChip";
import "./reversals.css";

// Reversals on the map (GDD v1.49, tech plan 2.40 step 4): one line each in a strip at the top of
// every map view, up to three; a click goes there. Two or more fold into one bar that opens to the
// lines (designer, 2026-12-29), so they never cover the map unasked. Provisional until the UI pass (tech plan 2.37
// item 12). The marks on the map itself are in WorldMap.tsx.

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  onLocate: (countryId: string) => void;
}

/** A line's words: where and why, how far it has gone, and what the player did about it. */
function useReversalWords(names: Names) {
  const { t } = useTranslation();
  const vars = (reversal: ReversalSnapshot) => ({
    country: names.countries[reversal.countryId] ?? reversal.countryId,
    sport: names.sports[reversal.sportId ?? ""] ?? "",
    ...(reversal.star !== null && { star: reversal.star, context: "star" }),
  });
  return {
    cause: (reversal: ReversalSnapshot) =>
      t(`reversals.causes.${reversal.causeId}`, vars(reversal)),
    reach: (reversal: ReversalSnapshot) =>
      reversal.chapter === "fading"
        ? t("reversals.fading", { count: reversal.yearsLeft })
        : t(`reversals.${reversal.chapter}`, { count: reversal.reached.length }),
    risk: (reversal: ReversalSnapshot) =>
      t("reversals.risk", { low: reversal.low, high: reversal.high }),
    answer: (reversal: ReversalSnapshot) =>
      t(reversal.answer ? `reversals.answers.${reversal.answer}` : "reversals.unanswered"),
  };
}

export function ReversalStrip({ snapshot, names, onLocate }: Props) {
  const { t } = useTranslation();
  const words = useReversalWords(names);
  const isNew = useIsNew(snapshot);
  const [open, setOpen] = useState(false);
  const { reversals } = snapshot;
  if (reversals.length === 0) return null;
  const folds = reversals.length > 1;
  const unanswered = reversals.filter((reversal) => reversal.answer === null).length;
  return (
    <section
      className="reversal-strip"
      data-testid="reversal-strip"
      aria-label={t("reversals.heading")}
    >
      {folds && (
        <button
          type="button"
          className="reversal-bar"
          data-testid="reversal-bar"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="reversal-chips">
            {reversals.map((reversal) => (
              <SportChip key={reversal.id} sportId={reversal.sportId ?? "player"} size={18} />
            ))}
          </span>
          <strong>
            {t("reversals.running", { count: reversals.length })}
            {isNew("losing") && <NewTag />}
          </strong>
          <b className={unanswered === 0 ? "answered" : undefined}>
            {t("reversals.unansweredCount", { count: unanswered })}
          </b>
          <i aria-hidden="true" />
        </button>
      )}
      {(open || !folds ? reversals : []).map((reversal) => (
        <button
          type="button"
          key={reversal.id}
          data-testid="reversal-line"
          data-country={reversal.countryId}
          data-answer={reversal.answer ?? "none"}
          title={t("reversals.goThere", {
            country: names.countries[reversal.countryId] ?? reversal.countryId,
          })}
          onClick={() => onLocate(reversal.countryId)}
        >
          <SportChip sportId={reversal.sportId ?? "player"} size={18} />
          <strong>
            {words.cause(reversal)}
            {reversals.length === 1 && isNew("losing") && <NewTag />}
          </strong>
          <b className={reversal.answer ? "answered" : undefined}>{words.answer(reversal)}</b>
          <small>{words.reach(reversal)}</small>
          {reversal.chapter !== "fading" && <small>{words.risk(reversal)}</small>}
        </button>
      ))}
    </section>
  );
}

/** A country card's lines: the reversals here now, and the mark an old one left. */
export function ReversalLines({
  countryId,
  snapshot,
  names,
}: {
  countryId: string;
  snapshot: TurnSnapshot;
  names: Names;
}) {
  const { t } = useTranslation();
  const words = useReversalWords(names);
  const here = snapshot.reversals.filter(
    (reversal) => reversal.countryId === countryId || reversal.reached.includes(countryId),
  );
  const mark = snapshot.reversalMarks.find((entry) => entry.countryId === countryId);
  if (here.length === 0 && !mark) return null;
  return (
    <div className="reversal-lines" data-testid="country-reversals">
      {here.length > 0 && <Note id="losing" snapshot={snapshot} />}
      {here.map((reversal) => (
        <p key={reversal.id}>
          <strong>{t("reversals.losing")}</strong> {words.cause(reversal)}
        </p>
      ))}
      {mark && <p data-mark={mark.kind}>{t(`reversals.marks.${mark.kind}`)}</p>}
    </div>
  );
}
