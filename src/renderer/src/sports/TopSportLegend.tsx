import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { TurnSnapshot } from "../../../sim";
import { sportName } from "../standings/StandingsPanel";
import { leadingSports } from "./leaders";
import { SportChip } from "./SportChip";

/** The "#1 sport" view's key (GDD v1.45 topic 9), over the map while the view is on. */
export function TopSportLegend({ snapshot, names }: { snapshot: TurnSnapshot; names: Names }) {
  const { t } = useTranslation();
  const rows = leadingSports(snapshot);
  return (
    <section
      className="top-sport-legend"
      data-testid="top-sport-legend"
      aria-label={t("sports.legendLabel")}
    >
      <header>
        <span>{t("sports.legendHeading")}</span>
        <span>{t("sports.legendCount")}</span>
      </header>
      <ol>
        {rows.map((row) => (
          <li key={row.sportId} data-sport={row.sportId} data-count={row.count}>
            <SportChip sportId={row.sportId} />
            <span>{sportName(snapshot, names, row.sportId)}</span>
            <b>{row.count}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
