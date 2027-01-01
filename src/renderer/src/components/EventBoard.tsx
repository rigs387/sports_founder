import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventRecord } from "../../../sim";
import { answerable, toAnswer } from "../decisions/decisions";
import { RaceTable } from "../flagship/RaceTable";
import { LossCauses } from "../news/LossCauses";
import { RewardLine } from "../news/NewsPage";
import { asStories } from "../news/news";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";
import { ActionFeedback } from "./ActionFeedback";
import { Effect, useEventText } from "./event-text";
import { SpendLevels } from "./SpendLevels";
import "./events.css";

export function EventBoard() {
  const { t } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [review, setReview] = useState<string | null>(null);
  const busy = status !== "ready";
  const text = useEventText();
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  useEffect(() => {
    if (review) dialog.current?.querySelector<HTMLButtonElement>(".event-confirm button")?.focus();
  }, [review]);
  if (!snapshot || !text) return null;
  const { country, player, title } = text;
  const pending = snapshot.events;
  const history = [...snapshot.eventHistory].reverse();
  const decisions = pending.filter((event) => event.kind === "decision").length;
  const asked = toAnswer(pending).length;
  // The turn's stories, read or not: on a turn without a news page this is where small news is.
  const stories =
    pending.length -
    decisions +
    history.filter((event) => event.turn === snapshot.turn && !event.resolution?.choiceId).length;
  // The cards of one kind a turn brought are one ticket (GDD v1.52), open while one is read.
  const listed = asStories<EventRecord>(tab === "pending" ? pending : history);
  const selected =
    pending.find((e) => e.id === selectedId) ?? history.find((e) => e.id === selectedId);
  const current = pending.find((e) => e.id === selectedId);
  const choice = current?.choices.find((c) => c.id === review);
  const chooseRecord = (event: EventRecord) => {
    setSelectedId(event.id);
    setReview(null);
  };
  const close = () => {
    setOpen(false);
    setReview(null);
  };
  return (
    <>
      <button
        type="button"
        className={`events-launcher${pending.length ? " has-events" : ""}`}
        data-testid="events-open"
        data-pending={pending.length}
        data-decisions={decisions}
        onClick={() => {
          setOpen(true);
          const first = pending.find((e) => e.kind === "decision") ?? pending[0] ?? history[0];
          setTab(pending.length ? "pending" : "history");
          if (first) chooseRecord(first);
        }}
      >
        <span className="events-badge" aria-hidden="true">
          {pending.length || "✦"}
        </span>
        <span>
          <strong>{t("events.launcher")}</strong>
          <small>
            {t(asked ? "events.decisionsHint" : "events.storiesHint", { count: asked || stories })}
          </small>
        </span>
      </button>
      <dialog
        ref={dialog}
        className="event-board"
        data-testid="event-board"
        data-modifiers={snapshot.eventModifiers.length}
        aria-labelledby="events-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <header className="event-board-header">
          <div>
            <span className="eyebrow">{t("events.eyebrow")}</span>
            <h2 id="events-title">{t("events.heading")}</h2>
          </div>
          <div className="event-board-date">
            {t("turn.label", { turn: snapshot.turn })}
            <small>
              {t("turn.date", { quarter: snapshot.quarterOfYear, year: snapshot.year })}
            </small>
          </div>
          <button
            type="button"
            className="icon-button"
            data-testid="events-close"
            aria-label={t("events.close")}
            onClick={close}
          >
            &times;
          </button>
        </header>
        <div className="event-board-body">
          <aside className="event-inbox">
            <fieldset className="event-tabs" aria-label={t("events.sections")}>
              <button
                type="button"
                aria-pressed={tab === "pending"}
                onClick={() => setTab("pending")}
              >
                {t("events.pending", { count: pending.length })}
              </button>
              <button
                type="button"
                aria-pressed={tab === "history"}
                data-testid="events-history"
                onClick={() => setTab("history")}
              >
                {t("events.history")}
              </button>
            </fieldset>
            {listed.map((cards) => {
              const story = text.together(cards);
              const [event] = cards;
              const opened = cards.some((card) => card.id === selectedId);
              return story ? (
                <div className="event-together" key={event.id} data-testid="event-together">
                  <button
                    type="button"
                    className={`event-ticket${opened ? " selected" : ""}`}
                    aria-expanded={opened}
                    data-event-id={event.id}
                    data-event-template={event.templateId}
                    data-event-kind={"kind" in event ? event.kind : "history"}
                    onClick={() => chooseRecord(event)}
                  >
                    <strong>{story}</strong>
                    <span>{t("events.recordedTurn", { turn: event.turn })}</span>
                  </button>
                  {opened &&
                    cards.map((card) => (
                      <button
                        type="button"
                        key={card.id}
                        className={`event-member${selectedId === card.id ? " selected" : ""}`}
                        aria-pressed={selectedId === card.id}
                        data-event-id={card.id}
                        onClick={() => chooseRecord(card)}
                      >
                        {text.brief(card)}
                      </button>
                    ))}
                </div>
              ) : (
                <button
                  type="button"
                  key={event.id}
                  className={`event-ticket${selectedId === event.id ? " selected" : ""}`}
                  aria-pressed={selectedId === event.id}
                  data-event-id={event.id}
                  data-event-template={event.templateId}
                  data-event-kind={"kind" in event ? event.kind : "history"}
                  onClick={() => chooseRecord(event)}
                >
                  <small>{country(event.countryId)}</small>
                  <strong>{title(event)}</strong>
                  <span>
                    {event.resolution
                      ? t("events.recordedTurn", { turn: event.turn })
                      : t(
                          "kind" in event && event.kind === "moment"
                            ? "events.moment"
                            : "events.decision",
                        )}
                  </span>
                </button>
              );
            })}
            {(tab === "pending" ? pending : history).length === 0 && (
              <p className="event-empty">{t("events.empty")}</p>
            )}
            <p className="event-inbox-note">{t("events.inboxNote")}</p>
          </aside>
          <section
            className="event-story"
            data-testid="event-story"
            data-event-id={selected?.id}
            data-resolved={!!selected?.resolution}
          >
            {selected ? (
              <>
                <div
                  className={`event-story-card${current?.tone === "pressure" ? " is-pressure" : ""}`}
                >
                  <div className="event-card-top">
                    <span>{country(selected.countryId)}</span>
                    <b>{t("events.edition", { turn: selected.turn })}</b>
                  </div>
                  <div className="event-stamp" aria-hidden="true">
                    {current?.tone === "pressure" ? "!" : "✦"}
                  </div>
                  <span className="eyebrow">
                    {t(
                      selected.resolution
                        ? "events.record"
                        : current?.kind === "moment"
                          ? "events.moment"
                          : "events.decision",
                    )}
                  </span>
                  <h3>{title(selected)}</h3>
                  <p>{text.body(selected)}</p>
                  <LossCauses event={selected} />
                  {text.factLines(selected).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  <RaceTable event={selected} />
                  <StorySoFar event={selected} />
                  <div className="event-facts">
                    <span>
                      {t("events.fans", { count: selected.facts.casual + selected.facts.hardcore })}
                    </span>
                    <span>{t("events.hardcore", { count: selected.facts.hardcore })}</span>
                  </div>
                </div>
                {current?.kind === "moment" && (
                  <div className="event-receipt">
                    <ul>
                      {current.effects.map((effect) => (
                        <Effect effect={effect} key={JSON.stringify(effect)} />
                      ))}
                    </ul>
                    <p>{t("events.unread")}</p>
                  </div>
                )}
                {selected.resolution && !selected.resolution.choiceId && (
                  <RewardLine waiting={[]} banked={[selected]} />
                )}
                {selected.resolution?.choiceId && (
                  <div className="event-receipt" role="status" data-testid="event-resolved">
                    <strong>{text.choiceName(selected, selected.resolution.choiceId)}</strong>
                    <p>
                      {t(
                        `events.${selected.resolution.automatic ? "auto" : "manual"}Resolution${
                          selected.resolution.reward ? "Reward" : ""
                        }`,
                        {
                          turn: selected.resolution.turn,
                          cost: selected.resolution.cost,
                          gained: selected.resolution.ppGained,
                          // A late card's reward by kind (GDD v1.39).
                          reward: selected.resolution.reward
                            ? t(`events.rewards.${selected.resolution.reward.kind}`, {
                                count: selected.resolution.reward.amount,
                                cash: selected.resolution.reward.amount,
                                value: selected.resolution.reward.amount,
                              })
                            : "",
                        },
                      )}
                    </p>
                  </div>
                )}
                {current?.kind === "decision" && (
                  <>
                    {current.arrivalEffects.length > 0 && (
                      <div className="event-receipt event-arrived" data-testid="event-arrived">
                        <strong>{t("events.arrived")}</strong>
                        <ul>
                          {current.arrivalEffects.map((effect) => (
                            <Effect effect={effect} key={JSON.stringify(effect)} />
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="event-choices">
                      {/* "How much?" (GDD v1.44): the spend levels side by side. */}
                      <SpendLevels
                        event={current}
                        busy={busy}
                        picked={review}
                        onPick={(option) => setReview(option.id)}
                      />
                      {current.choices
                        .filter((option) => option.spend === null)
                        .map((option) => (
                          <article
                            className={option.id === review ? "reviewing" : ""}
                            key={option.id}
                            data-choice={option.id}
                            data-cost={option.cost}
                          >
                            <header>
                              <h4>{text.choiceName(current, option.id)}</h4>
                              <b>
                                {text.answerPrice(current, option.id) ??
                                  t(option.cost ? "events.cost" : "events.free", {
                                    amount: option.cost,
                                    payer: t(`events.payers.${current.payer}`),
                                  })}
                              </b>
                            </header>
                            {text.choiceWhy(current, option.id) && (
                              <p>{text.choiceWhy(current, option.id)}</p>
                            )}
                            <ul>
                              {option.effects.length ? (
                                option.effects.map((effect) => (
                                  <Effect
                                    effect={effect}
                                    key={JSON.stringify(effect)}
                                    star={{
                                      candidate: player(current.facts.star?.candidateId),
                                      answer: text.starAnswer(current, option.id) ?? undefined,
                                      fork: current.facts.growth?.forkId,
                                      storyId: current.facts.story?.storyId,
                                      club: text.ratedClub(current, option.id),
                                      reversal: {
                                        countryId: current.countryId,
                                        terms: current.reversalTerms,
                                        answer: current.facts.reversal?.answer ?? null,
                                      },
                                    }}
                                  />
                                ))
                              ) : (
                                <li>{text?.noChange(current) ?? t("events.noChange")}</li>
                              )}
                            </ul>
                            {option.blocker && (
                              <p className="event-tradeoff">
                                {t(`events.blockers.${option.blocker}`, {
                                  count: current.reversalTerms?.openings,
                                  payer: t(`events.payers.${current.payer}`),
                                })}
                              </p>
                            )}
                            <button
                              type="button"
                              className="action-button"
                              disabled={busy || !!option.blocker}
                              onClick={() => setReview(option.id)}
                            >
                              {t("events.review")}
                            </button>
                          </article>
                        ))}
                    </div>
                    {!answerable(current) && (
                      <p className="event-default">
                        {t("events.default", {
                          choice: text.choiceName(current, current.defaultChoice ?? ""),
                        })}
                      </p>
                    )}
                    {choice && (
                      <fieldset
                        className="event-confirm"
                        data-testid="event-confirm"
                        aria-label={t("events.confirmHeading")}
                      >
                        <strong>
                          {t("events.confirm", {
                            choice: text.choiceName(current, choice.id),
                            country: country(current.countryId),
                            amount: choice.cost,
                            payer: t(`events.payers.${current.payer}`),
                          })}
                        </strong>
                        <div>
                          <button
                            type="button"
                            className="action-button"
                            disabled={busy}
                            onClick={() => setReview(null)}
                          >
                            {t("events.cancel")}
                          </button>
                          <button
                            type="button"
                            className="action-button"
                            data-testid="event-choose"
                            disabled={busy || !!choice.blocker}
                            onClick={() =>
                              void dispatchAction({
                                type: "chooseEvent",
                                eventId: current.id,
                                choiceId: choice.id,
                              })
                            }
                          >
                            {t("events.confirmChoice")}
                          </button>
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
              </>
            ) : (
              <p className="event-empty">{t("events.select")}</p>
            )}
            <ActionFeedback />
            {snapshot.eventModifiers.length > 0 && (
              <details className="event-active">
                <summary>{t("events.active", { count: snapshot.eventModifiers.length })}</summary>
                {snapshot.eventModifiers.map((modifier) => (
                  <div key={`${modifier.eventId}-${JSON.stringify(modifier.effect)}`}>
                    <strong>{country(modifier.countryId)}</strong>
                    <ul>
                      <Effect
                        effect={{
                          ...modifier.effect,
                          quarters: modifier.endQuarter - snapshot.quarter,
                        }}
                      />
                    </ul>
                  </div>
                ))}
              </details>
            )}
          </section>
        </div>
        <footer className="event-board-footer">
          <p>{t("events.footer")}</p>
          <button type="button" className="action-button" onClick={close}>
            {t("events.back")}
          </button>
        </footer>
      </dialog>
    </>
  );
}
