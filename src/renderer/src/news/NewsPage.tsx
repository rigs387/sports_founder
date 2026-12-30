import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { EventRecord, EventSnapshot } from "../../../sim";
import { Effect, useEventText } from "../components/event-text";
import { NEW_STAR, withoutChoice } from "../decisions/decisions";
import { Emblem } from "../identity/Emblem";
import { mapSettings } from "../map/model";
import { useOutletName } from "../press/outlet";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";
import { bigMoments, ownEffects, rewardsOf } from "./news";
import "./news.css";

// One news page a turn (GDD v1.51 topic 3): the turn's big and headline moments on a news site's page
// (GDD v1.34), the weightiest leading, then the small news in brief and what it all paid. Continue
// banks every reward at once, and Next Turn waits for it, so no big story slips by (GDD v1.26). A
// headline leads as breaking news over a dimmed map, and its country bursts on the way out.

export function NewsPage({ onBurst }: { onBurst: (countryId: string) => void }) {
  const { t, i18n } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const text = useEventText();
  const outletName = useOutletName(snapshot?.identity.sportName ?? "");
  if (!snapshot || !text) return null;
  const [lead, ...rest] = bigMoments(snapshot.events);
  if (!lead) return null;
  const { identity } = snapshot;
  const headline = lead.weight === "headline";
  const inBrief = snapshot.newsInBrief.flatMap(
    (id) => snapshot.eventHistory.find((event) => event.id === id) ?? [],
  );
  const lines = inBrief.slice(0, mapSettings.news.briefLines);
  // Decisions with nothing to choose are news (GDD v1.51), new stars together.
  const noChoice = withoutChoice(snapshot.events);
  const newStars = noChoice.filter((event) => event.templateId === NEW_STAR);
  const why = (event: EventSnapshot) => {
    const blocker = event.choices.find((choice) => choice.blocker)?.blocker;
    return blocker
      ? t(`events.blockers.${blocker}`, {
          count: event.reversalTerms?.openings,
          payer: t(`events.payers.${event.payer}`),
        })
      : "";
  };
  const section = (event: EventSnapshot) =>
    t("events.popup.dateline", {
      country: text.country(event.countryId),
      date: t(`events.mastheads.${event.family}`, { sport: identity.sportName }),
    });
  return (
    <div className={`news-layer${headline ? " is-headline" : ""}`}>
      <section
        className="news-page"
        role="dialog"
        aria-modal={headline}
        aria-labelledby="news-lead"
        data-testid="news-page"
        data-weight={lead.weight}
        data-country={lead.countryId}
        data-stories={1 + rest.length}
        style={
          {
            "--sport-primary": identity.colors.primary,
            "--sport-secondary": identity.colors.secondary,
          } as CSSProperties
        }
      >
        <header className="news-masthead">
          <Emblem
            {...identity.emblem}
            primary={identity.colors.primary}
            secondary={identity.colors.secondary}
            size={26}
            label={identity.sportName}
          />
          <strong>{outletName(lead.outlet)}</strong>
          <span>{text.dateOf(lead)}</span>
        </header>
        {/* A long page scrolls between its masthead and Continue. */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboards scroll it too */}
        <div className="news-body" tabIndex={0}>
          <article
            className={`news-story news-lead family-${lead.family}`}
            data-testid="news-story"
            data-event-template={lead.templateId}
            data-weight={lead.weight}
            data-family={lead.family}
          >
            <small>
              {headline && <b data-testid="news-breaking">{t("events.popup.breaking")}</b>}
              {section(lead)}
            </small>
            <h2 id="news-lead">{text.title(lead)}</h2>
            <StoryText event={lead} lines={text.factLines(lead)} />
          </article>
          {rest.length > 0 && (
            <div className="news-more">
              {rest.map((event) => (
                <article
                  key={event.id}
                  className={`news-story family-${event.family}${event.facts.story ? " is-wide" : ""}`}
                  data-testid="news-story"
                  data-event-template={event.templateId}
                  data-weight={event.weight}
                  data-family={event.family}
                >
                  <small>{section(event)}</small>
                  <h3>{text.title(event)}</h3>
                  {/* The lead alone has room for its details; a Hall class still says who. */}
                  <StoryText
                    event={event}
                    lines={event.facts.hall ? text.factLines(event, false) : []}
                  />
                </article>
              ))}
            </div>
          )}
          {lines.length + noChoice.length > 0 && (
            <section className="news-brief" data-testid="news-brief">
              <h3>{t("news.inBrief")}</h3>
              <ul>
                {newStars[0] && (
                  <li data-testid="news-no-choice">
                    {t("news.noChoiceStars", {
                      count: newStars.length,
                      names: new Intl.ListFormat(i18n.language).format(
                        newStars.map((event) => text.player(event.facts.star?.playerId)),
                      ),
                      why: why(newStars[0]),
                    })}
                  </li>
                )}
                {noChoice
                  .filter((event) => event.templateId !== NEW_STAR)
                  .map((event) => (
                    <li key={event.id} data-testid="news-no-choice">
                      {t("news.noChoice", { title: text.title(event), why: why(event) })}
                    </li>
                  ))}
                {lines.map((event) => (
                  <li key={event.id} data-event-template={event.templateId}>
                    {text.brief(event)}
                  </li>
                ))}
                {inBrief.length > lines.length && (
                  <li>{t("news.more", { count: inBrief.length - lines.length })}</li>
                )}
              </ul>
            </section>
          )}
        </div>
        <footer>
          <RewardLine waiting={[lead, ...rest]} banked={inBrief} />
          <button
            type="button"
            className="action-button"
            data-testid="news-continue"
            disabled={status !== "ready"}
            onClick={() => {
              if (headline) onBurst(lead.countryId);
              void dispatchAction({ type: "collectMoments" });
            }}
          >
            {t("news.continue")}
          </button>
        </footer>
      </section>
    </div>
  );
}

function StoryText({ event, lines }: { event: EventSnapshot; lines: readonly string[] }) {
  const text = useEventText();
  const effects = ownEffects(event);
  return (
    <>
      <p>{text?.body(event)}</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <StorySoFar event={event} />
      {effects.length > 0 && (
        <ul className="news-effects">
          {effects.map((effect) => (
            <Effect effect={effect} key={JSON.stringify(effect)} />
          ))}
        </ul>
      )}
    </>
  );
}

/** What stories pay, added up: those waiting on Continue and those already banked. */
export function RewardLine({
  waiting,
  banked,
}: {
  waiting: readonly EventSnapshot[];
  banked: readonly EventRecord[];
}) {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const { pp, seatCash, leagueCash, traditions } = rewardsOf(
    waiting,
    banked,
    snapshot?.flagship.countryId ?? "",
  );
  return (
    <ul className="news-rewards" data-testid="news-rewards">
      {pp > 0 && <li data-reward="pp">{t("news.rewards.pp", { value: pp })}</li>}
      {seatCash > 0 && (
        <li data-reward="seatCash">{t("news.rewards.seatCash", { cash: seatCash })}</li>
      )}
      {leagueCash > 0 && (
        <li data-reward="leagueCash">{t("news.rewards.leagueCash", { cash: leagueCash })}</li>
      )}
      {traditions > 0 && (
        <li data-reward="traditions">{t("news.rewards.traditions", { count: traditions })}</li>
      )}
    </ul>
  );
}
