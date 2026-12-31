import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { CountrySnapshot, LeagueSnapshot, TurnSnapshot } from "../../../sim";
import { mapSettings } from "../map/model";
import { useRivalLeagueWords } from "../rival-leagues/words";
import { sportName } from "../standings/StandingsPanel";
import {
  barelyReached,
  FOCUS_GLYPH,
  fitAverages,
  fitBand,
  fitDiscovered,
  fundIncome,
  fundTotal,
  type KeyLensId,
  leagueProfit,
  namedSources,
  quartersToFull,
  reachFull,
  rivalLeagueIn,
  routeColor,
  savingsFull,
} from "./lens";
import "./lens.css";

interface Props {
  lens: KeyLensId;
  /** Whose leagues the health lens shows (GDD v1.50). */
  sportId: string;
  country: CountrySnapshot;
  snapshot: TurnSnapshot;
  names: Names;
}

const QUARTERS_PER_YEAR = 4;

/** What a lens says about one country (GDD v1.48): on hover, and on the country card. */
export function LensFacts(props: Props) {
  return (
    <div className="lens-facts" data-testid="lens-facts" data-lens={props.lens}>
      {props.lens === "health" && props.sportId !== "player" ? (
        <RivalHealthFacts {...props} />
      ) : props.lens === "health" ? (
        <HealthFacts {...props} />
      ) : props.lens === "finances" ? (
        <FinanceFacts {...props} />
      ) : props.lens === "spread" ? (
        <SpreadFacts {...props} />
      ) : (
        <AffinityFacts {...props} />
      )}
    </div>
  );
}

const Swatch = ({ color }: { color: string }) => (
  <i className="lens-swatch" style={{ background: `var(${color})` }} />
);

/** Quarters while they are few, years after. */
function useDuration() {
  const { t } = useTranslation();
  return (quarters: number) =>
    quarters < 2 * QUARTERS_PER_YEAR
      ? t("lens.quarters", { count: quarters })
      : t("lens.years", { count: Math.round(quarters / QUARTERS_PER_YEAR) });
}

function HealthFacts({ country, snapshot, names }: Props) {
  const { t, i18n } = useTranslation();
  const duration = useDuration();
  const { league } = country;
  if (!league) return <p>{t("lens.noLeague")}</p>;
  const { reason, watch, hardcoreRate } = league.trouble;
  const loss = -league.trouble.flow;
  const pushing = country.rivals
    .filter((rival) => rival.countermoves.length > 0)
    .map((rival) => sportName(snapshot, names, rival.sportId));
  const actions = [
    reason && league.actions.bailoutLeague.blocker === null && t("lens.health.actions.bailout"),
    reason && league.actions.stepDownLeague.blocker === null && t("lens.health.actions.stepDown"),
    (reason === "fans" || reason === "resentment") &&
      !country.focused &&
      t("lens.health.actions.focus"),
  ].filter((action): action is string => !!action);
  const color =
    league.health === "healthy"
      ? watch
        ? "--lens-struggling"
        : "--lens-tier-3"
      : league.health === "struggling"
        ? "--lens-struggling"
        : "--lens-collapse";
  return (
    <>
      <p className="lens-status" data-reason={reason ?? "none"}>
        {watch ? (
          <i className="lens-ring" style={{ borderColor: `var(${color})` }} />
        ) : (
          <Swatch color={color} />
        )}
        <strong>
          {watch ? t("lens.health.watching") : t(`league.healthLevels.${league.health}`)}
        </strong>
      </p>
      <small>
        {t("lens.health.league", {
          tier: t(`league.tiers.${league.tier}`),
          cash: t("format.money", { value: league.cash }),
        })}
      </small>
      {reason === "unpaid" && <p>{t("lens.health.unpaid")}</p>}
      {reason === "money" && (
        <p>
          {t("lens.health.money", {
            loss: t("format.money", { value: loss }),
            time: duration(Math.max(0, Math.floor(league.cash / loss))),
          })}
        </p>
      )}
      {reason === "fans" && <p>{t("lens.health.fans", { value: -hardcoreRate })}</p>}
      {reason === "fans" && pushing.length > 0 && (
        <p>
          {t("lens.health.rivals", {
            sports: new Intl.ListFormat(i18n.language).format(pushing),
          })}
        </p>
      )}
      {reason === "resentment" && <p>{t("lens.health.resentment")}</p>}
      {reason === "recovering" && <p>{t("lens.health.recovering")}</p>}
      {reason === null && <ProfitLine league={league} />}
      {actions.length > 0 && (
        <p className="lens-actions">
          {t("lens.health.youCan", {
            actions: new Intl.ListFormat(i18n.language, { type: "disjunction" }).format(actions),
          })}
        </p>
      )}
    </>
  );
}

const HEALTH_COLORS = {
  healthy: "--lens-tier-3",
  struggling: "--lens-struggling",
  "near-collapse": "--lens-collapse",
} as const;

