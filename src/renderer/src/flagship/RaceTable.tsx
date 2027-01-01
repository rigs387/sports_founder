import { useTranslation } from "react-i18next";
import type { EventRecord } from "../../../sim";
import { useEventText } from "../components/event-text";
import { ClubCrest } from "../crests/ClubCrest";
import { useGameStore } from "../state/game-store";

/** The table a race card tells (GDD v1.54): the top clubs, and the founding club wherever it is. */
export function RaceTable({ event }: { event: Pick<EventRecord, "facts"> }) {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const text = useEventText();
  const race = event.facts.race;
  if (!text || !race || race.rows.length === 0) return null;
  return (
    <table className="race-table" data-testid="race-table">
      <caption>{t("race.after", { round: race.round, rounds: race.rounds })}</caption>
      <thead>
        <tr>
          <th scope="col">
            <abbr title={t("flagship.table.position")}>#</abbr>
          </th>
          <th scope="col" className="club">
            {t("flagship.table.club")}
          </th>
          {(["won", "drawn", "lost"] as const).map((key) => (
            <th scope="col" key={key}>
              <abbr title={t(`race.${key}`)}>{t(`race.${key}Short`)}</abbr>
            </th>
          ))}
          <th scope="col">{t("race.points")}</th>
        </tr>
      </thead>
      <tbody>
        {race.rows.map((row) => (
          <tr key={row.clubId} className={row.clubId === race.clubId ? "is-told" : undefined}>
            <td>{row.place}</td>
            <th scope="row" className="club">
              {snapshot && <ClubCrest snapshot={snapshot} clubId={row.clubId} size={16} />}{" "}
              {text.club(row.clubId)}
              {row.clubId === race.foundingId && <small> {t("race.founding")}</small>}
            </th>
            <td>{row.won}</td>
            <td>{row.drawn}</td>
            <td>{row.lost}</td>
            <td>
              <b>{row.points}</b>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
