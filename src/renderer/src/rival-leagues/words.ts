import { useTranslation } from "react-i18next";
import type { RivalLeagueSnapshot } from "../../../sim";

/** In trouble, or not yet back at the tier it collapsed from. */
export const inTrouble = (league: RivalLeagueSnapshot) =>
  league.health !== "healthy" || league.rebuilding !== null;

/** Smaller falls round to nothing. */
const SMALLEST_FALL = 0.005;

/**
 * What a rival's league says about itself (GDD v1.50 topic 2), only in trouble or rebuilding: one
 * line of reason, and what it means for the player. No money figures: rival budgets stay hidden.
 */
export function useRivalLeagueWords() {
  const { t } = useTranslation();
  const isDown = (league: RivalLeagueSnapshot) => league.incomeChange <= -SMALLEST_FALL;
  return {
    reason: (league: RivalLeagueSnapshot): string | null => {
      if (!inTrouble(league)) return null;
      if (isDown(league))
        return t("rivalLeagues.down", { value: -league.incomeChange, year: league.peakYear });
      if (league.health === "healthy" && league.rebuilding)
        return t("rivalLeagues.rebuilding", { year: league.rebuilding.year });
      return t("rivalLeagues.costs");
    },
    /** The Rivals view's one line: a rebuilding league's says where it is climbing back to. */
    why: (league: RivalLeagueSnapshot, reason: string | null): string => {
      if (!reason) return t("rivalLeagues.noTrouble");
      return league.rebuilding && isDown(league)
        ? t("rivalLeagues.whyRebuilding", {
            tier: t(`league.tiers.${league.rebuilding.tier}`),
            reason,
          })
        : reason;
    },
    short: (league: RivalLeagueSnapshot): string =>
      isDown(league)
        ? t("rivalLeagues.downShort", { value: -league.incomeChange })
        : t("rivalLeagues.costsShort"),
    meanings: (league: RivalLeagueSnapshot): string[] => [
      ...(league.health !== "healthy" ? [t("rivalLeagues.cornered")] : []),
      ...(league.rebuilding
        ? [t("rivalLeagues.noDeals", { tier: t(`league.tiers.${league.rebuilding.tier}`) })]
        : []),
    ],
  };
}
