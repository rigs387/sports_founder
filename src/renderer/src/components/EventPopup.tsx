import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { EventSnapshot } from "../../../sim";
import { Emblem } from "../identity/Emblem";
import { geometry } from "../map/model";
import { useOutletName } from "../press/outlet";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";
import { Effect, useEventText } from "./event-text";
import { SpendLevels } from "./SpendLevels";
import "./event-popup.css";

// Event windows (GDD v1.25, v1.26): after Next Turn, big and headline moments come first (a back
// page, or a front page over a dimmed map), then the turn's decisions one at a time, each in the
// order its fact happened and with its country picked out on the map; minor moments are toasts.
// Big moments cannot be skipped. The board stays as the journal.

const byWhenItHappened = (a: EventSnapshot, b: EventSnapshot) =>
  a.quarter - b.quarter || a.id - b.id;

/**
 * The turn's cards over the map: the next unanswered decision as a window, and once none is
 * waiting, the moments as toasts. One thing at a time.
 */
export function EventLayer({
  autoCollect,
  onHighlight,
  onBurst,
}: {
  /** Minor moments collect themselves (GDD v1.32). */
  autoCollect: boolean;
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
  // Big and headline moments come before decisions.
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
  const collector = autoCollect ? <AutoCollect /> : null;
  if (news)
    return (
      <>
        {collector}
        <MomentWindow event={news} onBurst={onBurst} />
      </>
    );
  if (!current)
    return (
      <>
        {collector}
        {autoCollect ? null : <MomentToasts />}
      </>
    );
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
    <>
      {collector}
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
                  <div
                    className="event-popup-detail"
                    role="tooltip"
                    id={`event-choice-${option.id}`}
                  >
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
    </>
  );
}

/**
 * Auto-collect (GDD v1.32): every minor moment waiting is collected at once as it arrives, and one
 * line says how many and the PP they brought, for a few seconds. The journal keeps every card.
 */
function AutoCollect() {
  const { t } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const [note, setNote] = useState<{ count: number; pp: number; key: number } | null>(null);
  // Each set of waiting moments is tried once: a rejected collection is not retried in a loop.
  const tried = useRef("");
  const minor = (snapshot?.events ?? []).filter(
    (event) => event.kind === "moment" && event.weight === "minor",
  );
  const waiting = minor.map((event) => event.id).join(",");
  useEffect(() => {
    if (!waiting || status !== "ready" || snapshot?.outcome || tried.current === waiting) return;
    tried.current = waiting;
    const pp = minor.reduce(
      (sum, event) => sum + event.effects.reduce((s, e) => s + (e.type === "pp" ? e.amount : 0), 0),
      0,
    );
    setNote({ count: minor.length, pp, key: Date.now() });
    void dispatchAction({ type: "collectMinorMoments" });
  }, [waiting, status, snapshot?.outcome, minor, dispatchAction]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 5000);
    return () => clearTimeout(timer);
  }, [note]);
  if (!note) return null;
  return (
    <p className="moment-collected" role="status" data-testid="moment-collected" key={note.key}>
      {/* Late cards pay by kind, not PP (GDD v1.39): no "+0 PP". */}
      {t(note.pp > 0 ? "events.popup.collected" : "events.popup.collectedPlain", {
        count: note.count,
        pp: note.pp,
      })}
    </p>
  );
}

/**
 * The turn's minor moments as phone notifications (GDD v1.34): the outlet is the app, the sport's
 * emblem its icon. A click collects one; Next Turn collects the rest.
 */
