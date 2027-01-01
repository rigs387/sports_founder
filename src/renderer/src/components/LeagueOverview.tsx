import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { Action, TurnSnapshot } from "../../../sim";
import { BudgetCard } from "../budget/BudgetCard";
import { EliteStatus } from "../elite/EliteStatus";
import { RivalLeaguesTable } from "../rival-leagues/RivalLeaguesTable";
import { BulkPromotion } from "./BulkPromotion";
import { LeagueControls } from "./LeagueControls";
import { LeaguesTable } from "./LeaguesTable";
import "./leagues-table.css";

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  initialCountryId: string | null;
  onAction: (action: Action) => void;
  onInspect: (id: string) => void;
}

/** The Leagues tab: the player's leagues, or the rivals' (GDD v1.50 topic 2). */
export function LeagueOverview(props: Props) {
  const { t } = useTranslation();
  const [view, setView] = useState<"yours" | "rivals">("yours");
  return (
    <>
      <fieldset className="leagues-switch" aria-label={t("rivalLeagues.switch")}>
        {(["yours", "rivals"] as const).map((id) => (
          <button
            key={id}
            type="button"
            data-testid={`leagues-${id}`}
            aria-pressed={view === id}
            onClick={() => setView(id)}
          >
            {t(`rivalLeagues.${id}`)}
          </button>
        ))}
      </fieldset>
      {view === "yours" ? (
        <YourLeagues {...props} />
      ) : (
        <RivalLeaguesTable
          snapshot={props.snapshot}
          names={props.names}
          onInspect={props.onInspect}
        />
      )}
    </>
  );
}

function YourLeagues({ snapshot, names, busy, initialCountryId, onAction, onInspect }: Props) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState(initialCountryId ?? snapshot.anchorCountryId);
  const name = (id: string) => names.countries[id] ?? id;
  const countries = snapshot.countries
    .filter((country) => country.league)
    .sort((a, b) => name(a.countryId).localeCompare(name(b.countryId), i18n.language));
  const country =
    countries.find((item) => item.countryId === selected) ??
    countries.find((item) => item.countryId === snapshot.anchorCountryId) ??
    countries[0];
  if (!country?.league) return <p>{t("league.manage.none")}</p>;
  const countryName = (id: string) => name(id);
  return (
    <div className="league-overview">
      <BulkPromotion snapshot={snapshot} country={countryName} busy={busy} onAction={onAction} />
      <BudgetCard snapshot={snapshot} names={names} busy={busy} onAction={onAction} readOnly />
      <LeaguesTable
        snapshot={snapshot}
        names={names}
        selected={country.countryId}
        onSelect={setSelected}
      />
      <label className="league-picker">
        {t("league.manage.select")}
        <select
          data-testid="league-picker"
          value={country.countryId}
          onChange={(event) => setSelected(event.currentTarget.value)}
        >
          {countries.map((item) => (
            <option key={item.countryId} value={item.countryId}>
              {t("league.manage.option", {
                country: name(item.countryId),
                tier: t(`league.tiers.${item.league?.tier}`),
                health: t(`league.healthLevels.${item.league?.health}`),
              })}
            </option>
          ))}
        </select>
      </label>
      <div className="league-overview-heading">
        <div>
          <h3>{name(country.countryId)}</h3>
          <p>
            {t("map.leagueName", { tier: t(`league.tiers.${country.league.tier}`) })}{" "}
            <EliteStatus
              elite={country.elite}
              flagship={country.countryId === snapshot.flagship.countryId}
            />
          </p>
        </div>
        <span className={`health-pill ${country.league.health}`}>
          {t(`league.healthLevels.${country.league.health}`)}
        </span>
        <button
          type="button"
          className="action-button"
          onClick={() => onInspect(country.countryId)}
        >
          {t("actions.inspect")}
        </button>
      </div>
      <LeagueControls
        key={country.countryId}
        country={country}
        countryName={name(country.countryId)}
        snapshot={snapshot}
        busy={busy}
        onAction={onAction}
      />
    </div>
  );
}
