import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { Action, TurnSnapshot } from "../../../sim";
import "./budget.css";

/** How many countries each list shows before "Show all". */
const SHOWN = 6;

/**
 * The fund's budget (GDD v1.53): where a quarter's income goes, the world program, and the order
 * that decides who gets a league first and who keeps support when money is short. The order and
 * pins work any time; the program is set only on the offseason screen (`readOnly` elsewhere).
 */
export function BudgetCard({
  snapshot,
  names,
  busy,
  onAction,
  readOnly = false,
}: {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  onAction: (action: Action) => void;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  const { budget } = snapshot;
  const { program } = budget;
  const chosen = program.levels.find((level) => level.id === program.chosen);
  const country = (id: string) => names.countries[id] ?? id;
  const aside = budget.championship
    ? budget.income -
      budget.support -
      (program.open ? (chosen?.cost ?? 0) : 0) -
      budget.leagues.aside -
      budget.spend
    : 0;
  const parts = [
    { id: "support", value: budget.support },
    { id: "program", value: program.open ? (chosen?.cost ?? 0) : 0 },
    { id: "championship", value: Math.max(0, aside) },
    { id: "leagues", value: budget.leagues.aside },
    { id: "spend", value: budget.spend },
  ].filter((part) => part.value > 0);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const unpaid = budget.carried.filter((league) => league.unpaid > 0);

  return (
    <section
      className="flagship-card budget-card"
      aria-labelledby="budget-heading"
      data-testid="budget-card"
      data-warning={budget.warning ?? "none"}
    >
      <h2 id="budget-heading">{t("budget.heading")}</h2>
      <p>{t("budget.income", { value: budget.income })}</p>
      <div className="budget-bar" aria-hidden="true">
        {parts.map((part) => (
          <i
            key={part.id}
            data-part={part.id}
            style={{ width: `${total > 0 ? (100 * part.value) / total : 0}%` }}
          />
        ))}
      </div>
      <ul className="budget-key">
        {parts.map((part) => (
          <li key={part.id} data-testid={`budget-${part.id}`}>
            <i data-part={part.id} aria-hidden="true" />
            <span>{t(`budget.parts.${part.id}`, { count: budget.carried.length })}</span>
            <b>{t("format.money", { value: part.value })}</b>
          </li>
        ))}
      </ul>
      {budget.support > budget.income && <p>{t("budget.overspent")}</p>}
      {budget.championship && (
        <p data-testid="budget-championship-saved">
          {t("budget.championshipSaved", { ...budget.championship })}
        </p>
      )}
      {budget.limit !== null && (
        <p data-testid="budget-limit">
          {t("budget.limit", { value: budget.limit })}
          {budget.returned > 0 && <> {t("budget.returned", { value: budget.returned })}</>}
        </p>
      )}
      {budget.warning && (
        <p className="budget-warning" role="status" data-testid="budget-warning">
          {t(`budget.warnings.${budget.warning}`)}
        </p>
      )}

      <h3>{t("budget.program.heading")}</h3>
      {program.blocker === "tier" ? (
        <p className="flagship-empty">{t("budget.program.later", { tier: program.fromTier })}</p>
      ) : (
        <>
          <fieldset className="budget-choices" aria-label={t("budget.program.heading")}>
            {program.levels.map((level) => (
              <button
                key={level.id}
                type="button"
                className="action-button"
                aria-pressed={level.id === program.chosen}
                disabled={
                  busy || readOnly || program.blocker !== null || level.id === program.chosen
                }
                data-testid={`program-${level.id}`}
                onClick={() => onAction({ type: "setWorldProgram", level: level.id })}
              >
                {t("budget.program.option", {
                  level: t(`budget.program.levels.${level.id}`),
                  cost: level.cost,
                })}
              </button>
            ))}
          </fieldset>
          <p>{t(`budget.program.effects.${program.chosen}`)}</p>
          {program.short && (
            <p className="budget-warning">
              {t("budget.program.dropped", { level: t(`budget.program.levels.${program.paid}`) })}
            </p>
          )}
          {(readOnly || program.blocker === "window") && (
            <p className="flagship-empty">{t("budget.program.window")}</p>
          )}
        </>
      )}

      <h3>{t("budget.order.heading")}</h3>
      <p>{t("budget.order.intro")}</p>
      <fieldset className="budget-choices" aria-label={t("budget.order.heading")}>
        {budget.orders.map((order) => (
          <button
            key={order}
            type="button"
            className="action-button"
            aria-pressed={order === budget.order}
            disabled={busy || order === budget.order}
            data-testid={`order-${order}`}
            onClick={() => onAction({ type: "setLeagueOrder", order })}
          >
            {t(`budget.order.${order}`)}
          </button>
        ))}
      </fieldset>
      <h3>{t("budget.waiting.heading", { count: budget.waiting.length })}</h3>
      {budget.waiting.length === 0 ? (
        <p className="flagship-empty">{t("budget.waiting.none")}</p>
      ) : (
        <>
          <p>{t("budget.waiting.saved", { value: budget.leagues.cash })}</p>
          <Countries
            testId="budget-waiting"
            rows={budget.waiting.map((league) => ({
              id: league.countryId,
              name: country(league.countryId),
              detail: t("budget.waiting.row", { price: league.price, fans: league.hardcore }),
              found: league.affordable,
            }))}
            pins={budget.pins}
            busy={busy}
            onAction={onAction}
          />
        </>
      )}
      {budget.carried.length > 0 && (
        <>
          <h3>{t("budget.carried.heading", { count: budget.carried.length })}</h3>
          <p>{t("budget.carried.intro")}</p>
          {unpaid.length > 0 && (
            <p className="budget-warning" data-testid="budget-unpaid">
              {t("budget.carried.unpaid", { count: unpaid.length, years: budget.yearsToFold })}
            </p>
          )}
          <Countries
            testId="budget-carried"
            rows={budget.carried.map((league) => ({
              id: league.countryId,
              name: country(league.countryId),
              detail:
                league.unpaid > 0
                  ? t("budget.carried.rowUnpaid")
                  : t("budget.carried.row", { price: league.price }),
            }))}
            pins={budget.pins}
            busy={busy}
            onAction={onAction}
          />
        </>
      )}
    </section>
  );
}

function Countries({
  testId,
  rows,
  pins,
  busy,
  onAction,
}: {
  testId: string;
  /** `found`: whether the fund can found it now; absent where there is nothing to found. */
  rows: { id: string; name: string; detail: string; found?: boolean }[];
  pins: readonly string[];
  busy: boolean;
  onAction: (action: Action) => void;
}) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  return (
    <>
      <ol className="budget-countries" data-testid={testId}>
        {(all ? rows : rows.slice(0, SHOWN)).map((row) => {
          const pinned = pins.includes(row.id);
          return (
            <li key={row.id} data-country={row.id} data-pinned={pinned}>
              <strong>{row.name}</strong>
              <small>{row.detail}</small>
              {row.found !== undefined && (
                <button
                  type="button"
                  className="action-button"
                  aria-label={t("budget.foundLabel", { country: row.name })}
                  disabled={busy || !row.found}
                  data-testid="budget-found"
                  onClick={() => onAction({ type: "foundLeague", countryId: row.id })}
                >
                  {t("budget.found")}
                </button>
              )}
              <button
                type="button"
                className="flagship-back"
                aria-pressed={pinned}
                aria-label={t(pinned ? "budget.unpinLabel" : "budget.pinLabel", {
                  country: row.name,
                })}
                disabled={busy}
                data-testid="budget-pin"
                onClick={() => onAction({ type: "pinLeague", countryId: row.id, pinned: !pinned })}
              >
                {t(pinned ? "budget.unpin" : "budget.pin")}
              </button>
            </li>
          );
        })}
      </ol>
      {rows.length > SHOWN && (
        <button
          type="button"
          className="flagship-back"
          aria-expanded={all}
          data-testid={`${testId}-all`}
          onClick={() => setAll(!all)}
        >
          {t(all ? "budget.fewer" : "budget.all", { count: rows.length })}
        </button>
      )}
    </>
  );
}
