import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { CountrySnapshot, TurnSnapshot } from "../../../sim";
import { mapSettings } from "../map/model";
import { useRivalLeagueWords } from "../rival-leagues/words";
import { sportName } from "../standings/StandingsPanel";
import {
  barelyReached,
  FOCUS_GLYPH,
  fundIncome,
  fundTotals,
  type LensView,
  rivalLeagueIn,
} from "./lens";
import "./lens.css";

interface Props {
  view: LensView;
  snapshot: TurnSnapshot;
  names: Names;
  /** The open country card's country: the key folds into a bar above the card. */
  selected: string | null;
  onSelect: (countryId: string) => void;
  /** Pointing at a listed country shows what pointing at it on the map does. */
  onPoint: (countryId: string | null) => void;
}

/** A lens's key (GDD v1.48): on the right of the map, or a slim bar while a country card is open. */
export function LensKey(props: Props) {
  return props.selected ? <FoldedKey {...props} /> : <FullKey {...props} />;
}

/** The strings that differ when the key shows a rival's leagues (GDD v1.50). */
const listKey = (view: LensView) =>
  view.sportId === "player" ? `lens.${view.id}` : "lens.rivalHealth";

/** What the list says beside a country's name. */
function useListValue(view: LensView, snapshot: TurnSnapshot) {
  const { t } = useTranslation();
  const words = useRivalLeagueWords();
  const total = view.id === "finances" ? fundTotals(snapshot).total : 0;
  return (country: CountrySnapshot): string => {
    if (view.sportId !== "player") {
      const league = rivalLeagueIn(country, view.sportId);
      return league ? words.short(league) : "";
    }
    switch (view.id) {
      case "health":
        return t(`lens.health.reasons.${country.league?.trouble.reason ?? "recovering"}`);
      case "finances":
        return t("lens.share", {
          value: country.league && total > 0 ? fundIncome(country.league) / total : 0,
        });
      case "spread":
        return barelyReached(country)
          ? t("lens.spread.barelyShort")
          : t("lens.spread.there", { value: country.spread.level });
      case "affinity":
        return t("lens.affinity.strong", { value: country.share });
    }
  };
}

function FullKey({ view, snapshot, names, onSelect, onPoint }: Props) {
  const { t } = useTranslation();
  const value = useListValue(view, snapshot);
  const byId = new Map(snapshot.countries.map((country) => [country.countryId, country]));
  const fund = view.id === "finances" ? fundTotals(snapshot) : null;
  const shown = view.listed.slice(0, mapSettings.lenses.shown);
  const more = view.listed.length - shown.length;
  return (
    <section
      className="lens-key"
      data-testid="lens-key"
      data-lens={view.id}
      data-sport={view.sportId}
      aria-label={t("lens.keyLabel")}
    >
      <header>
        <span>
          {t(`${listKey(view)}.heading`, { sport: sportName(snapshot, names, view.sportId) })}
        </span>
        <span>{t(`lens.${view.id}.count`)}</span>
      </header>
      <ul>
        {view.classes.map((row) => (
          <li key={row.id} data-class={row.id} data-count={view.counts.get(row.id) ?? 0}>
            <i
              className={row.id === "watch" ? "lens-ring" : "lens-swatch"}
              style={
                row.id === "watch"
                  ? { borderColor: `var(${row.color})` }
                  : { background: `var(${row.color})` }
              }
            />
            <span>{t(`lens.${view.id}.classes.${row.id}`)}</span>
            <b>{view.counts.get(row.id) ?? 0}</b>
          </li>
        ))}
        {view.id === "spread" && (
          <li>
            <i className="lens-glyph">{FOCUS_GLYPH}</i>
            <span>{t("lens.spread.focus")}</span>
            <b>{view.badges.size}</b>
          </li>
        )}
      </ul>
      {fund && (
        <div className="lens-key-part" data-testid="lens-fund">
          <header>
            <span>{t("lens.finances.fund")}</span>
          </header>
          <ul>
            <li>
              <span>{t("lens.finances.dues")}</span>
              <b>{t("format.money", { value: fund.dues })}</b>
            </li>
            <li>
              <span>{t("lens.finances.levy")}</span>
              <b>{t("format.money", { value: fund.levy })}</b>
            </li>
          </ul>
        </div>
      )}
      <div className="lens-key-part">
        <header>
          <span>{t(`${listKey(view)}.list`)}</span>
        </header>
        {shown.length === 0 && <p>{t(`${listKey(view)}.listEmpty`)}</p>}
        {shown.map((id) => {
          const country = byId.get(id);
          return (
            country && (
              <button
                type="button"
                key={id}
                data-testid="lens-listed"
                data-country={id}
                onClick={() => onSelect(id)}
                onPointerEnter={() => onPoint(id)}
                onPointerLeave={() => onPoint(null)}
              >
                <span>{names.countries[id] ?? id}</span>
                <small>{value(country)}</small>
              </button>
            )
          );
        })}
        {more > 0 && <small>{t("lens.more", { count: more })}</small>}
      </div>
      {view.id === "spread" && <p className="lens-hint">{t("lens.spread.lines")}</p>}
    </section>
  );
}

function FoldedKey({ view, selected, onSelect }: Props) {
  const { t } = useTranslation();
  const { listed } = view;
  const at = selected ? listed.indexOf(selected) : -1;
  const step = (by: 1 | -1) => {
    const next = at < 0 ? (by > 0 ? 0 : listed.length - 1) : at + by;
    const id = listed[(next + listed.length) % listed.length];
    if (id) onSelect(id);
  };
  const name = t(`${listKey(view)}.list`);
  return (
    <section
      className="lens-bar"
      data-testid="lens-bar"
      data-lens={view.id}
      data-position={at + 1}
      data-total={listed.length}
      aria-label={t("lens.keyLabel")}
    >
      <div className="lens-strip">
        {view.classes
          .filter((row) => row.id !== "watch")
          .map((row) => (
            <i
              key={row.id}
              style={{ background: `var(${row.color})` }}
              title={t(`lens.${view.id}.classes.${row.id}`)}
            />
          ))}
      </div>
      <div className="lens-steps">
        <button
          type="button"
          data-testid="lens-previous"
          aria-label={t("lens.previous")}
          disabled={listed.length === 0}
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <span aria-live="polite">
          {at < 0
            ? t("lens.total", { list: name, count: listed.length })
            : t("lens.position", { list: name, position: at + 1, count: listed.length })}
        </span>
        <button
          type="button"
          data-testid="lens-next"
          aria-label={t("lens.next")}
          disabled={listed.length === 0}
          onClick={() => step(1)}
        >
          ›
        </button>
      </div>
    </section>
  );
}