function MomentToasts() {
  const { t } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const text = useEventText();
  const outletName = useOutletName(snapshot?.identity.sportName ?? "");
  if (!snapshot || !text || snapshot.outcome) return null;
  const { identity } = snapshot;
  const moments = snapshot.events
    .filter((event) => event.kind === "moment" && event.weight === "minor")
    .sort(byWhenItHappened);
  if (moments.length === 0) return null;
  const shown = moments.slice(0, 3);
  return (
    <section
      className="moment-toasts"
      aria-label={t("events.popup.moments")}
      data-testid="moment-toasts"
    >
      {shown.map((moment) => (
        <button
          type="button"
          key={moment.id}
          className="moment-toast"
          data-event-id={moment.id}
          data-event-template={moment.templateId}
          disabled={status !== "ready"}
          onClick={() => void dispatchAction({ type: "collectMoment", eventId: moment.id })}
        >
          <span className="moment-app">
            <Emblem
              {...identity.emblem}
              primary={identity.colors.primary}
              secondary={identity.colors.secondary}
              size={18}
              label={identity.sportName}
            />
            <b>{outletName(moment.outlet)}</b>
            <small>{text.dateOf(moment)}</small>
          </span>
          <strong>{text.title(moment)}</strong>
          <small className="moment-where">{text.country(moment.countryId)}</small>
          <ul className="choice-line">
            {moment.effects.slice(0, 1).map((effect) => (
              <Effect effect={effect} key={JSON.stringify(effect)} />
            ))}
          </ul>
          <span className="moment-collect">{t("events.collect")}</span>
        </button>
      ))}
      {moments.length > shown.length && (
        <p className="moment-more">
          {t("events.popup.moreMoments", { count: moments.length - shown.length })}
        </p>
      )}
    </section>
  );
}

/** Uncollected big and headline moments, in the order they happened (GDD v1.26). */
export function bigMoments(events: readonly EventSnapshot[]): EventSnapshot[] {
  return events
    .filter((event) => event.kind === "moment" && event.weight !== "minor")
    .sort(byWhenItHappened);
}

/**
 * A big moment as a news-site article over the map, or a headline as breaking news over a dimmed
 * map in the sport's colors (GDD v1.34: digital press). Collect is the only way on; a headline
 * bursts from its country.
 */
function MomentWindow({
  event,
  onBurst,
}: {
  event: EventSnapshot;
  onBurst: (countryId: string) => void;
}) {
  const { t } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const text = useEventText();
  const outletName = useOutletName(snapshot?.identity.sportName ?? "");
  if (!snapshot || !text) return null;
  const headline = event.weight === "headline";
  const x = geometry.markets[event.countryId]?.center[0] ?? 0;
  const dock = x < geometry.width / 2 ? "dock-right" : "dock-left";
  const { identity } = snapshot;
  // The outlet the story runs on (GDD v1.33), and the card family as its section.
  const masthead = outletName(event.outlet);
  const section =
    event.outlet.kind === "sport" && event.family === "sport"
      ? null
      : t(`events.mastheads.${event.family}`, { sport: identity.sportName });
  const page = (
    <section
      className={`moment-window family-${event.family}${headline ? " is-headline" : ` ${dock}`}${event.tone === "pressure" ? " is-pressure" : ""}`}
      role="dialog"
      aria-modal={headline}
      aria-labelledby="moment-window-title"
      data-testid="moment-window"
      data-weight={event.weight}
      data-family={event.family}
      data-event-template={event.templateId}
      data-country={event.countryId}
      style={
        headline
          ? ({
              "--sport-primary": identity.colors.primary,
              "--sport-secondary": identity.colors.secondary,
            } as React.CSSProperties)
          : undefined
      }
    >
      <header className="moment-masthead">
        <Emblem
          {...identity.emblem}
          primary={identity.colors.primary}
          secondary={identity.colors.secondary}
          size={headline ? 32 : 22}
          label={identity.sportName}
        />
        <strong>{masthead}</strong>
        {section && <span className="moment-section">{section}</span>}
      </header>
      {headline && (
        <p className="moment-breaking" data-testid="moment-breaking">
          <span>{t("events.popup.breaking")}</span>
          {text.country(event.countryId)}
        </p>
      )}
      <h2 id="moment-window-title">{text.title(event)}</h2>
      <small className="moment-dateline">
        {t("events.popup.dateline", {
          country: text.country(event.countryId),
          date: text.dateOf(event),
        })}
      </small>
      <p>{text.body(event)}</p>
      {text.factLines(event).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <StorySoFar event={event} />
      <footer>
        <ul className="moment-reward">
          {event.effects.map((effect) => (
            <Effect effect={effect} key={JSON.stringify(effect)} />
          ))}
        </ul>
        <button
          type="button"
          className="action-button"
          data-testid="moment-window-collect"
          disabled={status !== "ready"}
          onClick={() => {
            if (headline) onBurst(event.countryId);
            void dispatchAction({ type: "collectMoment", eventId: event.id });
          }}
        >
          {t("events.collect")}
        </button>
      </footer>
    </section>
  );
  return headline ? <div className="moment-backdrop">{page}</div> : page;
}
