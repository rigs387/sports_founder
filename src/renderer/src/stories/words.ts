import { useTranslation } from "react-i18next";
import type { LifeStorySnapshot, TurnSnapshot } from "../../../sim";
import { PLAIN_TERMS, useTermVars } from "../identity/terms";
import { useGameStore } from "../state/game-store";

// The words of personal stories (GDD v1.49, tech plan 2.40 step 6): the cards' titles and bodies,
// "The story so far", and the Almanac's Lives. Everything is built from the recorded story, so a
// card in the journal tells the same story as the Almanac.

export type StoryChapter = "decision" | "again" | "return" | "end";

/** A dated line of a story; `choice` is what the player did, said after it. */
export interface StoryLine {
  year: number;
  text: string;
  choice?: string;
}

export function useStoryWords(snapshot: TurnSnapshot | null) {
  const { t, i18n } = useTranslation();
  const { names } = useGameStore();
  const termVars = useTermVars(snapshot?.identity.terms ?? PLAIN_TERMS);
  const vars = (story: LifeStorySnapshot) => {
    const { hardcoreFrom, hardcoreTo, age, seasons, scores, parent, place, job, known } =
      story.facts;
    const voice = names?.voices[story.sportId] ?? "";
    return {
      ...termVars({ score: scores ?? 0 }),
      name: story.name,
      country: names?.countries[story.countryId] ?? story.countryId,
      // As it reads inside a sentence, and at the start of one.
      rival: t(`stories.sports.${story.sportId}`),
      Rival: names?.sports[story.sportId] ?? story.sportId,
      voice,
      Voice: voice.charAt(0).toLocaleUpperCase() + voice.slice(1),
      sport: snapshot?.identity.sportName ?? "",
      from: hardcoreFrom ?? 0,
      to: hardcoreTo ?? 0,
      age: age ?? 0,
      seasons: seasons ?? 0,
      scores: scores ?? 0,
      parent: parent ?? "",
      place: place ?? "",
      job: job ? t(`stands.jobs.${job}`) : "",
      known: known ?? 0,
      cost: story.keepingCostPerYear,
      share: story.share,
      until: story.effectUntilYear ?? 0,
    };
  };
  /** A chapter's words: `_kept` or `_passed` once the choice is made. */
  const say = (story: LifeStorySnapshot, key: string) => {
    // The family's child starts close or distant (GDD v1.61), and some words tell which.
    const [first = "", part] = key.split(".");
    const own = `${first}_${story.facts.distant ? "distant" : "close"}${part ? `.${part}` : ""}`;
    const base = `stories.${story.kind}`;
    return t(i18n.exists(`${base}.${own}`) ? `${base}.${own}` : `${base}.${key}`, vars(story));
  };
  const chose = (story: LifeStorySnapshot) => (story.choice === "kept" ? "kept" : "passed");
  const key = (story: LifeStorySnapshot, chapter: StoryChapter) =>
    chapter === "again"
      ? "again"
      : chapter === "decision"
        ? // A fan asks for what their job needs.
          story.kind === "fan"
          ? `ask.${story.facts.job}`
          : "decision"
        : `${chapter}_${chose(story)}`;
  /** Asked a second time, what it does and takes is more. */
  const now = (story: LifeStorySnapshot, what: string) =>
    say(story, story.turnedDown && story.choice === null ? `again_${what}` : what);
  return {
    title: (story: LifeStorySnapshot, chapter: StoryChapter) =>
      say(story, `${key(story, chapter)}.title`),
    body: (story: LifeStorySnapshot, chapter: StoryChapter) =>
      say(story, `${key(story, chapter)}.body`),
    /** What keeping the person close does, and what it takes in place of money. */
    keep: (story: LifeStorySnapshot) => now(story, "keep"),
    price: (story: LifeStorySnapshot) => now(story, "price"),
    letGo: (story: LifeStorySnapshot) => now(story, "letGo"),
    /** What the return does in the country, or null before it. */
    effect: (story: LifeStorySnapshot): string | null => {
      if (story.effect === null) return null;
      return t(`stories.effects.${story.effect}`, vars(story));
    },
    /** What they did when they came back. */
    returned: (story: LifeStorySnapshot) => say(story, `returned_${chose(story)}`),
    /** The story up to a chapter, that chapter left out (its card tells it); null: all of it. */
    lines: (story: LifeStorySnapshot, before: StoryChapter | null): StoryLine[] => {
      const lines: StoryLine[] = [{ year: story.beganYear, text: say(story, "began") }];
      if (before === "decision") return lines;
      if (before === "again")
        return [...lines, { year: story.decidedYear, text: say(story, "turnedDown") }];
      lines.push({
        year: story.decidedYear,
        text: say(story, "decided"),
        ...(story.choice === null ? {} : { choice: say(story, `choice_${chose(story)}`) }),
      });
      if (before === "return" || story.returnedYear === null) return lines;
      lines.push({ year: story.returnedYear, text: say(story, `returned_${chose(story)}`) });
      if (before === "end" || story.endedYear === null) return lines;
      lines.push({ year: story.endedYear, text: say(story, `ended_${chose(story)}`) });
      return lines;
    },
  };
}