/** A rival's league (GDD v1.50): tier, health and, in trouble or rebuilding, why and what it means. */
function RivalHealthFacts({ country, snapshot, names, sportId }: Props) {
  const { t } = useTranslation();
  const words = useRivalLeagueWords();
  const league = rivalLeagueIn(country, sportId);
  const sport = sportName(snapshot, names, sportId);
  if (!league) return <p>{t("lens.rivalHealth.none", { sport })}</p>;
  const reason = words.reason(league);
  return (
    <>
      <p className="lens-status">
        <Swatch color={HEALTH_COLORS[league.health]} />
        <strong>{t(`league.healthLevels.${league.health}`)}</strong>
      </p>
      <small>
        {t("lens.rivalHealth.league", { sport, tier: t(`league.tiers.${league.tier}`) })}
      </small>
      {reason && <p>{reason}</p>}
      {words.meanings(league).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </>
  );
}

function ProfitLine({ league }: { league: LeagueSnapshot }) {
  const { t } = useTranslation();
  const profit = leagueProfit(league);
  return (
    <p>
      {t(profit < 0 ? "lens.losing" : "lens.making", {
        value: t("format.money", { value: Math.abs(profit) }),
      })}
    </p>
  );
}

function FinanceFacts({ country, snapshot }: Props) {
  const { t } = useTranslation();
  const duration = useDuration();
  const { league } = country;
  if (!league) return <p>{t("lens.noLeague")}</p>;
  const pays = fundIncome(league);
  const total = fundTotal(snapshot);
  const filled = league.reserve > 0 ? Math.max(0, Math.min(1, league.cash / league.reserve)) : 1;
  const quarters = quartersToFull(league);
  return (
    <>
      <p>
        <strong>{t("lens.finances.pays", { value: t("format.money", { value: pays }) })}</strong>{" "}
        <small>{t("lens.finances.ofFund", { value: total > 0 ? pays / total : 0 })}</small>
      </p>
      <ProfitLine league={league} />
      <div className="lens-meter">
        <i style={{ width: `${filled * 100}%`, background: "var(--lens-fund-3)" }} />
      </div>
      <small>
        {t("lens.finances.savings", {
          cash: t("format.money", { value: league.cash }),
          reserve: t("format.money", { value: league.reserve }),
        })}
      </small>
      <p>
        {savingsFull(league)
          ? t("lens.finances.full")
          : quarters !== null
            ? t("lens.finances.fills", { time: duration(quarters) })
            : t("lens.finances.shrinking")}
      </p>
    </>
  );
}

function SpreadFacts({ country, names }: Props) {
  const { t, i18n } = useTranslation();
  const { routes, level } = country.spread;
  const total = routes.local + routes.proximity + routes.language + routes.media;
  const mix = (["local", "proximity", "language", "media"] as const)
    .map((route) => ({ route, share: total > 0 ? routes[route] / total : 0 }))
    .filter(({ share }) => share >= mapSettings.lenses.spread.minSourceShare)
    .sort((a, b) => b.share - a.share);
  const sources = namedSources(country)
    .slice(0, 3)
    .map(({ countryId }) => names.countries[countryId] ?? countryId);
  return (
    <>
      <p>
        <strong>
          {barelyReached(country)
            ? t("lens.spread.barely")
            : reachFull(country)
              ? t("lens.spread.full")
              : t("lens.spread.level", { value: level })}
        </strong>
      </p>
      <div className="lens-meter is-mix">
        {mix.map(({ route, share }) => (
          <i
            key={route}
            style={{ width: `${share * 100}%`, background: `var(${routeColor(route)})` }}
          />
        ))}
      </div>
      <ul>
        {mix.map(({ route, share }) => (
          <li key={route} data-route={route}>
            <Swatch color={routeColor(route)} />
            <span>{t(`lens.spread.classes.${route}`)}</span>
            <b>{t("lens.share", { value: share })}</b>
          </li>
        ))}
      </ul>
      {sources.length > 0 && (
        <small>
          {t("lens.spread.from", {
            countries: new Intl.ListFormat(i18n.language).format(sources),
          })}
        </small>
      )}
      {country.focused && (
        <p className="lens-actions">
          {FOCUS_GLYPH} {t(reachFull(country) ? "lens.spread.focusFull" : "lens.spread.focusHere")}
        </p>
      )}
    </>
  );
}

function AffinityFacts({ country, snapshot }: Props) {
  const { t } = useTranslation();
  const { reasonsShown, minReason, discoveredShare } = mapSettings.lenses.affinity;
  if (!fitDiscovered(country))
    return (
      <>
        <p>
          <strong>{t("lens.affinity.undiscovered")}</strong>
        </p>
        <p>{t("lens.affinity.discover", { value: discoveredShare })}</p>
      </>
    );
  const index = fitBand(country);
  const average = fitAverages(snapshot)[index] ?? 0;
  const reasons = country.fitReasons
    .filter((reason) => Math.abs(reason.delta) >= minReason)
    .slice(0, reasonsShown);
  const largest = Math.abs(reasons[0]?.delta ?? 1);
  return (
    <>
      <p className="lens-status">
        <Swatch color={`--lens-fit-${index}`} />
        <strong>{t(`lens.affinity.fits.${index}`)}</strong>
      </p>
      <p>
        {t(country.share < average ? "lens.affinity.behind" : "lens.affinity.ahead", {
          value: country.share,
          average,
        })}
      </p>
      {reasons.length === 0 && <p>{t("lens.affinity.noReasons")}</p>}
      <ul className="lens-reasons">
        {reasons.map((reason) => (
          <li
            key={`${reason.axis}/${reason.source}`}
            data-axis={reason.axis}
            data-helps={reason.delta > 0}
          >
            <b>{t(reason.delta > 0 ? "lens.affinity.plus" : "lens.affinity.minus")}</b>
            <span>
              {t(`lens.affinity.rules.${reason.axis}.${reason.option}`)}
              <small>{t(`lens.affinity.sources.${reason.source}`)}</small>
            </span>
            <span className="lens-reason-bar">
              <i
                style={{
                  width: `${(Math.abs(reason.delta) / largest) * 100}%`,
                  background: `var(--lens-fit-${reason.delta > 0 ? 4 : 0})`,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
