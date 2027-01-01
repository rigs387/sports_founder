import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { FanVoiceSnapshot, TurnSnapshot } from "../../../sim";

/**
 * A regular's words (GDD v1.49, v1.61): what just happened, something they remember, their first
 * year here, or how the sport is doing in their market; always with the fact behind it.
 */
export function useFanWords(snapshot: TurnSnapshot | null, names: Names | null) {
  const { t } = useTranslation();
  const country = (id: string | null) => (id ? (names?.countries[id] ?? id) : "");
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
  const pick = (key: string, line: number, vars: object): string => {
    const lines = t(key, { ...vars, returnObjects: true }) as unknown;
    return Array.isArray(lines) ? String(lines[line % lines.length]) : String(lines);
  };
  type Told = NonNullable<FanVoiceSnapshot["told"]>;
  const newsVars = (voice: FanVoiceSnapshot, told: Told) => {
    const club = snapshot?.flagship.clubs.find((c) => c.id === told.clubId);
    const rival = told.sportId ? t(`stories.sports.${told.sportId}`) : "";
    return {
      year: told.year,
      club: club ? t("flagship.club", { place: club.place, nickname: club.nickname }) : "",
      player: told.name ?? "",
      rival,
      Rival: capital(rival),
      country: country(voice.countryId),
      there: country(told.countryId),
    };
  };
  const moodWords = (voice: FanVoiceSnapshot) => {
    const speaker = names?.voices[voice.rivalId ?? ""] ?? "";
    const vars = {
      rival: voice.rivalId ? t(`stories.sports.${voice.rivalId}`) : "",
      Voice: capital(speaker),
      change: Math.abs(voice.change ?? 0),
      count: voice.neglectedYears,
    };
    const { mood } = voice;
    const fact =
      mood === "challenged" && voice.surge
        ? "challenged_surge"
        : mood === "top" && !voice.rivalId
          ? "top_alone"
          : mood === "steady" && voice.change === null
            ? "steady_new"
            : mood;
    return {
      line: pick(`stands.lines.${voice.job}.${mood}`, voice.line, vars),
      fact: t(`stands.facts.${fact}`, vars),
    };
  };
  const said = (voice: FanVoiceSnapshot): { line: string; fact: string } => {
    const { says, told, before, line } = voice;
    if (says === "first" && before)
      return {
        line: pick(`stands.first.${before.tie}`, line, { before: before.name }),
        fact: t(`stands.firstFact.${before.tie}`, { before: before.name }),
      };
    if (!told) return moodWords(voice);
    const vars = newsVars(voice, told);
    const fact = t(`stands.newsFacts.${told.topic}`, vars);
    return says === "memory"
      ? {
          line: pick(`stands.memory.${told.topic}`, line, vars),
          fact: t("stands.memoryFact", { year: told.year, fact }),
        }
      : {
          line: pick(`stands.news.${told.topic}`, line, vars),
          fact: t("stands.newsFact", { fact }),
        };
  };
  return (voice: FanVoiceSnapshot) => {
    const { line, fact } = said(voice);
    return {
      line: t("stands.quote", { line }),
      who: t("stands.who", { ...voice, job: t(`stands.jobs.${voice.job}`) }),
      fact,
      /** What they remember, oldest first. */
      memories: voice.memories.map((memory) => ({
        year: memory.year,
        text: t(`stands.newsFacts.${memory.topic}`, newsVars(voice, memory)),
      })),
    };
  };
}
