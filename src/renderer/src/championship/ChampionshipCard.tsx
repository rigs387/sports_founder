import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  Action,
  BroadcasterKind,
  ChampionshipFormat,
  SponsorKind,
  TurnSnapshot,
} from "../../../sim";
import { FamilySays } from "../people/Family";
import { ChampionshipDealsPicker } from "./ChampionshipDealsPicker";
import "./championship.css";
import "./tournament.css";
import "../budget/budget.css";

// The World Championship on the offseason screen (GDD v1.37): founded and named here for PP,
// then, in the offseason before each tournament, its host is picked from the bids.
export function ChampionshipCard({
  snapshot,
  country,
  busy,
  onAction,
}: {
  snapshot: TurnSnapshot;
  country: (id: string) => string;
  busy: boolean;
  onAction: (action: Action) => void;
}) {
  const { t } = useTranslation();
  const championship = snapshot.worldChampionship;
  const suggested = t("championship.defaultName", { sport: snapshot.identity.sportName });
  const [name, setName] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [asked, setAsked] = useState<number | null>(null);
  const [callingOff, setCallingOff] = useState(false);
  const [start, setStart] = useState<ChampionshipFormat>("knockout");
  // What is on offer: the player's size and start, while they can still be played, else the usual.
  const wanted =
    championship.sizes.find((entry) => entry.size === asked)?.size ?? championship.usualSize;
  const offers = championship.sizes.filter((entry) => entry.size === wanted);
  const size = offers.find((entry) => entry.format === start) ?? offers[0];
  // Deals belong to one tournament, and an offer asked for more may have left.
  const [deals, setDeals] = useState<{
    year: number | null;
    broadcaster: BroadcasterKind | null;
    sponsor: SponsorKind | null;
  }>({ year: null, broadcaster: null, sponsor: null });
  const offerOf = (kind: string | null) =>
    deals.year === championship.nextYear
      ? championship.offers.find((offer) => offer.kind === kind && offer.asked !== "left")
      : undefined;
  const shownBy = offerOf(deals.broadcaster);
  const backedBy = offerOf(deals.sponsor);
  const broadcaster = shownBy ? deals.broadcaster : null;
  const sponsor = backedBy ? deals.sponsor : null;
  const at = championship.sizes.findIndex((entry) => entry === size);
  const broadcastCash = shownBy?.cash[at] ?? 0;
  const sponsorCash = backedBy?.cash[at] ?? 0;
  const firstBill = championship.sizes.find(
    (entry) => entry.size === championship.usualSize && entry.format === "knockout",
  );
  const tidy = (name.trim() === "" ? suggested : name).trim().replace(/\s+/g, " ");
  const valid =
    tidy.length >= championship.nameLimits.min && tidy.length <= championship.nameLimits.max;
  const { founded, usual } = championship;
  const usualTerms = championship.bids
    .find((bid) => bid.countryId === usual?.countryId)
    ?.terms.find((entry) => entry.size === usual?.size && entry.format === "knockout");

  return (
    <section
      className="flagship-card"
      aria-labelledby="championship-heading"
      data-testid="championship"
      data-founded={founded !== null}
    >
      <h2 id="championship-heading">{founded?.name ?? t("championship.heading")}</h2>
      {founded === null && (
        <>
          <p>
            {t("championship.pitch", {
              count: championship.everySeasons,
              teams: championship.teamsNeeded,
            })}
          </p>
          <p data-testid="championship-teams">
            {t("championship.teams", {
              count: championship.teams,
              needed: championship.teamsNeeded,
            })}
          </p>
          {firstBill && <p>{t("championship.firstBill", { price: firstBill.price })}</p>}
          {championship.blocker !== null && (
            <p className="flagship-empty" data-testid="championship-blocker">
              {t(`championship.blockers.${championship.blocker}`, { price: championship.price })}
            </p>
          )}
          {championship.blocker === null && !reviewing && (
            <form
              className="flagship-picker"
              onSubmit={(event) => {
                event.preventDefault();
                if (valid) setReviewing(true);
              }}
            >
              <label>
                <span>{t("championship.nameLabel")}</span>
                <input
                  value={name}
                  maxLength={championship.nameLimits.max}
                  placeholder={suggested}
                  disabled={busy}
                  data-testid="championship-input"
                  onChange={(event) => setName(event.currentTarget.value)}
                />
              </label>
              <button
                type="submit"
                className="action-button"
                disabled={busy || !valid}
                data-testid="championship-found"
              >
                {t("championship.found", { price: championship.price })}
              </button>
            </form>
          )}
          {championship.blocker === null && reviewing && (
            <div className="flagship-review" data-testid="championship-review">
              <p>
                {t("championship.review", {
                  name: tidy,
                  price: championship.price,
                  count: championship.everySeasons,
                })}
              </p>
              <div>
                <button
                  type="button"
                  className="action-button"
                  disabled={busy || !valid}
                  data-testid="championship-confirm"
                  onClick={() => {
                    onAction({ type: "foundChampionship", name: tidy });
                    setReviewing(false);
                    setName("");
                  }}
                >
                  {t("championship.confirm")}
                </button>
                <button type="button" className="flagship-back" onClick={() => setReviewing(false)}>
                  {t("championship.cancel")}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {founded !== null && (
        <>
          <p data-testid="championship-next">
            {championship.nextYear === null
              ? t("championship.founded", { year: founded.year })
              : t("championship.next", { year: championship.nextYear, founded: founded.year })}
          </p>
          {championship.hostId !== null && (
            <p data-testid="championship-host">
              {t(`championship.host_${championship.format ?? "knockout"}`, {
                country: country(championship.hostId),
                teams: championship.size ?? 0,
              })}
            </p>
          )}
          {championship.deals && (
            <p data-testid="championship-signed">
              {t(`championship.deals.signed_${championship.deals.sponsor?.kind ?? "none"}`, {
                broadcaster: t(`championship.deals.names.${championship.deals.broadcaster.kind}`, {
                  region: championship.deals.broadcaster.region
                    ? t(`championship.deals.regions.${championship.deals.broadcaster.region}`)
                    : "",
                }),
                value: championship.deals.sponsor?.cash ?? 0,
                country: country(championship.deals.sponsor?.countryId ?? ""),
                count:
                  championship.deals.sponsor?.kind === "drama"
                    ? championship.deliver.drama
                    : championship.deliver.screen,
              })}
            </p>
          )}
          {championship.bids.length > 0 && (
            <>
              <p>{t("championship.bidsIntro", { count: championship.bids.length })}</p>
              {usual && usualTerms && (
                <div className="championship-usual">
                  <p>
                    {t("championship.usual", {
                      country: country(usual.countryId),
                      teams: usual.size,
                      fund: usualTerms.fund,
                    })}
                  </p>
                  <button
                    type="button"
                    className="action-button"
                    disabled={busy}
                    data-testid="championship-usual"
                    onClick={() =>
                      onAction({
                        type: "pickHost",
                        countryId: usual.countryId,
                        size: usual.size,
                        format: "knockout",
                        broadcaster: "public",
                        sponsor: null,
                      })
                    }
                  >
                    {t("championship.usualPick", { country: country(usual.countryId) })}
                  </button>
                </div>
              )}
              <fieldset className="championship-size" aria-label={t("championship.sizeLabel")}>
                {championship.sizes
                  .filter((entry) => entry.format === "knockout")
                  .map((entry) => (
                    <label key={entry.size}>
                      <input
                        type="radio"
                        name="championship-size"
                        checked={entry.size === size?.size}
                        disabled={busy}
                        data-testid={`championship-size-${entry.size}`}
                        onChange={() => setAsked(entry.size)}
                      />{" "}
                      {t("championship.size", { teams: entry.size })}
                    </label>
                  ))}
              </fieldset>
              <fieldset className="championship-size" aria-label={t("championship.startLabel")}>
                {(["knockout", "groups"] as const).map((format) => {
                  const offer = offers.find((entry) => entry.format === format);
                  return (
                    <label key={format}>
                      <input
                        type="radio"
                        name="championship-start"
                        checked={size?.format === format}
                        disabled={busy || !offer}
                        data-testid={`championship-start-${format}`}
                        onChange={() => setStart(format)}
                      />{" "}
                      {offer
                        ? t(`championship.start.${format}`, { price: offer.price })
                        : t("championship.start.tooMany", { teams: wanted })}
                    </label>
                  );
                })}
              </fieldset>
              {size?.format === "groups" && (
                <p className="tournament-bad" data-testid="championship-tired">
                  {t("championship.groupsNote")}
                </p>
              )}
              <ChampionshipDealsPicker
                snapshot={snapshot}
                country={country}
                busy={busy}
                at={at}
                broadcaster={broadcaster}
                sponsor={sponsor}
                onBroadcaster={(kind) =>
                  setDeals({ year: championship.nextYear, broadcaster: kind, sponsor })
                }
                onSponsor={(kind) =>
                  setDeals({ year: championship.nextYear, broadcaster, sponsor: kind })
                }
                onAction={onAction}
              />
              <h3>{t("championship.deals.host")}</h3>
              <p>{t("championship.purse", { value: championship.purse })}</p>
              {broadcaster === null && (
                <p className="flagship-empty">{t("championship.deals.first")}</p>
              )}
              <ul className="championship-bids" data-testid="championship-bids">
                {championship.bids.map((bid) => {
                  const terms = bid.terms.find(
                    (entry) => entry.size === size?.size && entry.format === size.format,
                  );
                  if (!terms) return null;
                  const safe = sponsor === "safe" ? sponsorCash : 0;
                  const owed = Math.max(0, terms.fund - broadcastCash - safe);
                  const short = owed > championship.purse;
                  return (
                    <li key={bid.countryId}>
                      <span>
                        <strong>{country(bid.countryId)}</strong>{" "}
                        <small>
                          {t("map.wealthLevel", {
                            level: t(`map.wealthLevels.${bid.wealthLevel}`),
                          })}
                        </small>
                        <small className="championship-terms">
                          {t("championship.terms", { bid: terms.bid, fund: owed })}
                          {short && <> {t("championship.short")}</>}
                        </small>
                      </span>
                      {picking === bid.countryId && broadcaster !== null && (
                        <dl className="championship-bill" data-testid="championship-bill">
                          <dt>{t("championship.deals.bill.cost")}</dt>
                          <dd>{t("format.money", { value: size?.price ?? 0 })}</dd>
                          <dt>{t("championship.deals.bill.host")}</dt>
                          <dd>{t("format.money", { value: -terms.bid })}</dd>
                          <dt>{t("championship.deals.broadcaster")}</dt>
                          <dd>{t("format.money", { value: -broadcastCash })}</dd>
                          {safe > 0 && (
                            <>
                              <dt>{t("championship.deals.sponsor")}</dt>
                              <dd>{t("format.money", { value: -safe })}</dd>
                            </>
                          )}
                          <dt className="is-total">{t("championship.deals.bill.fund")}</dt>
                          <dd className="is-total">{t("format.money", { value: owed })}</dd>
                          {sponsor !== null && sponsor !== "safe" && (
                            <>
                              <dt>{t("championship.deals.bill.later")}</dt>
                              <dd>{t("format.money", { value: sponsorCash })}</dd>
                            </>
                          )}
                        </dl>
                      )}
                      {picking === bid.countryId && broadcaster !== null ? (
                        <span>
                          <button
                            type="button"
                            className="action-button"
                            disabled={busy || !championship.canPick || short}
                            data-testid="championship-pick-confirm"
                            onClick={() => {
                              onAction({
                                type: "pickHost",
                                countryId: bid.countryId,
                                size: terms.size,
                                format: terms.format,
                                broadcaster,
                                sponsor,
                              });
                              setPicking(null);
                            }}
                          >
                            {t("championship.pickConfirm")}
                          </button>
                          <button
                            type="button"
                            className="flagship-back"
                            onClick={() => setPicking(null)}
                          >
                            {t("championship.cancel")}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="action-button"
                          disabled={busy || !championship.canPick || broadcaster === null || short}
                          data-testid="championship-pick"
                          onClick={() => setPicking(bid.countryId)}
                        >
                          {t("championship.pick")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="flagship-empty">{t("championship.bidsNote")}</p>
              {championship.canCallOff &&
                (callingOff ? (
                  <div className="flagship-review" data-testid="championship-call-off-review">
                    <FamilySays snapshot={snapshot} topic="championship" />
                    <p>
                      {t("championship.callOffReview", { share: championship.callOffCasualLoss })}
                    </p>
                    <div>
                      <button
                        type="button"
                        className="action-button"
                        disabled={busy}
                        data-testid="championship-call-off-confirm"
                        onClick={() => {
                          onAction({ type: "callOffChampionship" });
                          setCallingOff(false);
                        }}
                      >
                        {t("championship.callOffConfirm")}
                      </button>
                      <button
                        type="button"
                        className="flagship-back"
                        onClick={() => setCallingOff(false)}
                      >
                        {t("championship.cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="flagship-back"
                    disabled={busy}
                    data-testid="championship-call-off"
                    onClick={() => setCallingOff(true)}
                  >
                    {t("championship.callOff")}
                  </button>
                ))}
            </>
          )}
          {championship.hostId === null && championship.bids.length === 0 && (
            <p className="flagship-empty">{t("championship.bidsLater")}</p>
          )}
          {championship.tournaments.length > 0 && (
            <p data-testid="championship-past">
              {t("championship.past", {
                hosts: championship.tournaments.map((tournament) =>
                  t("championship.pastOne", {
                    year: tournament.year,
                    champion: country(tournament.championId),
                    country: country(tournament.hostId),
                  }),
                ),
              })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
