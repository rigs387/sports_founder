import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventSnapshot } from "../../../sim";
import { Effect, useEventText } from "../components/event-text";
import { SpendLevels } from "../components/SpendLevels";
import { RaceTable } from "../flagship/RaceTable";
import { StarPair } from "../flagship/SeasonBars";
import { FamilySays } from "../people/Family";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";

/** One decision: its story, its choices with everything they do, and a review before money is spent. */
export function Decision({
  event,
  busy,
  onChoose,
}: {
  event: EventSnapshot;
  busy: boolean;
  onChoose: (eventId: number, choiceId: string) => void;
}) {
  const { t } = useTranslation();
  const text = useEventText();
  const { snapshot } = useGameStore();
  const [confirming, setConfirming] = useState<string | null>(null);
  if (!text) return null;
  const choice = event.choices.find((option) => option.id === confirming);
  const choiceName = (id: string) => text.choiceName(event, id);
  return (
    <div>
      <h3 id="event-popup-title">{text.title(event)}</h3>
      <p>{text.body(event)}</p>
      {text.factLines(event).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <RaceTable event={event} />
      <StorySoFar event={event} />
      <StarPair event={event} />
      {snapshot && event.facts.tradition?.story?.ask === "ground" && (
        <FamilySays snapshot={snapshot} topic="grounds" />
      )}
      {snapshot && event.facts.relocation && <FamilySays snapshot={snapshot} topic="grounds" />}
      {event.arrivalEffects.length > 0 && (
        <div className="event-popup-arrived">
          <strong>{t("events.arrived")}</strong>
          <ul>
            {event.arrivalEffects.map((effect) => (
              <Effect effect={effect} key={JSON.stringify(effect)} />
            ))}
          </ul>
        </div>
      )}
      <div className="event-popup-choices">
        {/* "How much?" (GDD v1.44): the spend levels side by side, then the plain choices. */}
        <SpendLevels
          event={event}
          busy={busy}
          picked={confirming}
          onPick={(option) =>
            option.cost > 0 ? setConfirming(option.id) : onChoose(event.id, option.id)
          }
        />
        {event.choices
          .filter((option) => option.spend === null)
          .map((option) => {
            const star = {
              candidate: text.player(event.facts.star?.candidateId),
              answer: text.starAnswer(event, option.id) ?? undefined,
              fork: event.facts.growth?.forkId,
              storyId: event.facts.story?.storyId,
              club: text.ratedClub(event, option.id),
              reversal: {
                countryId: event.countryId,
                terms: event.reversalTerms,
                answer: event.facts.reversal?.answer ?? null,
              },
            };
            const blocked =
              option.blocker &&
              t(`events.blockers.${option.blocker}`, {
                count: event.reversalTerms?.openings,
                payer: t(`events.payers.${event.payer}`),
              });
            return (
              <div className="event-popup-choice" key={option.id}>
                <button
                  type="button"
                  data-testid="event-popup-choice"
                  data-choice={option.id}
                  data-cost={option.cost}
                  data-default={option.id === event.defaultChoice}
                  aria-pressed={confirming === option.id}
                  disabled={busy || !!option.blocker}
                  onClick={() =>
                    option.cost > 0 ? setConfirming(option.id) : onChoose(event.id, option.id)
                  }
                >
                  <span className="choice-name">{choiceName(option.id)}</span>
                  <b>
                    {text.answerPrice(event, option.id) ??
                      t(option.cost ? "events.cost" : "events.free", {
                        amount: option.cost,
                        payer: t(`events.payers.${event.payer}`),
                      })}
                  </b>
                  {text.choiceWhy(event, option.id) && (
                    <span className="choice-why">{text.choiceWhy(event, option.id)}</span>
                  )}
                  {/* Why it cannot be picked, in place of what it does (GDD v1.49). */}
                  <ul className="choice-line">
                    {option.blocker ? (
                      <li className="event-tradeoff">{blocked}</li>
                    ) : option.effects.length > 0 ? (
                      option.effects.map((effect) => (
                        <Effect effect={effect} key={JSON.stringify(effect)} star={star} />
                      ))
                    ) : (
                      <li>{text.noChange(event) ?? t("events.noChange")}</li>
                    )}
                  </ul>
                </button>
              </div>
            );
          })}
      </div>
      {choice && (
        <fieldset
          ref={(node) => node?.scrollIntoView({ block: "nearest" })}
          className="event-popup-confirm"
          data-testid="event-popup-confirm"
        >
          <strong>
            {t("events.confirm", {
              choice: choiceName(choice.id),
              country: text.country(event.countryId),
              amount: choice.cost,
              payer: t(`events.payers.${event.payer}`),
            })}
          </strong>
          <div>
            <button
              type="button"
              className="action-button"
              disabled={busy}
              onClick={() => setConfirming(null)}
            >
              {t("events.cancel")}
            </button>
            <button
              type="button"
              className="action-button"
              data-testid="event-popup-confirm-choice"
              disabled={busy || !!choice.blocker}
              onClick={() => onChoose(event.id, choice.id)}
            >
              {t("events.confirmChoice")}
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
