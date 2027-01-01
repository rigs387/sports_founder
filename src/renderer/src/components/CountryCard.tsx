import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type {
  CarriedLeague,
  CountrySnapshot,
  CultureSnapshot,
  ResentmentSnapshot,
  SportTerms,
  WaitingLeague,
  YouthRow,
} from "../../../sim";
import { FACT_KINDS } from "../culture/kinds";
import { TraditionList } from "../culture/traditions";
import { EliteStatus, RivalEliteStatus } from "../elite/EliteStatus";
import { useTermVars } from "../identity/terms";
import { geometry } from "../map/model";
import { useRivalLeagueWords } from "../rival-leagues/words";
import { useRivalStarWords } from "../rival-stars/words";
import { useRivalTraditionWords } from "../rival-traditions/words";
import { SportChip } from "../sports/SportChip";
import { sportName } from "../standings/StandingsPanel";
import { useGameStore } from "../state/game-store";
import type { HistoryPoint } from "../state/history";

interface Props {
  country: CountrySnapshot;
  names: Names;
  history: HistoryPoint[];
  anchor: string;
  /** The seat's country: its league ignores the market's ceiling (GDD v1.35). */
  seat: string;
  turn: number;
  onClose: () => void;
  onLocate: () => void;
  children?: ReactNode;
  leagueControls?: ReactNode;
  /** What the map's lens says about this country (GDD v1.48). */
  lensFacts?: ReactNode;
  /** The reversals running here and the mark one left (GDD v1.49). */
  reversalLines?: ReactNode;
  /** The market's regular (GDD v1.49), where it has one. */
  fan?: ReactNode;
  /** Traditions (GDD v1.22): the ones held here. */
  culture?: CultureSnapshot;
  /** Hall of Fame players from here (GDD v1.31), by name. */
  inductees?: string[];
  /** The youth program here (GDD v1.40), where there is one or the player operates the league. */
  youth?: YouthRow;
  /** The sport's terms, for the youth line. */
  terms: SportTerms;
  /** Anchor resentment and its reasons (GDD v1.40), on the anchor's card only. */
  resentment?: ResentmentSnapshot;
  /** Where the fund founds a league (GDD v1.53): waiting for one, or carrying a young one. */
  waiting?: WaitingLeague;
  supported?: CarriedLeague;
}
export function CountryCard({
  country,
  names,
  history,
  anchor,
  seat,
  turn,
  onClose,
  onLocate,
  children,
  leagueControls,
  lensFacts,
  reversalLines,
  fan,
  culture,
  inductees = [],
  youth,
  terms,
  resentment,
  waiting,
  supported,
}: Props) {
  const { t, i18n } = useTranslation();
  const { snapshot } = useGameStore();
  const rivalTraditionWords = useRivalTraditionWords();
  const compact = (value: number) => t("format.compact", { value });
  const name = names.countries[country.countryId] ?? country.countryId;
  const continent = geometry.markets[country.countryId]?.continent ?? "";
  const change =
    history.length > 1 ? country.share - (history.at(-2)?.share ?? country.share) : null;
  const firstQuarter = history[0]?.quarter ?? 0;
  const quarterRange = Math.max(1, (history.at(-1)?.quarter ?? firstQuarter) - firstQuarter);
  const max = Math.max(...history.map((point) => point.share), 0.001);
  const points = history.map(
    (point) =>
      `${6 + ((point.quarter - firstQuarter) / quarterRange) * 268},${50 - (point.share / max) * 42}`,
  );
  const held = (culture?.traditions ?? []).filter(
    (tradition) =>
      tradition.lost === null &&
      tradition.followers.includes(country.countryId) &&
      tradition.type !== "nationalName" &&
      !FACT_KINDS.includes(tradition.type),
  );
  const ownName = culture?.traditions.find(
    (tradition) =>
      tradition.type === "nationalName" &&
      tradition.lost === null &&
      tradition.countryId === country.countryId,
  );
  const rivalHeld = (snapshot?.rivalTraditions ?? []).filter(
    (r) => r.countryId === country.countryId && r.lost === null,
  );
  return (
    <aside
      className="country-card"
      data-testid="country-card"
      data-country={country.countryId}
      data-turn={turn}
      data-history-points={history.length}
      aria-labelledby="country-title"
    >
      <div className="card-series">{t("map.countrySeries")}</div>
      <div className="card-content">
        <div className="card-header">
          <div className="country-badge" aria-hidden="true">
            {name.slice(0, 2).toLocaleUpperCase(i18n.language)}
          </div>
          <div>
            <span className="eyebrow">
              {t(country.countryId === anchor ? "map.birthplace" : "map.market")}
            </span>
            <h2 id="country-title">{name}</h2>
            <p>
              {t("map.countryMeta", {
                population: compact(country.population),
                continent: t(`map.continents.${continent}`),
              })}
            </p>
            <p
              className="wealth-level"
              data-testid="country-wealth"
              data-level={country.wealthLevel}
            >
              {t("map.wealthLevel", { level: t(`map.wealthLevels.${country.wealthLevel}`) })}
            </p>
            <p className="wealth-level" data-testid="country-max-tier" data-tier={country.maxTier}>
              {country.countryId === seat
                ? t("map.maxTierSeat")
                : t("map.maxTier", { tier: t(`league.tiers.${country.maxTier}`) })}
            </p>
            {country.atFlagship.length > 0 && (
              <p className="wealth-level" data-testid="country-at-flagship">
                {t("map.atFlagship", {
                  count: country.atFlagship.length,
                  names: country.atFlagship,
                })}
              </p>
            )}
            {youth && <YouthLine youth={youth} terms={terms} />}
            {resentment && <ResentmentLines resentment={resentment} />}
            {country.standouts.length > 0 && (
              <p className="wealth-level" data-testid="country-standouts">
                {t("map.standouts", {
                  count: country.standouts.length,
                  names: country.standouts.map((player) => player.name),
                })}
              </p>
            )}
          </div>
          <button
            type="button"
            className="card-close"
            aria-label={t("map.closeCard")}
            onClick={onClose}
          >
            &times;
          </button>
        </div>
        <p className="wealth-level" data-testid="country-rank">
          {t("map.countryRank", { rank: country.localRank })}
        </p>
        {reversalLines}
        <div className="card-score">
          <div>
            <span className="eyebrow">{t("map.strength")}</span>
            <div className="hero-number" data-testid="country-share">
              {t(country.share > 0 && country.share < 0.001 ? "map.tinyShare" : "format.strength", {
                value: country.share,
              })}
            </div>
          </div>
          <span className={`trend-pill ${change !== null && change < 0 ? "falling" : ""}`}>
            {change === null ? t("map.firstTurn") : t("map.change", { value: change * 100 })}
          </span>
        </div>
        {fan}
        {lensFacts}
        {children}
        <svg
          className="sparkline"
          viewBox="0 0 280 58"
          role="img"
          aria-label={t("map.historyDescription", { country: name })}
        >
          <title>{t("map.historyDescription", { country: name })}</title>
          {points.length > 1 ? (
            <>
              <path className="chart-area" d={`M6,55 L${points.join(" L")} L274,55 Z`} />
              <path className="chart-line" d={`M${points.join(" L")}`} />
            </>
          ) : (
            <circle cx="6" cy={50 - ((history[0]?.share ?? 0) / max) * 42} r="3" />
          )}
        </svg>
        <div className="chart-caption">
          <span>
            {t(history.length < 2 ? "map.historyEmpty" : "map.historySince", {
              turn: history[0]?.turn ?? turn,
            })}
          </span>
          <span>{t("turn.label", { turn })}</span>
        </div>
        <div className="fan-stats">
          <div>
            <span aria-hidden="true">&#9673;</span>
            <div>
              <small>{t("fans.casual")}</small>
              <strong>{compact(country.casual)}</strong>
            </div>
          </div>
          <div>
            <span aria-hidden="true">&#9733;</span>
            <div>
              <small>{t("fans.hardcore")}</small>
              <strong>{compact(country.hardcore)}</strong>
            </div>
          </div>
        </div>
        <div className="league-strip">
          <span className="league-icon" aria-hidden="true">
            &#9814;
          </span>
          <div>
            <strong>
              {country.league
                ? t("map.leagueName", { tier: t(`league.tiers.${country.league.tier}`) })
                : t("league.none")}{" "}
              <EliteStatus elite={country.elite} flagship={country.countryId === seat} />
            </strong>
            <small>
              {country.league
                ? t("map.reserve", { value: country.league.cash })
                : waiting
                  ? t("map.leagueWaits", { price: waiting.price })
                  : t("map.noLeagueYet")}
            </small>
            {supported && (
              <small data-testid="country-support" data-unpaid={supported.unpaid > 0}>
                {supported.unpaid > 0
                  ? t("map.supportUnpaid")
                  : t("map.supported", { price: supported.price })}
              </small>
            )}
          </div>
          {country.league && (
            <span className={`health-pill ${country.league.health}`}>
              {t(`league.healthLevels.${country.league.health}`)}
            </span>
          )}
        </div>
        {leagueControls}
        <CountryRivals key={`rivals/${country.countryId}`} country={country} />
        {(held.length > 0 || rivalHeld.length > 0 || inductees.length > 0 || ownName) && (
          <section className="culture-section" data-testid="country-traditions">
            <h3>{t("culture.heading")}</h3>
            {ownName && (
              <p className="culture-note" data-testid="country-own-name">
                {t("culture.ownName", { name: ownName.name ?? "" })}
              </p>
            )}
            {inductees.length > 0 && (
              <p className="culture-note" data-testid="country-hall">
                <strong>
                  {t("almanac.countryLine", {
                    names: new Intl.ListFormat(i18n.language).format(inductees),
                  })}
                </strong>{" "}
                {t("almanac.countryNote")}
              </p>
            )}
            {held.length > 0 && <TraditionList traditions={held} countryId={country.countryId} />}
            {rivalHeld.length > 0 && (
              <>
                <small>{t("culture.rivalHeading")}</small>
                <ul className="culture-note">
                  {rivalHeld.map((rival) => (
                    <li key={rival.id} data-testid="rival-tradition" data-moment={rival.moment}>
                      {t("culture.rivalLine", {
                        name: rivalTraditionWords.name(rival),
                        type: t(`culture.types.${rival.type}`),
                        sport: names.sports[rival.sportId] ?? rival.sportId,
                      })}
                      {rival.moment !== "start" && <small>{rivalTraditionWords.fact(rival)}</small>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
        <button
          type="button"
          className="card-action"
          onClick={onLocate}
          data-testid="locate-market"
        >
          {t("map.findMarket")}
          <span aria-hidden="true">&#8599;</span>
        </button>
        <div className="card-footnote">
          <span>{t("map.countryIntelligence")}</span>
          <span>{t("map.liveTurn")}</span>
        </div>
      </div>
    </aside>
  );
}

/** Rivals shown before the "+N more" control (GDD v1.45 topic 9). */
const RIVALS_SHOWN = 3;

/**
 * Every rival with fans in this country, by local Fandom Score (GDD v1.45 topic 9): its glyph,
 * casual and hardcore share, escalation and countermoves in effect, the dominant rival (the one
 * similarity reads) labeled. The top three show; the rest wait behind "+N more".
 */
function CountryRivals({ country }: { country: CountrySnapshot }) {
  const { t, i18n } = useTranslation();
  const { snapshot, names } = useGameStore();
  const words = useRivalLeagueWords();
  const starWords = useRivalStarWords();
  const [expanded, setExpanded] = useState(false);
  if (!snapshot) return null;
  const rivals = country.sports.filter(
    (sport) => sport.sportId !== "player" && sport.casual + sport.hardcore > 0,
  );
  const shown = expanded ? rivals : rivals.slice(0, RIVALS_SHOWN);
  const more = rivals.length - RIVALS_SHOWN;
  const list = new Intl.ListFormat(i18n.language, { style: "short" });
  const share = (fans: number) => fans / Math.max(1, country.population);
  return (
    <section className="country-rivals" data-testid="country-rivals" data-count={rivals.length}>
      <h3>{t("map.rivalsHeading")}</h3>
      {rivals.length === 0 && <p className="culture-note">{t("map.rivalsNone")}</p>}
      <ol>
        {shown.map((sport) => {
          const defense = country.rivals.find((rival) => rival.sportId === sport.sportId);
          const level = defense?.level ?? "none";
          const moves = defense?.countermoves ?? [];
          const contesting = defense?.contesting ?? [];
          const dominant = sport.sportId === country.dominantRivalId;
          const league = country.rivalLeagues.find((l) => l.sportId === sport.sportId);
          const reason = league && words.reason(league);
          return (
            <li
              key={sport.sportId}
              data-sport={sport.sportId}
              data-level={level}
              data-dominant={dominant}
              data-direction={sport.direction ?? "none"}
            >
              <SportChip sportId={sport.sportId} size={18} />
              <div>
                <p className="country-rival-name">
                  <strong>{sportName(snapshot, names, sport.sportId)}</strong>
                  {dominant && (
                    <span
                      className="dominant-badge"
                      data-testid="dominant-rival"
                      title={t("map.dominantHint")}
                    >
                      {t("map.dominant")}
                    </span>
                  )}
                  <span className={`escalation-pill ${level}`}>{t(`rivals.levels.${level}`)}</span>
                </p>
                <small>
                  {t("map.rivalShares", {
                    casual: share(sport.casual),
                    hardcore: share(sport.hardcore),
                  })}
                  {sport.direction && (
                    <span
                      className={`rival-direction ${sport.direction}`}
                      data-testid="rival-direction"
                      title={t("map.directionHint", { years: snapshot.directionYears })}
                    >
                      {t(`map.direction.${sport.direction}`)}
                    </span>
                  )}
                </small>
                {league && (
                  <p
                    className="country-rival-league"
                    data-testid="rival-league"
                    data-health={league.health}
                    data-rebuilding={league.rebuilding !== null}
                  >
                    <span>{t("map.leagueName", { tier: t(`league.tiers.${league.tier}`) })}</span>
                    <RivalEliteStatus league={league} />
                    <span className={`health-pill ${league.health}`}>
                      {t(`league.healthLevels.${league.health}`)}
                    </span>
                  </p>
                )}
                {league && reason && (
                  <small className="country-rival-trouble" data-testid="rival-league-reason">
                    {[reason, ...words.meanings(league)].map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </small>
                )}
                {snapshot.rivalStars
                  .filter(
                    (star) =>
                      star.sportId === sport.sportId && star.countryId === country.countryId,
                  )
                  .map((star) => (
                    <small key={star.id} className="country-rival-star" data-testid="rival-star">
                      <span>{t("rivalStars.line", { name: star.name, year: star.bornYear })}</span>
                      {starWords.honors(star) && <em>{starWords.honors(star)}</em>}
                    </small>
                  ))}
                {defense?.grudgeUntil && (
                  <small className="country-rival-contesting" data-testid="rival-grudge">
                    {t("swings.defends", { year: defense.grudgeUntil })}
                  </small>
                )}
                {contesting.length > 0 && (
                  <small className="country-rival-contesting" data-testid="rival-contesting">
                    {t("map.rivalContesting", {
                      sports: list.format(contesting.map((id) => sportName(snapshot, names, id))),
                    })}
                  </small>
                )}
                {moves.length > 0 && (
                  <small className="country-rival-moves">
                    {t("map.rivalMoves", {
                      moves: list.format(moves.map((move) => t(`rivals.moves.${move}`))),
                    })}
                  </small>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {more > 0 && (
        <button
          type="button"
          className="more-rivals"
          data-testid="more-rivals"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? t("map.fewerRivals") : t("map.moreRivals", { count: more })}
        </button>
      )}
    </section>
  );
}

/**
 * Anchor resentment on the birthplace's card (GDD v1.40): the value, which way it is going and
 * why, so the player sees it coming.
 */
function ResentmentLines({ resentment }: { resentment: ResentmentSnapshot }) {
  const { t } = useTranslation();
  const r = resentment;
  const reasons: string[] = [];
  if (!r.abroad) reasons.push(t("resentment.noAbroad"));
  if (r.neglectQuarters > 0) reasons.push(t("resentment.neglect", { count: r.neglectQuarters }));
  if (r.graceLeft > 0) reasons.push(t("resentment.grace", { count: r.graceLeft }));
  if (r.abroad && !r.seatHome) reasons.push(t("resentment.seatAway"));
  if (r.focused) reasons.push(t(r.seatHome ? "resentment.focusedHome" : "resentment.focused"));
  if (r.casualAmendments > 0)
    reasons.push(t("resentment.casualRules", { count: r.casualAmendments }));
  if (r.value > 0) reasons.push(t("resentment.demotes"));
  if (r.folds) reasons.push(t("resentment.folds"));
  else if (r.drag > 0) reasons.push(t(`resentment.drag${r.drag}`));
  const trend =
    r.perQuarter > 0 ? "rising" : r.perQuarter < 0 && r.value > 0 ? "falling" : "steady";
  return (
    <div
      className="wealth-level"
      data-testid="country-resentment"
      data-value={r.value.toFixed(3)}
      data-trend={trend}
    >
      <p>
        {r.value > 0
          ? t(`resentment.value_${trend}`, { value: r.value })
          : t(`resentment.none_${trend}`)}
      </p>
      {reasons.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
    </div>
  );
}

/** One line on the country card for its youth program (GDD v1.40). */
function YouthLine({ youth, terms }: { youth: YouthRow; terms: SportTerms }) {
  const { t } = useTranslation();
  const nouns = useTermVars(terms)();
  return (
    <p className="wealth-level" data-testid="country-youth" data-level={youth.level}>
      {youth.building
        ? t("youth.countryLineBuilding", {
            ...nouns,
            level: youth.level,
            next: youth.building.level,
            season: youth.building.opensSeason,
          })
        : youth.level > 0
          ? t("youth.countryLine", { level: youth.level, upkeep: youth.upkeep })
          : t("youth.countryNone")}
    </p>
  );
}
