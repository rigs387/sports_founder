import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { Action, StarSnapshot, TurnSnapshot } from "../../../sim";
import { useAwardWords } from "../awards/words";
import { useTermVars } from "../identity/terms";
import { LIST_SHOWN } from "../offseason/matters";
import { useOpeningOrder } from "../offseason/order";
import { SeasonBars } from "./SeasonBars";

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  clubName: (id: number) => string;
  onAction: (action: Action) => void;
  /** Outside the offseason screen (GDD v1.24): stars are shown; backing happens there. */
  readOnly?: boolean;
}

// The flagship's stars (GDD v1.16): recorded facts only (name, club, age, birthplace, tallies,
// star since, final season) and the player's backing. Skill and star strength stay in the
// simulation. Backing and dropping go through applyAction after a review step; the simulation
// decides legality and price, and the panel shows its reasons.
export function StarsPanel({ snapshot, names, busy, clubName, onAction, readOnly = false }: Props) {
  const { t } = useTranslation();
  const flagship = snapshot.flagship;
  const backing = flagship.backing;
  const termVars = useTermVars(snapshot.identity.terms);
  const nouns = termVars();
  const country = (id: string) => names.countries[id] ?? id;
  const [review, setReview] = useState<{ id: number; kind: "back" | "drop" } | null>(null);
  const playerName = (id: number) => flagship.players.find((p) => p.id === id)?.name ?? "";
  const [all, setAll] = useState(false);
  // On the offseason screen the backed come first, then those who can be (GDD v1.64).
  const rank = (star: StarSnapshot) => (star.backing ? 0 : star.backBlocker === null ? 1 : 2);
  const ordered = useOpeningOrder(flagship.stars, (star) => star.id, rank);
  const stars = readOnly ? flagship.stars : ordered;
  // Every backed star shows, and always somebody else beside them.
  const few = Math.max(LIST_SHOWN, backing.used + 1);
  const shown = readOnly || all ? stars : stars.slice(0, few);

  return (
    <section
      className="flagship-card flagship-stars"
      aria-labelledby="flagship-stars-heading"
      data-testid="flagship-stars"
      data-slots={backing.slots}
      data-used={backing.used}
    >
      <div className="stars-heading">
        <h2 id="flagship-stars-heading">{t("flagship.stars.heading")}</h2>
        <div className="stars-slots">
          <span className="slot-pips" aria-hidden="true">
            {Array.from({ length: Math.max(backing.slots, backing.used) }, (_, index) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: slots have no identity but position
                key={index}
                className={index < backing.used ? "used" : undefined}
                title={t(
                  index < backing.used ? "flagship.stars.slotUsed" : "flagship.stars.slotFree",
                )}
              />
            ))}
          </span>
          <span data-testid="flagship-stars-slots">
            {t("flagship.stars.slots", { count: backing.slots, used: backing.used })}
          </span>
        </div>
      </div>
      <p className="stars-intro">
        {t("flagship.stars.intro", { country: country(flagship.countryId) })}{" "}
        {t("flagship.stars.price", { price: backing.price })}
      </p>
      {backing.used > backing.slots && <p className="stars-over">{t("flagship.stars.over")}</p>}
      {readOnly && <p className="flagship-empty">{t("flagship.stars.elsewhere")}</p>}
      {flagship.stars.length === 0 ? (
        <p className="flagship-empty">{t("flagship.stars.none", nouns)}</p>
      ) : (
        <ul className="stars-list">
          {shown.map((star) => (
            <StarCard
              key={star.id}
              star={star}
              snapshot={snapshot}
              country={country}
              clubName={clubName}
              playerName={playerName}
              busy={busy}
              readOnly={readOnly}
              review={review?.id === star.id ? review.kind : null}
              onReview={(kind) => setReview(kind ? { id: star.id, kind } : null)}
              onAction={(action) => {
                setReview(null);
                onAction(action);
              }}
            />
          ))}
        </ul>
      )}
      {!readOnly && stars.length > few && (
        <button
          type="button"
          className="flagship-back"
          aria-expanded={all}
          data-testid="flagship-stars-all"
          onClick={() => setAll(!all)}
        >
          {t(all ? "budget.fewer" : "budget.all", { count: stars.length })}
        </button>
      )}
    </section>
  );
}

