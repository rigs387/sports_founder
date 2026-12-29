import { useTranslation } from "react-i18next";
import type { RivalStarSnapshot } from "../../../sim";

/** A rival star's honors in words (GDD v1.50 topic 3): on the country card and a legend's news. */
export function useRivalStarWords() {
  const { t, i18n } = useTranslation();
  const list = new Intl.ListFormat(i18n.language);
  return {
    /** With the years of each MVP; empty for a star with no honors yet. */
    honors: (star: RivalStarSnapshot): string =>
      list.format([
        ...(star.mvpYears.length > 0
          ? [t("rivalStars.mvpYears", { years: list.format(star.mvpYears.map(String)) })]
          : []),
        ...(star.awards > 0 ? [t("rivalStars.awards", { count: star.awards })] : []),
      ]),
    /** A career's honors, as counts. */
    career: (mvps: number, awards: number): string =>
      list.format([
        ...(mvps > 0 ? [t("rivalStars.mvps", { count: mvps })] : []),
        ...(awards > 0 ? [t("rivalStars.awards", { count: awards })] : []),
      ]),
  };
}
