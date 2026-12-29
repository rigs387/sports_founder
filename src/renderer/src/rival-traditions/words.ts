import { useTranslation } from "react-i18next";
import type { RivalTraditionSnapshot } from "../../../sim";

/** A rival tradition in words (GDD v1.50 topic 4): on the country card and in rival news. */
export function useRivalTraditionWords() {
  const { t } = useTranslation();
  return {
    /** A legacy is named after its star and a song is quoted; every other name is whole. */
    name: ({ moment, name }: Pick<RivalTraditionSnapshot, "moment" | "name">): string =>
      moment === "legend" || moment === "retook"
        ? t(`rivalTraditions.names.${moment}`, { name })
        : name,
    /** The moment that made it; null for one the campaign began with. */
    fact: (tradition: RivalTraditionSnapshot): string | null =>
      tradition.moment === "start"
        ? null
        : t(`rivalTraditions.facts.${tradition.moment}`, { year: tradition.bornYear }),
  };
}
