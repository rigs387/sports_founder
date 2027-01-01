import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { EventRecord, EventSnapshot } from "../../../sim";
import { Effect, useEventText } from "../components/event-text";
import { NEW_STAR, withoutChoice } from "../decisions/decisions";
import { RaceTable } from "../flagship/RaceTable";
import { mapSettings } from "../map/model";
import { useGameStore } from "../state/game-store";
import { StorySoFar } from "../stories/StorySoFar";
import { artOf } from "./art";
import { LossCauses } from "./LossCauses";
import { Masthead } from "./Masthead";
import { NewsArt } from "./NewsArt";
import { newsSize, ownEffects, pageStories, rewardsOf } from "./news";
import "./news.css";

// One news page a turn (GDD v1.51 topic 3): the turn's big and headline moments on the sport's own news
// site (GDD v1.55), the weightiest leading with a picture, then the small news in brief and what it all
// paid. One ordinary story has no page: it is the card beside the map (`NewsSlip`). Continue
// banks every reward at once, and Next Turn waits for it, so no big story slips by (GDD v1.26). A
// headline leads as breaking news over a dimmed map, and its country bursts on the way out.

export function NewsPage({ onBurst }: { onBurst: (countryId: string) => void }) {
  const { t, i18n } = useTranslation();
  const { snapshot, status, dispatchAction } = useGameStore();
  const text = useEventText();
  if (!snapshot || !text) return null;
  const inBrief = snapshot.newsInBrief.flatMap(
    (id) => snapshot.eventHistory.find((event) => event.id === id) ?? [],
  );
  const { stories, small } = pageStories(snapshot.events, inBrief);
  const [leading, ...rest] = stories;
  if (!leading) return null;
  const [lead] = leading.cards;
  const { identity } = snapshot;
  const families = new Set(stories.flatMap(({ cards }) => cards.map(({ family }) => family)));
  const headline = lead.weight === "headline";
  const lines = small.slice(0, mapSettings.news.briefLines);
  const noChoice = withoutChoice(snapshot.events);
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
        data-size={newsSize(snapshot.events)}
        data-tone={lead.tone}
        data-country={lead.countryId}
        data-stories={1 + rest.length}
        style={
          {
            "--sport-primary": identity.colors.primary,
            "--sport-secondary": identity.colors.secondary,
          } as CSSProperties
        }
      >
        <Masthead snapshot={snapshot} date={text.dateOf(lead)} />
        <ul className="news-sections" aria-label={t("news.sections")}>
          {FAMILIES.map((family) => (
            <li key={family} className={families.has(family) ? "is-told" : undefined}>
              {t(`events.mastheads.${family}`, { sport: identity.sportName })}
            </li>
          ))}
        </ul>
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
            <NewsArt art={artOf(lead, snapshot)} snapshot={snapshot} />
            <div className="news-lead-text">
              <small>
                {headline && <b data-testid="news-breaking">{t("events.popup.breaking")}</b>}
                {section(lead)}
              </small>
              <h2 id="news-lead">{text.together(everyCard(leading)) ?? text.title(lead)}</h2>
              {everyCard(leading).length > 1 ? (
                <StoryCards story={leading} />
              ) : (
                <StoryText event={lead} lines={text.factLines(lead)} />
              )}
            </div>
          </article>
          {rest.length > 0 && (
            <div className="news-more">
              {rest.map((story) => {
                const [event] = story.cards;
                const together = text.together(everyCard(story));
                return (
                  <article
                    key={event.id}
                    className={`news-story family-${event.family}${event.facts.story || together ? " is-wide" : ""}`}
                    data-testid="news-story"
                    data-event-template={event.templateId}
                    data-weight={event.weight}
                    data-family={event.family}
                  >
                    <small>{section(event)}</small>
                    <h3>{together ?? text.title(event)}</h3>
                    {/* The lead alone has room for its details; a Hall class still says who, and a boom's
                        or slump's last page what came of it. */}
                    {together ? (
                      <StoryCards story={story} />
                    ) : (
                      <StoryText
                        event={event}
                        lines={
                          event.facts.hall || event.facts.swing ? text.factLines(event, false) : []
                        }
                      />
                    )}
                  </article>
                );
              })}
            </div>
          )}
          {lines.length + noChoice.length > 0 && (
            <section className="news-brief" data-testid="news-brief">
              <h3>{t("news.inBrief")}</h3>
              <ul>
                <NoChoiceLines events={noChoice} />
                {lines.map((cards) => (
                  <li
                    key={cards[0].id}
                    data-event-template={cards[0].templateId}
                    data-cards={cards.length}
                  >
                    {text.together(cards) ?? text.brief(cards[0])}
                  </li>
                ))}
                {small.length > lines.length && (
                  <li>{t("news.more", { count: small.length - lines.length })}</li>
                )}
              </ul>
            </section>
          )}
        </div>
        <footer>
          <RewardLine waiting={stories.flatMap(({ cards }) => cards)} banked={inBrief} />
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

/** The site's sections, in order: one for each card family. */
const FAMILIES = ["season", "star", "tradition", "hall", "business", "rival", "sport"] as const;

type PageStory = ReturnType<typeof pageStories>["stories"][number];
const everyCard = ({ cards, joined }: PageStory): [EventRecord, ...EventRecord[]] => [
  ...cards,
  ...joined,
];

/** A story of several cards of one kind (GDD v1.52): each under its own line. */
export function StoryCards({ story }: { story: PageStory }) {
  const text = useEventText();
  return (
    <>
      {everyCard(story).map((event) => (
        <section key={event.id} className="news-card" data-testid="news-card">
          <h4>{text?.brief(event)}</h4>
          <StoryText event={event} lines={[]} />
        </section>
      ))}
    </>
  );
}

export function StoryText({
  event,
  lines,
}: {
  event: EventRecord | EventSnapshot;
  lines: readonly string[];
}) {
  const text = useEventText();
  const effects = "effects" in event ? ownEffects(event) : [];
  return (
    <>
      <p>{text?.body(event)}</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <LossCauses event={event} />
      <RaceTable event={event} />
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

/** Decisions with nothing to choose are news (GDD v1.51), on the page and the card: new stars together. */
export function NoChoiceLines({ events }: { events: readonly EventSnapshot[] }) {
  const { t, i18n } = useTranslation();
  const text = useEventText();
  if (!text) return null;
  const newStars = events.filter((event) => event.templateId === NEW_STAR);
  const why = (event: EventSnapshot) => {
    const blocker = event.choices.find((choice) => choice.blocker)?.blocker;
    return blocker
      ? t(`events.blockers.${blocker}`, {
          count: event.reversalTerms?.openings,
          payer: t(`events.payers.${event.payer}`),
        })
      : "";
  };
  return (
    <>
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
      {events
        .filter((event) => event.templateId !== NEW_STAR)
        .map((event) => (
          <li key={event.id} data-testid="news-no-choice">
            {t("news.noChoice", { title: text.title(event), why: why(event) })}
          </li>
        ))}
    </>
  );
}
