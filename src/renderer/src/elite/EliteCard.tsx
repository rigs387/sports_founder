import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { useOrdinal } from "./EliteStatus";

/**
 * Whether the flagship is Elite (GDD v1.56), at the top of the Flagship tab and the offseason
 * screen: its place, how far it is from one, who is around it, and what the player could still
 * build to climb.
 */
export function EliteCard({ snapshot, names }: { snapshot: TurnSnapshot; names: Names }) {
  const { t } = useTranslation();
  const ordinal = useOrdinal();
  const { places, flagship } = snapshot.elite;
  const league = snapshot.countries.find(
    (country) => country.countryId === snapshot.flagship.countryId,
  )?.league;
  if (!league) return null;
  const country = (id: string) => names.countries[id] ?? id;
  const { held, notice, rank, reach, above, below } = flagship;
  const state = held ? (notice ? "notice" : "held") : "out";
  const placeWords = rank === null ? "" : ordinal(rank);
  // Strong enough already, and waiting for the offseason to settle the places.
  const waiting = !held && rank !== null && reach >= 1;
  const why =
    state === "held"
      ? "held"
      : state === "notice"
        ? reach >= 1
          ? "recovered"
          : "notice"
        : rank === null
          ? "ladder"
          : waiting
            ? "waiting"
            : "out";
  return (
    <section
      className="flagship-card elite-card"
      aria-labelledby={`elite-card-${state}`}
      data-testid="elite-card"
      data-elite={state}
    >
      <h2 id={`elite-card-${state}`}>
        {t(`elite.card.${state}${rank === null ? "Unranked" : ""}`, { rank: placeWords })}
      </h2>
      <p>
        {t(`elite.why.${why}`, {
          places,
          last: ordinal(places),
          tier: t(`league.tiers.${league.tier}`),
          top: t("league.tiers.professional"),
        })}
      </p>
      {why !== "ladder" && (
        <div className="elite-reach">
          <progress
            max={1}
            value={Math.min(1, reach)}
            aria-label={t("elite.reachLabel", { last: ordinal(places) })}
          />
          <small>
            {reach >= 1
              ? t("elite.reached", { ahead: reach - 1, last: ordinal(places) })
              : t("elite.reach", { share: reach, last: ordinal(places) })}
          </small>
        </div>
      )}
      {(above || below) && (
        <p className="elite-around">
          {above && t("elite.above", { country: country(above) })}{" "}
          {below && t("elite.below", { country: country(below) })}
        </p>
      )}
      <h3>{t("elite.building")}</h3>
      <ul className="elite-building">
        {flagship.building.map((part) => (
          <li key={part.part} data-part={part.part}>
            <span>{t(`elite.parts.${part.part}`)}</span>
            <meter min={0} max={1} value={part.progress} />
            <small>
              {part.progress >= 1
                ? t("elite.full", { lift: part.lift })
                : t("elite.adds", { lift: part.lift, most: part.most })}
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}
