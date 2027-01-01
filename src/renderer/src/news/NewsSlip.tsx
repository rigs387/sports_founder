import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useEventText } from "../components/event-text";
import { withoutChoice } from "../decisions/decisions";
import { useGameStore } from "../state/game-store";
import { Masthead } from "./Masthead";
import { NoChoiceLines, RewardLine, StoryCards, StoryText } from "./NewsPage";
import { pageStories } from "./news";
import "./news.css";

/**
 * A turn's one ordinary story, on a card beside the map (GDD v1.55). Nothing waits for it: Next Turn
 * banks its reward, and it stays on the board.
 */
export function NewsSlip() {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const text = useEventText();
  const [away, setAway] = useState(false);
  const [story] = pageStories(snapshot?.events ?? [], []).stories;
  if (!snapshot || !text || !story || away) return null;
  const [event] = story.cards;
  const together = text.together(story.cards);
  const noChoice = withoutChoice(snapshot.events);
  return (
    <section
      className="news-slip"
      aria-labelledby="news-slip-title"
      data-testid="news-slip"
      data-country={event.countryId}
    >
      <Masthead snapshot={snapshot} date={text.dateOf(event)} />
      <button
        type="button"
        className="icon-button"
        data-testid="news-slip-close"
        aria-label={t("news.putAway")}
        onClick={() => setAway(true)}
      >
        &times;
      </button>
      <article
        className={`news-story family-${event.family}`}
        data-testid="news-story"
        data-event-template={event.templateId}
        data-weight={event.weight}
        data-family={event.family}
      >
        <small>
          {t("events.popup.dateline", {
            country: text.country(event.countryId),
            date: t(`events.mastheads.${event.family}`, { sport: snapshot.identity.sportName }),
          })}
        </small>
        <h3 id="news-slip-title">{together ?? text.title(event)}</h3>
        {together ? <StoryCards story={story} /> : <StoryText event={event} lines={[]} />}
      </article>
      {noChoice.length > 0 && (
        <section className="news-brief" data-testid="news-brief">
          <h4>{t("news.inBrief")}</h4>
          <ul>
            <NoChoiceLines events={noChoice} />
          </ul>
        </section>
      )}
      <RewardLine waiting={story.cards} banked={[]} />
    </section>
  );
}
