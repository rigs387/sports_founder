import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { BookChapter, BookEvent, TurnSnapshot } from "../../../sim";
import { useTraditionWords } from "../culture/traditions";
import { useTermVars } from "../identity/terms";
import { useStoryWords } from "../stories/words";
import { NOTES_PER_KIND } from "./drawings";

/** The book's words (GDD v1.63), all from what an event recorded. */
export function useBookWords(snapshot: TurnSnapshot, names: Names) {
  const { t, i18n } = useTranslation();
  const nouns = useTermVars(snapshot.identity.terms)();
  const traditions = useTraditionWords(snapshot);
  const stories = useStoryWords(snapshot);
  const list = (items: string[]) => new Intl.ListFormat(i18n.language).format(items);
  const country = (id: string | undefined) => (id ? (names.countries[id] ?? id) : "");
  const club = (id: number | undefined) => {
    const found = snapshot.flagship.clubs.find((entry) => entry.id === id);
    return found ? t("flagship.club", { place: found.place, nickname: found.nickname }) : "";
  };
  const option = (facts: BookEvent["facts"], value: string | undefined) =>
    facts.axis && value ? t(`genome.options.${facts.axis}.${value}`) : "";
  const vars = ({ kind, facts }: BookEvent) => {
    const tradition = snapshot.culture.traditions.find(({ id }) => id === facts.traditionId);
    const story = snapshot.lifeStories.find(({ id }) => id === facts.storyId);
    const rivals = (facts.sportIds ?? []).map((id) => t(`stories.sports.${id}`));
    const inductee = snapshot.hallOfFame.inductees.find((i) => i.playerId === facts.playerId);
    const head = kind === "familyHandoff" || kind === "founded" || kind === "retired";
    return {
      ...nouns,
      sport: snapshot.identity.sportName,
      place: snapshot.flagship.clubs.find((c) => c.id === snapshot.identity.foundingClubId)?.place,
      birthplace: t(`identity.birthplaces.${snapshot.identity.birthplace}`),
      country: country(facts.countryId),
      host: country(facts.hostId),
      club: club(facts.clubId),
      player: snapshot.flagship.players.find(({ id }) => id === facts.playerId)?.name ?? "",
      titles: inductee?.facts.titles ?? 0,
      // Names often start with "the", and here they are a heading.
      tradition: tradition
        ? traditions
            .name(tradition)
            .replace(/^./u, (first) => first.toLocaleUpperCase(i18n.language))
        : "",
      name: story?.name ?? snapshot.worldChampionship.founded?.name ?? "",
      rivals: list(rivals),
      Rival: names.sports[facts.sportIds?.[0] ?? ""] ?? "",
      goal: facts.goalId
        ? t(`almanac.legacy.goals.${facts.goalId}`, {
            rival: names.sports[snapshot.legacy.heartlandSportId] ?? "",
          })
        : "",
      trait: facts.axis ? t(`genome.axes.${facts.axis}`) : "",
      from: head ? (facts.from ?? "") : option(facts, facts.from),
      to: head ? (facts.to ?? "") : option(facts, facts.to),
      count: facts.count ?? 0,
      fromYear: facts.fromYear ?? 0,
      toYear: facts.toYear ?? 0,
    };
  };
  const context = ({ kind, facts }: BookEvent) =>
    kind === "reversal" && facts.sportIds?.length
      ? "rival"
      : kind === "firstWorldChampions" && facts.hostId === facts.countryId
        ? "home"
        : kind === "homeChampions" && facts.hostId === facts.countryId
          ? "home"
          : undefined;
  const say = (part: "title" | "line", event: BookEvent) =>
    t(`sport.book.events.${event.kind}.${part}`, { ...vars(event), context: context(event) });
  return {
    club,
    title: (event: BookEvent) => say("title", event),
    line: (event: BookEvent) => {
      // A person's return is told in their own story's words.
      const story = snapshot.lifeStories.find(({ id }) => id === event.facts.storyId);
      return story ? stories.returned(story) : say("line", event);
    },
    chapter: ({ opener }: BookChapter) =>
      opener.kind === "founded"
        ? t(`sport.book.firstChapter.${snapshot.identity.birthplace}`)
        : t(`sport.book.chapters.${opener.kind}`, { ...vars(opener), context: context(opener) }),
    note: (event: BookEvent, nth: number) =>
      t(`sport.book.notes.${event.kind}.${nth % NOTES_PER_KIND}`, vars(event)),
    years: ({ fromYear, toYear, current }: BookChapter) =>
      t(current && !snapshot.outcome ? "sport.book.yearsNow" : "sport.book.yearsEnd", {
        context: fromYear === toYear ? "one" : undefined,
        from: fromYear,
        to: toYear,
      }),
  };
}
