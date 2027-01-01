import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { rivalLeagueRows } from "../rival-leagues/rows";
import { inTrouble, useRivalLeagueWords } from "../rival-leagues/words";
import { finalScore } from "../rival-stars/final-words";
import { useRivalStarWords } from "../rival-stars/words";
import { useRivalTraditionWords } from "../rival-traditions/words";
import { SPORT_ORDER } from "../sports/palette";
import { SportChip } from "../sports/SportChip";
import { sportName } from "../standings/StandingsPanel";
import { rivalWing, strongestRival } from "./rival-wing";
import "./rival-wing.css";

/**
 * The Almanac's Rival sports wing (GDD v1.50 topic 4): one sport at a time, opening on the
 * strongest. Its stars and legends, the traditions it kept and lost, its world championship MVPs
 * and its leagues in numbers.
 */
export function RivalWing({ snapshot, names }: { snapshot: TurnSnapshot; names: Names }) {
  const { t } = useTranslation();
  const starWords = useRivalStarWords();
  const traditionWords = useRivalTraditionWords();
  const leagueWords = useRivalLeagueWords();
  const [picked, setPicked] = useState<string | null>(null);
  const sportId = picked ?? strongestRival(snapshot);
  const wing = rivalWing(snapshot, sportId);
  const country = (id: string) => names.countries[id] ?? id;
  const troubled = rivalLeagueRows(snapshot).filter(
    ({ league }) => league.sportId === sportId && inTrouble(league),
  );
  return (
    <section
      className="almanac-card rival-wing"
      aria-labelledby="almanac-rivals-heading"
      data-testid="almanac-rivals"
      data-sport={sportId}
    >
      <h2 id="almanac-rivals-heading">{t("almanac.rivals.heading")}</h2>
      <fieldset className="rival-wing-sports" aria-label={t("almanac.rivals.sport")}>
        {SPORT_ORDER.filter((id) => id !== "player").map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === sportId}
            data-sport={id}
            onClick={() => setPicked(id)}
          >
            <SportChip sportId={id} />
            {sportName(snapshot, names, id)}
          </button>
        ))}
      </fieldset>
      <div className="rival-wing-columns">
        <div>
          <h3>{t("almanac.rivals.stars")}</h3>
          {wing.stars.length === 0 ? (
            <p className="almanac-empty">{t("almanac.rivals.noStars")}</p>
          ) : (
            <ul data-testid="rival-wing-stars">
              {wing.stars.map((star) => (
                <li key={star.id}>
                  <strong>{star.name}</strong>
                  <small>{country(star.countryId)}</small>
                  <small>{starWords.honors(star) || t("almanac.rivals.noHonors")}</small>
                </li>
              ))}
            </ul>
          )}
          <h3>{t("almanac.rivals.legends")}</h3>
          {wing.legends.length === 0 ? (
            <p className="almanac-empty">{t("almanac.rivals.noLegends")}</p>
          ) : (
            <ul data-testid="rival-wing-legends">
              {wing.legends.map((star) => (
                <li key={star.id}>
                  <strong>{star.name}</strong>
                  <small>
                    {t(
                      star.fromYear === null
                        ? "almanac.rivals.careerUntil"
                        : "almanac.rivals.career",
                      { country: country(star.countryId), from: star.fromYear, to: star.toYear },
                    )}
                  </small>
                  <small>{starWords.honors(star)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3>{t("almanac.rivals.traditions")}</h3>
          {wing.kept.length === 0 ? (
            <p className="almanac-empty">{t("almanac.rivals.noTraditions")}</p>
          ) : (
            <ul data-testid="rival-wing-traditions">
              {wing.kept.map((tradition) => (
                <li key={tradition.id}>
                  <strong>{traditionWords.name(tradition)}</strong>
                  <small>
                    {t("almanac.rivals.tradition", {
                      type: t(`culture.types.${tradition.type}`),
                      country: country(tradition.countryId),
                    })}
                  </small>
                  {tradition.moment !== "start" && <small>{traditionWords.fact(tradition)}</small>}
                </li>
              ))}
            </ul>
          )}
          {wing.lost.length > 0 && (
            <>
              <h3>{t("almanac.rivals.lostHeading")}</h3>
              <ul className="rival-wing-lost" data-testid="rival-wing-lost">
                {wing.lost.map(({ tradition, lost }) => (
                  <li key={tradition.id} data-reason={lost.reason}>
                    <strong>{traditionWords.name(tradition)}</strong>
                    <small>
                      {t(
                        tradition.bornYear === null
                          ? "almanac.rivals.lostUntil"
                          : "almanac.rivals.lost",
                        {
                          country: country(tradition.countryId),
                          from: tradition.bornYear,
                          to: lost.year,
                          reason: t(`rivalTraditions.lost.${lost.reason}`),
                        },
                      )}
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div>
          <h3>{t("almanac.rivals.mvps")}</h3>
          {!wing.championship ? (
            <p className="almanac-empty" data-testid="rival-wing-no-championship">
              {t("almanac.rivals.noChampionship")}
            </p>
          ) : wing.championship.editions.length === 0 ? (
            <p className="almanac-empty">
              {t("almanac.rivals.noMvps", { year: wing.championship.nextYear })}
            </p>
          ) : (
            <ol className="roll" data-testid="rival-wing-mvps">
              {wing.championship.editions.map((edition) => (
                <li key={edition.year}>
                  <span className="roll-year">{edition.year}</span>
                  <span>
                    <strong>{edition.mvp}</strong>
                    <small>
                      {edition.final
                        ? t("almanac.rivals.final", {
                            champion: country(edition.championId),
                            runnerUp: country(edition.final.runnerUpId),
                            score: finalScore(t, sportId, edition.final),
                          })
                        : country(edition.championId)}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <h3>{t("almanac.rivals.leagues")}</h3>
          {wing.elite.length > 0 && (
            <p data-testid="rival-wing-elite">
              {t("almanac.rivals.eliteLeagues", { names: wing.elite.map(country) })}
            </p>
          )}
          <p data-testid="rival-wing-leagues">
            <strong>
              {t("almanac.rivals.leagueCounts", {
                professional: wing.professional,
                minorPro: wing.minorPro,
              })}
            </strong>
          </p>
          {troubled.length === 0 ? (
            <p className="almanac-empty">{t("almanac.rivals.noTrouble")}</p>
          ) : (
            <ul data-testid="rival-wing-trouble">
              {troubled.map(({ country: home, league }) => (
                <li key={home.countryId}>
                  <span className="rival-wing-league">
                    <strong>{country(home.countryId)}</strong>
                    <span className={`health-pill ${league.health}`}>
                      {t(`league.healthLevels.${league.health}`)}
                    </span>
                  </span>
                  <small>{leagueWords.why(league, leagueWords.reason(league))}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
