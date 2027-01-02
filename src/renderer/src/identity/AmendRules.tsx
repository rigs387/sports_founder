import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { Action, AxisId, TurnSnapshot } from "../../../sim";
import { useTraditionWords } from "../culture/traditions";
import { FamilySays } from "../people/Family";
import { useTermVars } from "./terms";

// Rules evolution, first build (GDD v1.20): amend one rule trait a year in the offseason,
// through a review step showing the price, the purist backlash and fit hints for the anchor and the
// five biggest markets. Prices, backlash and legality come from the simulation.

const HINT_LABEL = { "++": "strong", "+": "good", "-": "poor" } as const;

/** Up to this many countries' names for the sport are written out; more are counted. */
const NAMES_TOLD = 3;

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  /** Outside the offseason screen (GDD v1.24): the rulebook shows the rules; changes are made there. */
  readOnly?: boolean;
  onAction: (action: Action) => void;
}

export function AmendRules({ snapshot, names, busy, onAction, readOnly = false }: Props) {
  const { t } = useTranslation();
  const nouns = useTermVars(snapshot.identity.terms)();
  const rules = snapshot.rules;
  const [axis, setAxis] = useState<AxisId | null>(null);
  const [option, setOption] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const country = (id: string) => names.countries[id] ?? id;
  const traitName = (id: AxisId) => t(`genome.axes.${id}`);
  const optionName = (id: AxisId, value: string) => t(`genome.options.${id}.${value}`);
  const trait = rules.traits.find((entry) => entry.axis === axis);
  const choice = trait?.options.find((entry) => entry.option === option);
  const status = !snapshot.offseasonOpen ? "closed" : rules.amendedThisYear ? "done" : "open";
  const reset = () => {
    setAxis(null);
    setOption(null);
    setReviewing(false);
  };

  return (
    <section className="amend-rules" aria-labelledby="amend-heading" data-testid="amend-rules">
      <h4 id="amend-heading">{t("rules.heading")}</h4>
      <p>{t("rules.intro", { anchor: country(snapshot.anchorCountryId) })}</p>
      <p
        className={status === "open" && !readOnly ? "amend-status open" : "amend-status"}
        role="status"
      >
        {t(readOnly ? "rules.elsewhere" : `rules.${status}`)}
      </p>
      {!reviewing && (
        <table className="amend-table">
          <thead>
            <tr>
              <th scope="col">{t("rules.trait")}</th>
              <th scope="col">{t("rules.current")}</th>
              <th scope="col" className="amend-since">
                {t("rules.inForce")}
              </th>
              {!readOnly && <th scope="col">{t("rules.amend")}</th>}
            </tr>
          </thead>
          <tbody>
            {rules.traits.map((entry) => (
              <tr key={entry.axis} className={entry.axis === axis ? "chosen" : undefined}>
                <th scope="row">{traitName(entry.axis)}</th>
                <td>{optionName(entry.axis, entry.option)}</td>
                <td className="amend-since">{t("rules.since", { year: entry.sinceYear })}</td>
                {!readOnly && (
                  <td>
                    <button
                      type="button"
                      className="amend-pick"
                      disabled={busy || status !== "open"}
                      aria-label={t("rules.change", { trait: traitName(entry.axis) })}
                      data-testid={`amend-${entry.axis}`}
                      onClick={() => {
                        setAxis(entry.axis);
                        setOption(null);
                        setReviewing(false);
                      }}
                    >
                      {t("rules.changeShort")}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {trait && !reviewing && (
        <fieldset className="amend-options" disabled={busy} data-testid="amend-options">
          <legend>{t("rules.choose", { trait: traitName(trait.axis) })}</legend>
          {trait.options.map((entry) => (
            <label key={entry.option} className={entry.option === option ? "chosen" : undefined}>
              <input
                type="radio"
                name="amend-option"
                value={entry.option}
                checked={entry.option === option}
                onChange={() => setOption(entry.option)}
              />
              <span>
                <b>{optionName(trait.axis, entry.option)}</b>
                <small>{t("rules.optionCost", { lost: entry.backlash })}</small>
                {entry.blocker && (
                  <small className="amend-reason">{t(`rules.blockers.${entry.blocker}`)}</small>
                )}
              </span>
            </label>
          ))}
          <div>
            <button
              type="button"
              className="action-button"
              disabled={!choice || choice.blocker !== null}
              data-testid="amend-review"
              onClick={() => setReviewing(true)}
            >
              {t("rules.review")}
            </button>
            <button type="button" className="flagship-back" onClick={reset}>
              {t("rules.back")}
            </button>
          </div>
        </fieldset>
      )}
      {trait && choice && reviewing && (
        <div className="flagship-review amend-review" data-testid="amend-review-panel">
          <p>
            {t("rules.reviewText", {
              trait: traitName(trait.axis),
              from: optionName(trait.axis, trait.option),
              to: optionName(trait.axis, choice.option),
            })}
          </p>
          <p className={choice.backlash > 0 ? "warning" : undefined}>
            {t("rules.reviewLoss", { count: choice.backlash })}
          </p>
          {choice.offended.length > 0 && <Offended snapshot={snapshot} ids={choice.offended} />}
          <p>{t("rules.reviewTiming", nouns)}</p>
          <FamilySays snapshot={snapshot} topic="rules" />
          <h5>{t("rules.hintsHeading")}</h5>
          <ul className="amend-hints">
            {rules.previewMarkets.map((id, i) => {
              const hint = choice.hints[i] ?? null;
              const label = t(`rules.hintLabels.${hint ? HINT_LABEL[hint] : "neutral"}`);
              return (
                <li key={id}>
                  <span>{country(id)}</span>
                  <b
                    className={hint === "-" ? "hint-negative" : hint ? "hint-positive" : undefined}
                    role="img"
                    aria-label={label}
                    title={label}
                  >
                    {hint ?? "·"}
                  </b>
                </li>
              );
            })}
          </ul>
          <small>{t("rules.hintsNote")}</small>
          <div>
            <button
              type="button"
              className="action-button"
              disabled={busy || choice.blocker !== null}
              data-testid="amend-confirm"
              onClick={() => {
                onAction({ type: "amendRule", axis: trait.axis, option: choice.option });
                reset();
              }}
            >
              {t("rules.confirm")}
            </button>
            <button type="button" className="flagship-back" onClick={() => setReviewing(false)}>
              {t("rules.back")}
            </button>
          </div>
        </div>
      )}
      {!reviewing && rules.amendments.length > 0 && (
        <>
          <h5>{t("rules.amendmentsHeading")}</h5>
          <ol className="amendments" data-testid="amendments">
            {rules.amendments.map((amendment) => (
              <li key={`${amendment.year}-${amendment.axis}`}>
                {t(amendment.demoted > 0 ? "rules.amendmentObjection" : "rules.amendment", {
                  trait: traitName(amendment.axis),
                  from: optionName(amendment.axis, amendment.from),
                  to: optionName(amendment.axis, amendment.to),
                  year: amendment.year,
                })}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

/**
 * The traditions a change offends, in a line (GDD v1.64): late in a campaign they are more than a
 * hundred, nearly all of them countries' own names for the sport, so those are counted.
 */
function Offended({ snapshot, ids }: { snapshot: TurnSnapshot; ids: readonly number[] }) {
  const { t, i18n } = useTranslation();
  const words = useTraditionWords(snapshot);
  const [all, setAll] = useState(false);
  const list = (items: string[]) => new Intl.ListFormat(i18n.language).format(items);
  const offended = snapshot.culture.traditions.filter((tradition) => ids.includes(tradition.id));
  const names = offended.filter((tradition) => tradition.type === "nationalName");
  const others = offended.filter((tradition) => tradition.type !== "nationalName").map(words.name);
  const sums = names.length > NAMES_TOLD;
  return (
    <div className="warning amend-offended" data-testid="amend-offended">
      <p>
        {t("culture.offended", {
          count: offended.length,
          names: list(
            sums
              ? [...others, t("culture.offendedNames", { count: names.length })]
              : offended.map(words.name),
          ),
        })}{" "}
        {sums && (
          <button
            type="button"
            className="flagship-back"
            aria-expanded={all}
            data-testid="amend-offended-all"
            onClick={() => setAll(!all)}
          >
            {t(all ? "culture.offendedFewer" : "culture.offendedAll")}
          </button>
        )}
      </p>
      {sums && all && <p className="amend-offended-list">{list(names.map(words.name))}</p>}
    </div>
  );
}
