import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { RivalEliteStatus } from "../elite/EliteStatus";
import { SPORT_ORDER } from "../sports/palette";
import { SportChip } from "../sports/SportChip";
import { sportName } from "../standings/StandingsPanel";
import { rivalLeagueRows } from "./rows";
import { inTrouble, useRivalLeagueWords } from "./words";

/**
 * The Leagues tab's Rivals view (GDD v1.50 topic 2): Minor Pro and Professional rival leagues, troubled
 * first, then the biggest. A row opens the country.
 */
export function RivalLeaguesTable({
  snapshot,
  names,
  onInspect,
}: {
  snapshot: TurnSnapshot;
  names: Names;
  onInspect: (countryId: string) => void;
}) {
  const { t } = useTranslation();
  const words = useRivalLeagueWords();
  const [sport, setSport] = useState("all");
  const rows = rivalLeagueRows(snapshot).filter(
    (row) => sport === "all" || row.league.sportId === sport,
  );
  return (
    <section data-testid="rival-leagues">
      <div className="rival-leagues-bar">
        <p data-testid="rival-leagues-summary">
          {t("rivalLeagues.summary", {
            troubled: rows.filter((row) => inTrouble(row.league)).length,
            count: rows.length,
          })}
        </p>
        <label>
          {t("rivalLeagues.sport")}{" "}
          <select
            value={sport}
            data-testid="rival-leagues-sport"
            onChange={(event) => setSport(event.currentTarget.value)}
          >
            <option value="all">{t("rivalLeagues.allSports")}</option>
            {SPORT_ORDER.filter((id) => id !== "player").map((id) => (
              <option key={id} value={id}>
                {sportName(snapshot, names, id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {rows.length === 0 ? (
        <p>{t("rivalLeagues.none")}</p>
      ) : (
        <div className="leagues-table-wrap is-rivals">
          <table className="leagues-table">
            <thead>
              <tr>
                {(["league", "tier", "health", "hardcore", "why"] as const).map((column) => (
                  <th scope="col" key={column}>
                    {t(`rivalLeagues.columns.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ country, league, hardcore }) => (
                <tr
                  key={`${country.countryId}/${league.sportId}`}
                  data-country={country.countryId}
                  data-sport={league.sportId}
                  data-trouble={inTrouble(league)}
                  onClick={() => onInspect(country.countryId)}
                >
                  <th scope="row">
                    <button type="button" className="rival-league-name">
                      <SportChip sportId={league.sportId} />
                      {t("rivalLeagues.name", {
                        sport: sportName(snapshot, names, league.sportId),
                        country: names.countries[country.countryId] ?? country.countryId,
                      })}
                    </button>
                  </th>
                  <td>
                    {t(`league.tiers.${league.tier}`)} <RivalEliteStatus league={league} />
                  </td>
                  <td>
                    <span className={`health-pill ${league.health}`}>
                      {t(`league.healthLevels.${league.health}`)}
                    </span>
                  </td>
                  <td>{t("format.compact", { value: hardcore })}</td>
                  <td className="rival-league-why">{words.why(league, words.reason(league))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
