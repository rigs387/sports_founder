import { useTranslation } from "react-i18next";
import type { Action, BroadcasterKind, SponsorKind, TurnSnapshot } from "../../../sim";

type Offer = TurnSnapshot["worldChampionship"]["offers"][number];

/**
 * The broadcaster and the main sponsor of the next World Championship (GDD v1.58 item 10), chosen
 * with its host: each offer with its money and what it asks, and one try at more.
 */
export function ChampionshipDealsPicker({
  snapshot,
  country,
  busy,
  at,
  broadcaster,
  sponsor,
  onBroadcaster,
  onSponsor,
  onAction,
}: {
  snapshot: TurnSnapshot;
  country: (id: string) => string;
  busy: boolean;
  /** Which of the sizes the money is for. */
  at: number;
  broadcaster: BroadcasterKind | null;
  sponsor: SponsorKind | null;
  onBroadcaster: (kind: BroadcasterKind | null) => void;
  onSponsor: (kind: SponsorKind | null) => void;
  onAction: (action: Action) => void;
}) {
  const { t } = useTranslation();
  const { offers, region, sponsorCountryId, dealTerms, deliver } = snapshot.worldChampionship;
  const vars = {
    region: region ? t(`championship.deals.regions.${region}`) : "",
    country: country(sponsorCountryId ?? ""),
  };
  const section = (slot: Offer["slot"], chosen: string | null, choose: (kind: string) => void) => {
    const shown = offers.filter((offer) => offer.slot === slot);
    const picked = shown.find((offer) => offer.kind === chosen);
    return (
      <div className="championship-deals" data-testid={`championship-${slot}s`}>
        <h3>{t(`championship.deals.${slot}`)}</h3>
        {shown.map((offer) => {
          const left = offer.asked === "left";
          const count = offer.kind === "screen" || offer.kind === "drama" ? deliver[offer.kind] : 0;
          return (
            <button
              type="button"
              key={offer.kind}
              className="championship-deal"
              aria-pressed={offer.kind === chosen}
              disabled={busy || left}
              data-testid={`championship-deal-${offer.kind}`}
              onClick={() => choose(offer.kind)}
            >
              <strong>
                <span>{t(`championship.deals.names.${offer.kind}`, vars)}</span>
                <span>
                  {left
                    ? t("championship.deals.left")
                    : t("format.money", { value: offer.cash[at] ?? 0 })}
                </span>
              </strong>
              <small className={slot === "broadcaster" ? "is-gain" : undefined}>
                {t(`championship.deals.gives.${offer.kind}`, {
                  ...vars,
                  count,
                  reach: dealTerms.reach.region,
                })}
              </small>
              {(offer.kind === "pay" || offer.kind === "regional" || offer.kind === "network") && (
                <small className="is-loss">
                  {t(`championship.deals.costs.${offer.kind}`, {
                    times: dealTerms.networkLoss,
                    share: offer.kind === "pay" ? dealTerms.reach.pay : dealTerms.reach.elsewhere,
                  })}
                </small>
              )}
            </button>
          );
        })}
        {picked?.canAsk && (
          <button
            type="button"
            className="championship-ask"
            disabled={busy}
            data-testid={`championship-ask-${slot}`}
            onClick={() => onAction({ type: "askChampionshipDeal", kind: picked.kind })}
          >
            {t("championship.deals.ask", {
              name: t(`championship.deals.names.${picked.kind}`, vars),
              value: picked.raised[at] ?? 0,
              chance: dealTerms.chance,
            })}
          </button>
        )}
        {picked?.asked === "raised" && <p>{t("championship.deals.raised")}</p>}
      </div>
    );
  };
  return (
    <>
      {section("broadcaster", broadcaster, (kind) => onBroadcaster(kind as BroadcasterKind))}
      {section("sponsor", sponsor, (kind) =>
        onSponsor(kind === sponsor ? null : (kind as SponsorKind)),
      )}
      {broadcaster === "network" && (sponsor === "screen" || sponsor === "drama") && (
        <p className="tournament-bad" data-testid="championship-clash">
          {t("championship.deals.clash")}
        </p>
      )}
    </>
  );
}
