import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventRecord, EventSnapshot, TurnSnapshot } from "../../../sim";
import { useEventText } from "../components/event-text";
import { geometry } from "../map/model";
import { useGameStore } from "../state/game-store";
import { Decision } from "./Decision";
import { type DecisionTab, decisionTabs, NEW_STAR } from "./decisions";
import { StarsTab } from "./StarsTab";
import "../components/event-popup.css";

// One decision window a turn (GDD v1.51 topic 3): a tab for each decision, answered in any order, so
// the player sees everything that asks for money before spending. Trouble is marked, several new stars
// share a tab, and the map outlines the open tab's country. Next Turn waits for every answer (v1.52).

/** The money in a purse now: the federation fund, or the flagship league's cash. */
export const purseOf = (snapshot: TurnSnapshot, payer: EventSnapshot["payer"]) =>
  payer === "fund"
    ? snapshot.federation.cash
    : (snapshot.countries.find((c) => c.countryId === snapshot.flagship.countryId)?.league?.cash ??
      0);

export function DecisionWindow({
  snapshot,
  onLeave,
  onHighlight,
}: {
  snapshot: TurnSnapshot;
  /** Puts the window away with these unanswered. */
  onLeave: (ids: number[]) => void;
  onHighlight: (countryId: string | null) => void;
}) {
  const { t } = useTranslation();
  const { status, dispatchAction } = useGameStore();
  const text = useEventText();
  // The tab the player opened; the first unanswered one otherwise.
  const [picked, setPicked] = useState<string | null>(null);
  // Several stars being answered: their tab stays as it was until the last answer is in.
  const [sending, setSending] = useState<readonly EventSnapshot[] | null>(null);
  const [shown, setShown] = useState<number[]>([]);
  const tabs = decisionTabs(snapshot, shown);
  const waiting = tabs.flatMap((tab) => tab.open);
  const fresh = waiting.filter((event) => !shown.includes(event.id));
  if (fresh.length > 0) setShown([...shown, ...fresh.map((event) => event.id)]);
  const current = currentTab(tabs, picked);
  const event = current?.open[0] ?? current?.answered[0];
  // The open tab's country is outlined on the map.
  const outlined = event?.countryId ?? null;
  useEffect(() => {
    onHighlight(outlined);
    return () => onHighlight(null);
  }, [outlined, onHighlight]);
  if (!text || !current || !event) return null;
  const busy = status !== "ready" || sending !== null;
  const stars = sending ?? (current.open.length > 1 ? current.open : null);
  /** Answers one after another; the window then moves on to what is still open. */
  const answer = async (answers: { eventId: number; choiceId: string }[]) => {
    if (answers.length > 1) {
      setPicked(current.key);
      setSending(current.open);
    }
    for (const { eventId, choiceId } of answers)
      await dispatchAction({ type: "chooseEvent", eventId, choiceId });
    setSending(null);
    setPicked(null);
  };
  const pressing = (tab: DecisionTab) => tab.open.some(({ tone }) => tone === "pressure");
  const purses = (["fund", "seat"] as const).filter((payer) =>
    waiting.some((e) => e.payer === payer && e.choices.some((choice) => choice.cost > 0)),
  );
  // Docked on the side of the map away from the card's country, so its outline stays in view.
  const x = geometry.markets[event.countryId]?.center[0] ?? 0;
  const dock = x < geometry.width / 2 ? "dock-right" : "dock-left";
  const family = current.open[0]?.family ?? "sport";
  return (
    <section
      className={`event-popup ${dock} family-${family}${pressing(current) ? " is-pressure" : ""}`}
      role="dialog"
      aria-labelledby="event-popup-title"
      data-testid="event-popup"
      data-event-id={event.id}
      data-event-template={event.templateId}
      data-country={event.countryId}
      data-tabs={tabs.length}
    >
      {tabs.length > 1 && (
        <nav className="decision-tabs" aria-label={t("decisions.tabs.label")}>
          {tabs.map((tab) => {
            const first = tab.open[0] ?? tab.answered[0];
            const done = tab.open.length === 0;
            return (
              <button
                type="button"
                key={tab.key}
                className={pressing(tab) ? "is-pressure" : undefined}
                aria-pressed={tab === current}
                data-testid="decision-tab"
                data-answered={done}
                data-event-template={first?.templateId}
                title={first && text.title(first)}
                disabled={sending !== null}
                onClick={() => setPicked(tab.key)}
              >
                {done && <span aria-hidden="true">&#10003;</span>}
                {!done && pressing(tab) && <span aria-hidden="true">!</span>}
                {first && text.tabName(first, tab.open.length + tab.answered.length)}
                {done && <span className="sr-only">{` (${t("decisions.answered")})`}</span>}
                {!done && pressing(tab) && (
                  <span className="sr-only">{` (${t("decisions.trouble")})`}</span>
                )}
              </button>
            );
          })}
        </nav>
      )}
      <header>
        <span className="eyebrow">
          {t("events.popup.where", {
            kind: t("events.decision"),
            country: text.country(event.countryId),
            date: text.dateOf(event),
          })}
        </span>
        {tabs.length > 1 && (
          <small>
            {t("decisions.progress", {
              done: tabs.filter((tab) => tab.open.length === 0).length,
              count: tabs.length,
            })}
          </small>
        )}
      </header>
      {/* A long decision scrolls between the tabs and the purses. */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboards scroll it too */}
      <div className="decision-body" key={current.key} tabIndex={0}>
        {stars ? (
          <StarsTab events={stars} busy={busy} onAnswer={answer} />
        ) : current.open.length === 0 ? (
          <Answered events={current.answered} />
        ) : (
          current.open[0] && (
            <Decision
              key={current.open[0].id}
              event={current.open[0]}
              busy={busy}
              onChoose={(eventId, choiceId) => void answer([{ eventId, choiceId }])}
            />
          )
        )}
      </div>
      <footer>
        <small>
          {purses.length > 0 && (
            <span className="decision-purses" data-testid="decision-purses">
              {purses.map((payer) => (
                <b key={payer}>
                  {t(`decisions.purses.${payer}`, { cash: purseOf(snapshot, payer) })}
                </b>
              ))}
            </span>
          )}
          {t("decisions.leaveNote", {
            count: tabs.filter((tab) => tab.open.length > 0).length,
          })}
        </small>
        <button
          type="button"
          className="event-popup-later"
          data-testid="event-popup-later"
          disabled={sending !== null}
          onClick={() => onLeave(waiting.map(({ id }) => id))}
        >
          {t("decisions.leave")}
        </button>
      </footer>
    </section>
  );
}

/** The tab on show: the one the player opened, else the first with something to answer. */
export const currentTab = (tabs: readonly DecisionTab[], picked: string | null) =>
  tabs.find((tab) => tab.key === picked) ?? tabs.find((tab) => tab.open.length > 0);

/** A tab answered this turn: what was chosen. */
function Answered({ events }: { events: readonly EventRecord[] }): ReactNode {
  const { t } = useTranslation();
  const text = useEventText();
  const [first] = events;
  if (!text || !first) return null;
  const stars = first.templateId === NEW_STAR;
  return (
    <div data-testid="decision-answered">
      {stars && events.length > 1 && (
        <h3 id="event-popup-title">{text.tabName(first, events.length)}</h3>
      )}
      {events.map((event) => (
        <div key={event.id} className="decision-answer">
          {stars && events.length > 1 ? (
            <h4>{text.title(event)}</h4>
          ) : (
            <h3 id="event-popup-title">{text.title(event)}</h3>
          )}
          <p>
            {t(event.resolution?.cost ? "decisions.chosePaid" : "decisions.chose", {
              choice: text.choiceName(event, event.resolution?.choiceId ?? ""),
              cost: event.resolution?.cost ?? 0,
            })}
          </p>
        </div>
      ))}
    </div>
  );
}
