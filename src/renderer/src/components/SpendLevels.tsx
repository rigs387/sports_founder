import { useTranslation } from "react-i18next";
import { SPEND_LEVELS } from "../../../content";
import type { EventSnapshot } from "../../../sim";
import { Effect, useEventText } from "./event-text";
import "./spend-levels.css";

// "How much?" cards (GDD v1.44): one choice at three spend levels, side by side with their dollar
// amounts. Cheap names its catch; a level the payer cannot afford is greyed out and says which
// purse is short. Shared by the pop-up window and the board.

type Choice = EventSnapshot["choices"][number];

/** The card's spend choices, cheap to lavish; empty for a card without them. */
export function spendChoices(event: EventSnapshot): Choice[] {
  return SPEND_LEVELS.flatMap((level) => event.choices.filter((c) => c.spend === level));
}

export function SpendLevels({
  event,
  busy,
  picked,
  onPick,
  star,
}: {
  event: EventSnapshot;
  busy: boolean;
  /** The level being confirmed or reviewed, if any. */
  picked: string | null;
  onPick: (choice: Choice) => void;
  star?: { candidate?: string; cash?: number };
}) {
  const { t } = useTranslation();
  const text = useEventText();
  const choices = spendChoices(event);
  const standard = choices.find((c) => c.spend === "standard");
  if (!text || !standard) return null;
  const payer = t(`events.payers.${event.payer}`);
  return (
    <fieldset className="spend-levels" data-testid="spend-levels">
      <legend className="spend-title">
        {t("events.spend.title", { choice: text.choiceName(event, standard.id) })}
      </legend>
      <div className="spend-row">
        {choices.map((choice) => (
          <button
            type="button"
            key={choice.id}
            className="spend-level"
            data-testid="spend-level"
            data-choice={choice.id}
            data-spend={choice.spend}
            data-cost={choice.cost}
            aria-pressed={picked === choice.id}
            disabled={busy || !!choice.blocker}
            onClick={() => onPick(choice)}
          >
            <span className="spend-name">{t(`events.spend.levels.${choice.spend}`)}</span>
            <b className="spend-amount">
              {t(choice.cost ? "events.spend.amount" : "events.free", { amount: choice.cost })}
            </b>
            <ul>
              {choice.effects.map((effect) => (
                <Effect effect={effect} key={JSON.stringify(effect)} star={star} />
              ))}
            </ul>
            {choice.catch.length > 0 && (
              <div className="spend-catch" data-testid="spend-catch">
                <span>{t(`events.cards.${event.templateId}.catch`)}</span>
                <ul>
                  {choice.catch.map((effect) => (
                    <Effect effect={effect} key={JSON.stringify(effect)} />
                  ))}
                </ul>
              </div>
            )}
            {choice.blocker && (
              <small className="event-tradeoff">
                {t(`events.blockers.${choice.blocker}`, { payer })}
              </small>
            )}
          </button>
        ))}
      </div>
      <small className="spend-payer">{t("events.spend.payer", { payer })}</small>
    </fieldset>
  );
}
