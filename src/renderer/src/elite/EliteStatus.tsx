import { useTranslation } from "react-i18next";
import type { CountrySnapshot, RivalLeagueSnapshot } from "../../../sim";
import "./elite.css";

/** "1st", "9th": a place in words the locale file decides. */
export function useOrdinal() {
  const { t } = useTranslation();
  return (rank: number) => t("elite.place", { count: rank, ordinal: true });
}

/**
 * A league's Elite place in a few words (GDD v1.56), beside its step on the ladder. A league without
 * one shows nothing, except the flagship, which always says where it stands.
 */
export function EliteStatus({
  elite,
  flagship = false,
}: {
  elite: CountrySnapshot["elite"];
  flagship?: boolean;
}) {
  const { t } = useTranslation();
  const ordinal = useOrdinal();
  if (!elite || (!elite.held && !flagship)) return null;
  const state = elite.held ? (elite.notice ? "notice" : "held") : "out";
  const key = elite.rank === null ? `${state}Unranked` : state;
  return (
    <span className="elite-status" data-elite={state} data-testid="elite-status">
      {t(`elite.status.${key}`, { rank: elite.rank === null ? "" : ordinal(elite.rank) })}
    </span>
  );
}

/** A rival league's Elite place. */
export function RivalEliteStatus({ league }: { league: RivalLeagueSnapshot }) {
  const { t } = useTranslation();
  if (!league.elite) return null;
  const state = league.notice ? "notice" : "held";
  return (
    <span className="elite-status" data-elite={state}>
      {t(`elite.status.${state}Unranked`)}
    </span>
  );
}
