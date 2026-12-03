import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LEAGUE_TIERS } from "../../../content";
import type {
  Action,
  CountrySnapshot,
  LeagueActionBlocker,
  LeagueActionKind,
  TurnSnapshot,
} from "../../../sim";
import { useDealPartnerName } from "../deals/partners";
import { useGameStore } from "../state/game-store";
import { ActionFeedback } from "./ActionFeedback";
import "./league-controls.css";

interface Props {
  country: CountrySnapshot;
  countryName: string;
  snapshot: TurnSnapshot;
  busy: boolean;
  onAction: (action: Action) => void;
}

const kinds: LeagueActionKind[] = ["promoteLeague", "stepDownLeague", "bailoutLeague"];

/** One set of real quotes and controls, shared by the map card and league overview. */
export function LeagueControls({ country, countryName, snapshot, busy, onAction }: Props) {
  const { t, i18n } = useTranslation();
  const [pending, setPending] = useState<LeagueActionKind | null>(null);
  const { names } = useGameStore();
  const partner = useDealPartnerName(names, snapshot.identity.sportName);
  // Flagship deals whose tier floor a step-down here would break (GDD v1.28).
  const floors =
    country.countryId === snapshot.flagship.countryId && country.league
      ? snapshot.flagship.deals.signed.filter(
          (deal) =>
            deal.demand?.kind === "tierFloor" &&
            country.league !== null &&
            LEAGUE_TIERS.indexOf(deal.demand.tier) >= LEAGUE_TIERS.indexOf(country.league.tier),
        )
      : [];
  const dialog = useRef<HTMLDialogElement>(null);
  const league = country.league;
  const director = snapshot.directors.serving.find((d) => d.countryId === country.countryId);
  const hasLeague = !!league;
  useEffect(() => {
    const element = dialog.current;
    if (pending && hasLeague) {
      element?.showModal();
      element?.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
    }
    return () => element?.close();
  }, [pending, hasLeague]);
  if (!league) return <p>{t("league.none")}</p>;
  const tier = (value: string) => t(`league.tiers.${value}`);
  const reason = (blocker: LeagueActionBlocker | null) => {
    if (!blocker) return t("league.manage.ready");
    switch (blocker.kind) {
      case "topTier":
        return t("league.manage.blockers.topTier", { tier: tier(blocker.tier) });
      case "marketTooSmall":
        return t("league.manage.blockers.marketTooSmall", {
          tier: tier(blocker.to),
          maxTier: tier(blocker.maxTier),
        });
      case "hardcore":
        return t("league.manage.blockers.hardcore", {
          needed: blocker.needed,
          current: blocker.current,
        });
      case "venue":
        return t("league.manage.blockers.venue", {
          tier: tier(blocker.to),
          needed: blocker.needed,
          current: blocker.current,
        });
      case "unhealthy":
        return t("league.manage.blockers.unhealthy", {
          health: t(`league.healthLevels.${blocker.health}`),
        });
      case "notNearCollapse":
        return t("league.manage.blockers.notNearCollapse", {
          health: t(`league.healthLevels.${blocker.health}`),
        });
      case "cooldown":
        return t("league.manage.blockers.cooldown", { count: blocker.remainingQuarters });
      case "prestige":
        return t("league.manage.blockers.prestige", {
          cost: blocker.cost,
          current: blocker.current,
        });
      default:
        return t(`league.manage.blockers.${blocker.kind}`);
    }
  };
  const summary = (kind: LeagueActionKind) => {
    if (kind === "promoteLeague") {
      const terms = league.actions.promoteLeague.terms;
      return terms
        ? t("league.manage.promotionPrice", { tier: tier(terms.to), cash: terms.investment })
        : t("league.manage.blockers.topTier", { tier: tier(league.tier) });
    }
    if (kind === "stepDownLeague") {
      const terms = league.actions.stepDownLeague.terms;
      return terms
        ? t("league.manage.restructurePrice", {
            tier: tier(terms.to),
            count: terms.hardcoreDemoted,
          })
        : t("league.manage.blockers.bottomTier");
    }
    const terms = league.actions.bailoutLeague.terms;
    return t("league.manage.bailoutPrice", { pp: terms.ppCost, cash: terms.cash });
  };
  const terms = (kind: LeagueActionKind) => {
    if (kind === "promoteLeague") {
      const offer = league.actions.promoteLeague.terms;
      return (
        offer && (
          <ul className="league-terms">
            <li>
              {t(
                snapshot.offseasonOpen
                  ? "league.manage.windowOpen"
                  : "league.manage.blockers.window",
              )}
            </li>
            <li>
              {t("league.manage.fansRequired", {
                needed: offer.hardcoreNeeded,
                current: country.hardcore,
              })}
            </li>
            <li>{t("league.manage.healthRequired")}</li>
            <li>
              {t("league.manage.promotionInvestment", {
                investment: offer.investment,
                after: league.cash + offer.investment,
              })}
            </li>
            <li>
              {t("league.manage.newRunningCosts", {
                current: league.runningCostPerQuarter,
                next: offer.runningCostPerQuarter,
              })}
            </li>
            <li>{t("league.manage.newIncome", { income: offer.revenuePerQuarter })}</li>
            {offer.revenuePerQuarter < offer.runningCostPerQuarter && (
              <li className="deal-warning" data-testid="league-promotion-shortfall">
                {t("league.manage.shortfall", {
                  gap: offer.runningCostPerQuarter - offer.revenuePerQuarter,
                })}
              </li>
            )}
          </ul>
        )
      );
    }
    if (kind === "stepDownLeague") {
      const offer = league.actions.stepDownLeague.terms;
      return (
        offer && (
          <ul className="league-terms">
            <li>
              {t("league.manage.restructureLoss", {
                count: offer.hardcoreDemoted,
                share: offer.hardcoreDemotionShare,
              })}
            </li>
            <li>
              {t("league.manage.newRunningCosts", {
                current: league.runningCostPerQuarter,
                next: offer.runningCostPerQuarter,
              })}
            </li>
            <li>{t("league.manage.restructureCash")}</li>
            <li>{t("league.manage.restructureHealth")}</li>
            {offer.seatLoss && (
              <li className="deal-warning" data-testid="league-seat-loss">
                {t("league.manage.restructureSeat", {
                  home: names?.countries[offer.seatLoss.home] ?? offer.seatLoss.home,
                  count: offer.seatLoss.purists,
                })}
              </li>
            )}
            {floors.length > 0 && (
              <li className="deal-warning" data-testid="league-deal-warning">
                {t("deals.warnStepDown", {
                  count: floors.length,
                  partners: new Intl.ListFormat(i18n.language).format(
                    floors.map((deal) => partner(deal.partnerId)),
                  ),
                })}
              </li>
            )}
          </ul>
        )
      );
    }
    const offer = league.actions.bailoutLeague.terms;
    return (
      <ul className="league-terms">
        <li>
          {t("league.manage.bailoutBalance", {
            cash: league.cash + offer.cash,
            pp: snapshot.pp - offer.ppCost,
          })}
        </li>
        <li>{t("league.manage.cooldown", { count: offer.cooldownQuarters })}</li>
        <li>{t("league.manage.bailoutHealth")}</li>
      </ul>
    );
  };
  const available = (kind: LeagueActionKind) =>
    !busy && !snapshot.outcome && !league.actions[kind].blocker;
  return (
    <section
      className="league-management"
      data-testid="league-management"
      data-country={country.countryId}
      data-tier={league.tier}
      data-cash={league.cash}
      data-hardcore={country.hardcore}
      data-health={league.health}
      aria-label={t("league.manage.named", { country: countryName })}
    >
      <dl className="league-finances">
        <div>
          <dt>{t("league.manage.cash")}</dt>
          <dd>{t("league.manage.money", { value: league.cash })}</dd>
        </div>
        <div>
          <dt>{t("league.manage.income")}</dt>
          <dd>{t("league.manage.money", { value: league.revenuePerQuarter })}</dd>
        </div>
        <div>
          <dt>{t("league.manage.costs")}</dt>
          <dd>{t("league.manage.money", { value: league.runningCostPerQuarter })}</dd>
        </div>
        <div>
          <dt>{t("league.manage.net")}</dt>
          <dd
            className={
              league.revenuePerQuarter < league.runningCostPerQuarter ? "negative" : "positive"
            }
          >
            {t("league.manage.signedMoney", {
              value: league.revenuePerQuarter - league.runningCostPerQuarter,
            })}
          </dd>
        </div>
        {league.paidOutPerQuarter > 0 && (
          <div data-testid="league-paid-out">
            <dt>{t("league.manage.paidOut")}</dt>
            <dd>{t("league.manage.money", { value: league.paidOutPerQuarter })}</dd>
          </div>
        )}
      </dl>
      <p className="league-finance-note">
        {t("league.manage.reserveNote", { reserve: league.reserve })}
      </p>
      <p className="league-finance-note" data-testid="league-dues">
        {t("league.manage.dues", { dues: league.costs.dues, share: snapshot.federation.duesShare })}
      </p>
      {league.costs.payroll + league.costs.wages + league.costs.upkeep > 0 && (
        <p className="league-finance-note" data-testid="league-cost-lines">
          {t("league.manage.costLines", { ...league.costs })}
        </p>
      )}
      {director ? (
        <p className="league-finance-note" data-testid="league-director">
          {t("league.manage.director", {
            name: director.name,
            trait: t(`directors.traits.${director.trait}.name`),
            salary: director.salaryPerQuarter,
            effect: t(`directors.traits.${director.trait}.effect`),
          })}
        </p>
      ) : (
        country.focused &&
        country.countryId !== snapshot.flagship.countryId && (
          <p className="league-finance-note">{t("league.manage.directorArrives")}</p>
        )
      )}
      <p className="league-finance-note">{t("league.manage.forecastNote")}</p>
      {country.countryId === snapshot.anchorCountryId && !snapshot.win.won && (
        <p className="league-anchor-note">{t("league.manage.anchorWarning")}</p>
      )}
      {kinds.map((kind) => (
        <details
          className="league-action"
          key={kind}
          data-league-action={kind}
          data-pp-cost={
            kind === "bailoutLeague" ? league.actions.bailoutLeague.terms.ppCost : undefined
          }
          data-cash-grant={
            kind === "bailoutLeague"
              ? league.actions.bailoutLeague.terms.cash
              : kind === "promoteLeague"
                ? league.actions.promoteLeague.terms?.investment
                : undefined
          }
          data-hardcore-demoted={
            kind === "stepDownLeague"
              ? league.actions.stepDownLeague.terms?.hardcoreDemoted
              : undefined
          }
        >
          <summary>
            <strong>{t(`league.manage.actions.${kind}`)}</strong>
            <span>
              {t(
                league.actions[kind].blocker ? "league.manage.unavailable" : "league.manage.ready",
              )}
            </span>
          </summary>
          <p className="league-quote">{summary(kind)}</p>
          {terms(kind)}
          <p className="league-blocker" data-testid="league-blocker">
            {reason(league.actions[kind].blocker)}
          </p>
          <button
            type="button"
            className="action-button"
            data-testid={`review-${kind}`}
            disabled={!available(kind)}
            onClick={() => setPending(kind)}
          >
            {t("league.manage.review", { action: t(`league.manage.actions.${kind}`) })}
          </button>
        </details>
      ))}
      <ActionFeedback />
      {pending && (
        <dialog
          className="league-confirm"
          ref={dialog}
          aria-labelledby={`league-confirm-title-${country.countryId}`}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setPending(null);
          }}
        >
          <span className="eyebrow">{countryName}</span>
          <h2 id={`league-confirm-title-${country.countryId}`}>
            {t(`league.manage.actions.${pending}`)}
          </h2>
          <p className="league-quote">{summary(pending)}</p>
          {terms(pending)}
          <p className="league-blocker">{reason(league.actions[pending].blocker)}</p>
          <div className="league-confirm-buttons">
            <button type="button" data-cancel onClick={() => setPending(null)}>
              {t("league.manage.cancel")}
            </button>
            <button
              type="button"
              className="action-button"
              data-testid="confirm-league-action"
              disabled={!available(pending)}
              onClick={() => {
                if (!available(pending)) return;
                onAction({ type: pending, countryId: country.countryId });
                setPending(null);
              }}
            >
              {t("league.manage.confirm", { action: t(`league.manage.actions.${pending}`) })}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
