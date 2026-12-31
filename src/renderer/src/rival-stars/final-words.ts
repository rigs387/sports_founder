import type { TFunction } from "i18next";
import type { RivalFinal } from "../../../sim";

/** Sports whose finals are told by their margin, "by 4 runs", not as a scoreline. */
const BY_MARGIN = ["cricket"];

/** A final's score as headlines use it, after the beaten side's name (GDD v1.52). */
export function finalScore(t: TFunction, sportId: string, { score }: Pick<RivalFinal, "score">) {
  const [won, lost] = score;
  return BY_MARGIN.includes(sportId)
    ? t("finals.byRuns", { count: won - lost })
    : t("finals.score", { won, lost });
}
