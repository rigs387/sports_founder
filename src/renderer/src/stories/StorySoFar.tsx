import { useTranslation } from "react-i18next";
import type { EventRecord, LifeStorySnapshot, TurnSnapshot } from "../../../sim";
import { useGameStore } from "../state/game-store";
import { type StoryLine, useStoryWords } from "./words";
import "./stories.css";

// Personal stories on screen (GDD v1.49, tech plan 2.40 step 6): "The story so far" on every card
// of a story, and the Almanac's People you knew.

function Lines({ lines }: { lines: readonly StoryLine[] }) {
  return (
    <ol className="story-lines">
      {lines.map((line) => (
        <li key={line.text}>
          <span className="roll-year">{line.year}</span>
          <span>
            {line.text} {line.choice && <b>{line.choice}</b>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** What came before the chapter a card tells, and on the return, what it does there. */
export function StorySoFar({ event }: { event: EventRecord }) {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const words = useStoryWords(snapshot);
  const told = event.facts.story;
  const story = snapshot?.lifeStories.find((s) => s.id === told?.storyId);
  if (!told || !story) return null;
  const effect = told.chapter === "return" ? words.effect(story) : null;
  return (
    <div className="story-so-far" data-testid="story-so-far">
      {effect && (
        <p className="story-effect" data-testid="story-effect">
          <b>{effect}</b>
        </p>
      )}
      <h4>{t("stories.soFar")}</h4>
      <Lines lines={words.lines(story, told.chapter)} />
    </div>
  );
}

/**
 * The Almanac's People you knew (GDD v1.52): every story as far as it has come, the running ones first,
 * then the finished ones, newest first. Hidden until the first begins.
 */
export function Lives({ snapshot }: { snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const newest = [...snapshot.lifeStories].reverse();
  const stories = [
    ...newest.filter((story) => story.endedYear === null),
    ...newest.filter((story) => story.endedYear !== null),
  ];
  if (stories.length === 0) return null;
  return (
    <section className="almanac-card" aria-labelledby="almanac-lives-heading">
      <h2 id="almanac-lives-heading">{t("stories.lives.heading")}</h2>
      <ul className="lives" data-testid="almanac-lives">
        {stories.map((story) => (
          <Life key={story.id} story={story} snapshot={snapshot} />
        ))}
      </ul>
    </section>
  );
}

function Life({ story, snapshot }: { story: LifeStorySnapshot; snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const { names } = useGameStore();
  const words = useStoryWords(snapshot);
  return (
    <li>
      <h3>{story.name}</h3>
      <small>
        {t(`stories.${story.kind}.role`, {
          country: names?.countries[story.countryId] ?? story.countryId,
        })}
      </small>
      {story.endedYear === null && (
        <small className="life-running">{t("stories.lives.running")}</small>
      )}
      <Lines lines={words.lines(story, null)} />
    </li>
  );
}
