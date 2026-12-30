import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventSnapshot } from "../../../sim";
import { geometry } from "../map/model";
import { NewsPage } from "../news/NewsPage";
import { bigMoments } from "../news/news";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";
import { Effect, useEventText } from "./event-text";
import { SpendLevels } from "./SpendLevels";
import "./event-popup.css";

// Event windows (GDD v1.25, v1.51): after Next Turn the turn's news comes first, on one page, then its
// decisions one at a time, each in the order its fact happened and with its country picked out on the
// map. The news cannot be skipped. The board stays as the journal.

const byWhenItHappened = (a: EventSnapshot, b: EventSnapshot) =>
  a.quarter - b.quarter || a.id - b.id;

/** The turn's cards over the map, one thing at a time: the news page, then each open decision. */
export function EventLayer({
  onHighlight,
  onBurst,
}: {
  onHighlight: (countryId: string | null) => void;
  onBurst: (countryId: string) => void;
}) {
  const { t } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const text = useEventText();
  // Decisions the player set aside this turn: they stay on the board, and Next Turn settles them.
  const [later, setLater] = useState<{ turn: number; ids: number[] }>({ turn: 0, ids: [] });
  const [confirming, setConfirming] = useState<string | null>(null);
  const turn = snapshot?.turn ?? 0;
  const setAside = later.turn === turn ? later.ids : [];
  const queue = (snapshot?.events ?? [])
    .filter((event) => event.kind === "decision" && !setAside.includes(event.id))
    .sort(byWhenItHappened);
  const current = queue[0];
  const currentId = current?.id ?? null;
  // The page's lead story is the one outlined.
  const news = bigMoments(snapshot?.events ?? [])[0];
  const currentCountry = news?.countryId ?? current?.countryId ?? null;
  // A new card comes up: drop any half-made choice.
  const shown = useRef<number | null>(null);
  useEffect(() => {
    if (currentId === shown.current) return;
    shown.current = currentId;
    setConfirming(null);
  }, [currentId]);
  // The card's country is outlined on the map while it is up.
  const outlined = snapshot?.outcome ? null : currentCountry;
  useEffect(() => {
    onHighlight(outlined);
    return () => onHighlight(null);
  }, [outlined, onHighlight]);
  if (!snapshot || !text || snapshot.outcome) return null;
  if (news) return <NewsPage onBurst={onBurst} />;
  if (!current) return null;
  const busy = status !== "ready";
  const total = snapshot.events.filter((event) => event.kind === "decision").length;
  const choice = current.choices.find((option) => option.id === confirming);
  const choose = (choiceId: string) =>
    void dispatchAction({ type: "chooseEvent", eventId: current.id, choiceId });
  const choiceName = (id: string) => text.choiceName(current, id);
  // Docked on the side of the map away from the card's country, so its outline stays in view.
  const x = geometry.markets[current.countryId]?.center[0] ?? 0;
  const dock = x < geometry.width / 2 ? "dock-right" : "dock-left";
  return (
    <section
      className={`event-popup ${dock} family-${current.family}${current.tone === "pressure" ? " is-pressure" : ""}${current.facts.reversal || current.facts.story ? " is-reversal" : ""}`}
      role="dialog"
      aria-labelledby="event-popup-title"
      data-testid="event-popup"
      data-event-id={current.id}
      data-event-template={current.templateId}
      data-country={current.countryId}
    >
      <header>
        <span className="eyebrow">
          {t("events.popup.where", {
            kind: t("events.decision"),
            country: text.country(current.countryId),
            date: text.dateOf(current),
          })}
        </span>
        {total > 1 && (
          <small>
            {t("events.popup.position", { index: total - queue.length + 1, count: total })}
          </small>
        )}
      </header>
      <h3 id="event-popup-title">{text.title(current)}</h3>
      <p>{text.body(current)}</p>
      {text.factLines(current).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <StorySoFar event={current} />
      {current.arrivalEffects.length > 0 && (
        <div className="event-popup-arrived">
          <strong>{t("events.arrived")}</strong>
          <ul>
            {current.arrivalEffects.map((effect) => (
              <Effect effect={effect} key={JSON.stringify(effect)} />
            ))}
          </ul>
        </div>
      )}
      <div className="event-popup-choices">
        {/* "How much?" (GDD v1.44): the spend levels side by side, then the plain choices. */}
        <SpendLevels
          event={current}
          busy={busy}
          picked={confirming}
          onPick={(option) => (option.cost > 0 ? setConfirming(option.id) : choose(option.id))}
        />
        {current.choices
          .filter((option) => option.spend === null)
          .map((option) => {
            const [first, ...rest] = option.effects;
            const star = {
              candidate: text.player(current.facts.star?.candidateId),
              cash: option.leagueCash,
              fork: current.facts.growth?.forkId,
              storyId: current.facts.story?.storyId,
              reversal: {
                countryId: current.countryId,
                terms: current.reversalTerms,
                answer: current.facts.reversal?.answer ?? null,
              },
            };
            const blocked =
              option.blocker &&
              t(`events.blockers.${option.blocker}`, {
                count: current.reversalTerms?.openings,
                payer: t(`events.payers.${current.payer}`),
              });
            return (
              <div className="event-popup-choice" key={option.id}>
                <button
                  type="button"
                  data-testid="event-popup-choice"
                  data-choice={option.id}
                  data-cost={option.cost}
                  aria-pressed={confirming === option.id}
                  aria-describedby={`event-choice-${option.id}`}
                  disabled={busy || !!option.blocker}
                  onClick={() => (option.cost > 0 ? setConfirming(option.id) : choose(option.id))}
                >
                  <span className="choice-name">{choiceName(option.id)}</span>
                  <b>
                    {text.answerPrice(current, option.id) ??
                      t(option.cost ? "events.cost" : "events.free", {
                        amount: option.cost,
                        payer: t(`events.payers.${current.payer}`),
                      })}
                  </b>
                  {/* Why it cannot be picked, in place of what it does (GDD v1.49). */}
                  <ul className="choice-line">
                    {option.blocker ? (
                      <li className="event-tradeoff">{blocked}</li>
                    ) : first ? (
                      <Effect effect={first} star={star} />
                    ) : (
                      <li>{text?.noChange(current) ?? t("events.noChange")}</li>
                    )}
                    {rest.length > 0 && (
                      <li className="choice-more">
                        {t("events.popup.more", { count: rest.length })}
                      </li>
                    )}
                  </ul>
                </button>
                <div className="event-popup-detail" role="tooltip" id={`event-choice-${option.id}`}>
                  <ul>
                    {option.effects.length ? (
                      option.effects.map((effect) => (
                        <Effect effect={effect} key={JSON.stringify(effect)} star={star} />
                      ))
                    ) : (
                      <li>{text?.noChange(current) ?? t("events.noChange")}</li>
                    )}
                  </ul>
                  {option.blocker && <p className="event-tradeoff">{blocked}</p>}
                </div>
              </div>
            );
          })}
      </div>
      {choice && (
        <fieldset className="event-popup-confirm" data-testid="event-popup-confirm">
          <strong>
            {t("events.confirm", {
              choice: choiceName(choice.id),
              country: text.country(current.countryId),
              amount: choice.cost,
              payer: t(`events.payers.${current.payer}`),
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
              onClick={() => choose(choice.id)}
            >
              {t("events.confirmChoice")}
            </button>
          </div>
        </fieldset>
      )}
      <footer>
        <small>
          {current.defaultChoice &&
            (text?.defaultNote(current, choiceName(current.defaultChoice)) ??
              t("events.default", { choice: choiceName(current.defaultChoice) }))}
        </small>
        <button
          type="button"
          className="event-popup-later"
          data-testid="event-popup-later"
          onClick={() => setLater({ turn, ids: [...setAside, current.id] })}
        >
          {t("events.popup.later")}
        </button>
      </footer>
    </section>
  );
}