function StarCard({
  star,
  snapshot,
  country,
  clubName,
  playerName,
  busy,
  readOnly,
  review,
  onReview,
  onAction,
}: {
  star: StarSnapshot;
  snapshot: TurnSnapshot;
  country: (id: string) => string;
  clubName: (id: number) => string;
  playerName: (id: number) => string;
  busy: boolean;
  readOnly: boolean;
  review: "back" | "drop" | null;
  onReview: (kind: "back" | "drop" | null) => void;
  onAction: (action: Action) => void;
}) {
  const { t } = useTranslation();
  const flagship = snapshot.flagship;
  const backing = flagship.backing;
  const termVars = useTermVars(snapshot.identity.terms);
  const nouns = termVars();
  const awards = useAwardWords(snapshot);
  const seat = country(flagship.countryId);
  const kind = star.backing ? "drop" : "back";
  const blocker = kind === "drop" ? star.dropBlocker : star.backBlocker;
  const blockerText =
    kind === "drop"
      ? star.dropBlocker && t(`flagship.stars.blockers.drop.${star.dropBlocker}`)
      : star.backBlocker &&
        t(`flagship.stars.blockers.back.${star.backBlocker}`, {
          country: seat,
          price: backing.price,
          // The seat league pays (GDD v1.44).
          cash:
            snapshot.countries.find((c) => c.countryId === snapshot.flagship.countryId)?.league
              ?.cash ?? 0,
        });
  const reasonId = `star-${star.id}-reason`;

  return (
    <li
      className={star.backing ? "star backed" : "star"}
      data-testid="flagship-star"
      data-player={star.id}
      data-backed={star.backing !== null}
    >
      <div className="star-title">
        <strong>{star.name}</strong>
        <span className="star-tags">
          {star.starSince !== null ? (
            <small className="tag">
              <span aria-hidden="true">&#9733;</span>{" "}
              {t("flagship.stars.starSince", { ...nouns, season: star.starSince })}
            </small>
          ) : (
            <small className="tag">{t("flagship.stars.successor")}</small>
          )}
          {snapshot.worldChampionship.tired.includes(star.name) && (
            <small className="tag final" data-testid="flagship-star-tired">
              {t("flagship.stars.tired")}
            </small>
          )}
          {star.contract?.leaving && (
            <small className="tag final" data-testid="flagship-star-leaving">
              {t("flagship.stars.leaving")}
            </small>
          )}
          {star.finalSeason && (
            <small className="tag final" data-testid="flagship-star-final">
              {t("flagship.stars.finalSeason", nouns)}
            </small>
          )}
        </span>
      </div>
      <p className="star-meta">
        {t("flagship.stars.club", { club: clubName(star.clubId), age: star.age })}
        <br />
        {t("flagship.stars.born", { place: star.birthplace, country: country(star.countryId) })}
      </p>
      {star.awards > 0 && (
        <p className="star-awards" data-testid="flagship-star-awards">
          {t("awards.count", { count: star.awards, award: awards.award })}
        </p>
      )}
      <dl className="star-tallies">
        <div>
          <dt>
            {t(
              snapshot.offseasonOpen
                ? "flagship.stars.lastSeasonTally"
                : "flagship.stars.seasonTally",
              nouns,
            )}
          </dt>
          <dd>
            {star.season
              ? t("flagship.stars.scores", {
                  ...termVars({ score: star.season.scores, match: star.season.matches }),
                  count: star.season.scores,
                  matches: star.season.matches,
                })
              : t("flagship.stars.untallied", nouns)}
          </dd>
        </div>
        <div>
          <dt>{t("flagship.stars.careerTally")}</dt>
          <dd>
            {star.career.seasons === 0 ? (
              t("flagship.stars.rookie", nouns)
            ) : (
              <>
                {t("flagship.stars.scores", {
                  ...termVars({ score: star.career.scores, match: star.career.matches }),
                  count: star.career.scores,
                  matches: star.career.matches,
                })}
                <small>
                  {t("flagship.stars.careerSeasons", {
                    ...termVars({ seasons: star.career.seasons }),
                    count: star.career.seasons,
                  })}
                </small>
              </>
            )}
          </dd>
        </div>
        {star.wage > 0 && (
          <div data-testid="flagship-star-wage">
            <dt>{t("flagship.stars.wage")}</dt>
            <dd>{t("flagship.stars.wageValue", { value: star.wage * 4 })}</dd>
          </div>
        )}
        {star.contract && (
          <div data-testid="flagship-star-contract">
            <dt>{t("flagship.stars.contract")}</dt>
            <dd>{t("flagship.stars.contractValue", { ...nouns, season: star.contract.until })}</dd>
          </div>
        )}
      </dl>
      <SeasonBars seasons={star.seasons} />
      <StarWorth star={star} seat={seat} country={country} nouns={nouns} />
      {star.backing?.mentee != null && (
        <small className="star-mentee">
          {t("flagship.stars.mentoring", { name: playerName(star.backing.mentee) })}
        </small>
      )}
      {readOnly ? null : review ? (
        <div className="flagship-review" data-testid="flagship-star-review">
          {review === "back" ? (
            <p>
              {t("flagship.stars.reviewBack", {
                ...nouns,
                name: star.name,
                price: backing.price,
                country: seat,
              })}
            </p>
          ) : (
            <>
              <p>
                {t("flagship.stars.reviewDrop", {
                  name: star.name,
                  fans:
                    flagship.starRules.leaveShare *
                    ((star.backing?.fans.seat ?? 0) + (star.backing?.fans.home ?? 0)),
                })}
              </p>
              {(star.backing?.influence ?? 0) >= 1 && (
                <>
                  <p className="warning">
                    {t("flagship.stars.reviewDropFull", {
                      share: backing.dropHardcoreShare,
                      country: seat,
                    })}
                  </p>
                  {backing.dropPressure && (
                    <p className="warning">
                      {t("flagship.stars.reviewDropCard", {
                        card: t("events.cards.star-dropped.title"),
                        country: seat,
                        drain: 1 - backing.dropPressure.factor,
                        quarters: backing.dropPressure.quarters,
                      })}
                    </p>
                  )}
                </>
              )}
            </>
          )}
          <div>
            <button
              type="button"
              className="action-button"
              disabled={busy || blocker !== null}
              data-testid="flagship-star-confirm"
              onClick={() =>
                onAction(
                  review === "back"
                    ? { type: "backStar", playerId: star.id }
                    : { type: "dropStar", playerId: star.id },
                )
              }
            >
              {t(review === "back" ? "flagship.stars.confirmBack" : "flagship.stars.confirmDrop")}
            </button>
            <button type="button" className="flagship-back" onClick={() => onReview(null)}>
              {t("flagship.stars.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="star-action">
          <button
            type="button"
            className={kind === "drop" ? "flagship-drop" : "action-button"}
            disabled={busy || blocker !== null}
            aria-describedby={blockerText ? reasonId : undefined}
            data-testid={`flagship-star-${kind}`}
            onClick={() => onReview(kind)}
          >
            {t(kind === "drop" ? "flagship.stars.drop" : "flagship.stars.back", {
              name: star.name,
            })}
          </button>
          {blockerText && (
            <small id={reasonId} className="star-reason" data-testid="flagship-star-reason">
              {blockerText}
            </small>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * What a star is worth (GDD v1.59): what a backed one has won and earned so far and should bring next
 * season, or what backing an unbacked one would bring a year at full pull.
 */
function StarWorth({
  star,
  seat,
  country,
  nouns,
}: {
  star: StarSnapshot;
  seat: string;
  country: (id: string) => string;
  nouns: Record<string, string>;
}) {
  const { t } = useTranslation();
  const { backing, outlook } = star;
  const abroad = star.countryId !== "" && country(star.countryId) !== seat;
  const signed = (value: number) => t("flagship.stars.signed", { value: Math.round(value) });
  const row = (label: string, value: string, id?: string) => (
    <div key={label}>
      <dt>{label}</dt>
      <dd data-testid={id}>{value}</dd>
    </div>
  );
  return (
    <dl className="star-worth" data-testid="flagship-star-worth">
      {backing && (
        <>
          {row(
            t("flagship.stars.backedSince", { ...nouns, season: backing.season }),
            backing.paid > 0
              ? t("flagship.stars.paidOnce", { price: backing.paid })
              : t("flagship.stars.inherited"),
          )}
          {row(
            t("flagship.stars.fansSoFar", { country: seat }),
            signed(backing.fans.seat),
            "flagship-star-fans",
          )}
          {abroad &&
            row(
              t("flagship.stars.fansSoFar", { country: country(star.countryId) }),
              signed(backing.fans.home),
            )}
          {row(
            t("flagship.stars.earnedSoFar"),
            t("flagship.stars.money", { value: backing.income }),
            "flagship-star-income",
          )}
        </>
      )}
      {outlook &&
        !star.finalSeason &&
        row(
          t(backing ? "flagship.stars.next" : "flagship.stars.ifBacked", nouns),
          // Their pull starts to build once the first season is over.
          backing?.influence === 0
            ? t("flagship.stars.outlookFirst", nouns)
            : t(abroad ? "flagship.stars.outlookAbroad" : "flagship.stars.outlook", {
                seat: Math.round(outlook.seat),
                home: Math.round(outlook.home),
                country: country(star.countryId),
                income: outlook.income,
              }),
        )}
    </dl>
  );
}

/** The flagship country's backed stars, named in its map tooltip. Nothing when none is backed. */
export function BackedStars({ stars }: { stars: StarSnapshot[] }) {
  const { t } = useTranslation();
  const backed = stars.filter((star) => star.backing !== null).map((star) => star.name);
  if (backed.length === 0) return null;
  return (
    <p className="quick-stars" data-testid="map-tooltip-stars">
      <span aria-hidden="true">&#9733;</span>{" "}
      {t("map.backedStars", { count: backed.length, names: backed })}
    </p>
  );
}
