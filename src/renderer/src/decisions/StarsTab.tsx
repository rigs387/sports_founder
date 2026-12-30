import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventSnapshot } from "../../../sim";
import { Effect, useEventText } from "../components/event-text";
import { spendChoices } from "../components/SpendLevels";
import { useGameStore } from "../state/game-store";
import { purseOf } from "./DecisionWindow";
import { type StarPicks, starAnswers, starTotal } from "./decisions";

// Several new stars on one tab (GDD v1.51 topic 3): what each level does once, a level to pick for each
// star, and one total to confirm.

export function StarsTab({
  events,
  busy,
  onAnswer,
}: {
  events: readonly EventSnapshot[];
  busy: boolean;
  onAnswer: (answers: { eventId: number; choiceId: string }[]) => void;
}) {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const text = useEventText();
  const [picks, setPicks] = useState<StarPicks>({});
  const [first] = events;
  if (!snapshot || !text || !first) return null;
  const { slots, used } = snapshot.flagship.backing;
  const free = Math.max(0, slots - used);
  const { count, cost, problem } = starTotal(events, picks, purseOf(snapshot, first.payer), free);
  const pick = (eventId: number, choiceId: string) => {
    const { [eventId]: before, ...others } = picks;
    setPicks(before === choiceId ? others : { ...others, [eventId]: choiceId });
  };
  return (
    <div data-testid="stars-tab">
      <h3 id="event-popup-title">{text.tabName(first, events.length)}</h3>
      <p>{t("decisions.stars.intro", { free, count: slots })}</p>
      {events.map((event) => {
        const name = text.player(event.facts.star?.playerId);
        return (
          <fieldset key={event.id} className="star-row" data-testid="star-row">
            <legend>{name}</legend>
            <small>{text.starLine(event)}</small>
            <div>
              {spendChoices(event).map((choice) => (
                <button
                  type="button"
                  key={choice.id}
                  data-testid="star-level"
                  data-spend={choice.spend}
                  aria-pressed={picks[event.id] === choice.id}
                  disabled={busy || !!choice.blocker}
                  onClick={() => pick(event.id, choice.id)}
                >
                  {t(`events.spend.levels.${choice.spend}`)}
                  <b>{t("events.spend.amount", { amount: choice.cost })}</b>
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
      <div className="star-total">
        <strong data-testid="star-total">
          {t(count > 0 ? "decisions.stars.total" : "decisions.stars.none", {
            count,
            cost,
            payer: t(`events.payers.${first.payer}`),
          })}
        </strong>
        {problem && (
          <small className="event-tradeoff">
            {problem === "slots"
              ? t("decisions.stars.tooMany", { count: free })
              : t("events.blockers.money", { payer: t(`events.payers.${first.payer}`) })}
          </small>
        )}
        <button
          type="button"
          className="action-button"
          data-testid="stars-confirm"
          disabled={busy || problem !== null}
          onClick={() => onAnswer(starAnswers(events, picks))}
        >
          {t(count > 0 ? "decisions.stars.confirm" : "decisions.stars.confirmNone", { count })}
        </button>
      </div>
      <h4>{t("decisions.stars.levels")}</h4>
      <ul className="star-levels">
        {spendChoices(first).map((choice) => (
          <li key={choice.id}>
            <strong>{t(`events.spend.levels.${choice.spend}`)}</strong>
            <ul>
              {choice.effects.map((effect) => (
                <Effect effect={effect} key={JSON.stringify(effect)} />
              ))}
              {choice.catch.length > 0 && (
                <li className="event-tradeoff">{t(`events.cards.${first.templateId}.catch`)}</li>
              )}
              {choice.catch.map((effect) => (
                <Effect effect={effect} key={JSON.stringify(effect)} />
              ))}
            </ul>
            {choice.blocker && (
              <small className="event-tradeoff">
                {t(`events.blockers.${choice.blocker}`, {
                  payer: t(`events.payers.${first.payer}`),
                })}
              </small>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
