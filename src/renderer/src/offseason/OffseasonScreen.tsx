import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { Action, CountrySnapshot, TurnSnapshot } from "../../../sim";
import { AgreementCard } from "../agreement/AgreementCard";
import { BudgetCard } from "../budget/BudgetCard";
import { ChampionshipCard } from "../championship/ChampionshipCard";
import { BulkPromotion } from "../components/BulkPromotion";
import { TrophyCard } from "../culture/TrophyCard";
import { useTraditionWords } from "../culture/traditions";
import { DealsPanel } from "../deals/DealsPanel";
import { DirectorsCard } from "../directors/DirectorsCard";
import { EliteCard } from "../elite/EliteCard";
import { useOrdinal } from "../elite/EliteStatus";
import { Seat } from "../flagship/FlagshipScreen";
import { StarsPanel } from "../flagship/StarsPanel";
import { AmendRules } from "../identity/AmendRules";
import { useTermVars } from "../identity/terms";
import { NewTag, Note, useIsNew } from "../notes/Note";
import { isNote } from "../notes/notes";
import { SeasonRecap } from "../press/SeasonRecap";
import { TicketsCard } from "../tickets/TicketsCard";
import { VenueCard } from "../venues/VenueCard";
import { YouthCard } from "../youth/YouthCard";
import {
  LIST_SHOWN,
  type Matter,
  type MatterId,
  needAnswer,
  offseasonMatters,
  PAGES,
  type PageId,
  pageOf,
} from "./matters";
import "../flagship/flagship.css";
import "./offseason.css";

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  active: boolean;
  /** Goes up each time Next Turn leads here: the page turns to what needs an answer. */
  asked: number;
  onAction: (action: Action) => void;
  /** Back to the world map, where the season's decisions wait. */
  onWorld: () => void;
}

type Page = "season" | PageId;
const ORDER: readonly Page[] = ["season", ...PAGES.map((page) => page.id)];
const RANK = { now: 0, can: 1, quiet: 2 } as const;

// The offseason (GDD v1.24, in pages since v1.64): once a year, after the flagship season ends. The first
// page is the season in review beside the year's agenda; the other three hold the league's business,
// its money, and the world. What can be acted on is a full card; the rest is one line that opens.
// Every page stays mounted, so a review left half-way is still there. The tabs elsewhere keep
// read-only views; legality and prices stay in the simulation.
export function OffseasonScreen(props: Props) {
  const { snapshot } = props;
  // A new offseason opens on its first page, with nothing under review.
  return <OffseasonPages key={`${snapshot.year}:${snapshot.offseasonOpen}`} {...props} />;
}

function OffseasonPages({ snapshot, names, busy, active, asked, onAction, onWorld }: Props) {
  const { t } = useTranslation();
  const [page, setPage] = useState<Page>("season");
  const body = useRef<HTMLDivElement>(null);
  const flagship = snapshot.flagship;
  const termVars = useTermVars(snapshot.identity.terms);
  const nouns = termVars();
  const isNew = useIsNew(snapshot);
  const lineOf = useMatterLine(snapshot, names);
  const country = (id: string) => names.countries[id] ?? id;
  const clubs = new Map(flagship.clubs.map((club) => [club.id, club]));
  const clubName = (id: number) => {
    const club = clubs.get(id);
    return club ? t("flagship.club", { place: club.place, nickname: club.nickname }) : "";
  };
  const decisions = snapshot.events.filter((event) => event.kind === "decision").length;
  const matters = offseasonMatters(snapshot);
  const newHere = (id: MatterId) => isNote(id) && isNew(id);
  // How the page was laid out when it opened: answering something never moves or folds its card.
  const [opening] = useState(
    () =>
      new Map(
        matters.map((matter) => [
          matter.id,
          { rank: RANK[matter.state], full: matter.state !== "quiet" || newHere(matter.id) },
        ]),
      ),
  );
  const turnTo = (next: Page) => {
    setPage(next);
    if (body.current) body.current.scrollTop = 0;
  };
  const first = needAnswer(snapshot)[0];
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a press of Next Turn turns the page
  useEffect(() => {
    if (asked > 0 && first) turnTo(pageOf(first));
  }, [asked]);

  const cards: Record<MatterId, ReactNode> = {
    agreement: <AgreementCard snapshot={snapshot} busy={busy} onAction={onAction} />,
    stars: (
      <StarsPanel
        snapshot={snapshot}
        names={names}
        busy={busy}
        clubName={clubName}
        onAction={onAction}
      />
    ),
    youth: <YouthCard snapshot={snapshot} names={names} busy={busy} onAction={onAction} />,
    rules: (
      <div className="flagship-card">
        <AmendRules snapshot={snapshot} names={names} busy={busy} onAction={onAction} />
      </div>
    ),
    elite: <EliteCard snapshot={snapshot} names={names} />,
    deals: <DealsPanel snapshot={snapshot} names={names} busy={busy} onAction={onAction} />,
    tickets: <TicketsCard snapshot={snapshot} names={names} busy={busy} onAction={onAction} />,
    venue: <VenueCard snapshot={snapshot} names={names} busy={busy} onAction={onAction} />,
    home: (
      <>
        <Seat snapshot={snapshot} names={names} busy={busy} onAction={onAction} />
        <TrophyCard snapshot={snapshot} busy={busy} onAction={onAction} />
      </>
    ),
    promotions: (
      <Promotions snapshot={snapshot} country={country} busy={busy} onAction={onAction} />
    ),
    budget: <BudgetCard snapshot={snapshot} names={names} busy={busy} onAction={onAction} />,
    directors: (
      <DirectorsCard snapshot={snapshot} country={country} busy={busy} onAction={onAction} />
    ),
    championship: (
      <ChampionshipCard snapshot={snapshot} country={country} busy={busy} onAction={onAction} />
    ),
  };
  const on = (id: PageId) => matters.filter((matter) => pageOf(matter.id) === id);
  const ordered = (id: PageId) =>
    on(id).sort((a, b) => (opening.get(a.id)?.rank ?? 2) - (opening.get(b.id)?.rank ?? 2));
  const isFull = (matter: Matter) => matter.state !== "quiet" || !!opening.get(matter.id)?.full;
  const show = (matter: Matter) => (
    <section
      key={matter.id}
      className="offseason-matter"
      data-testid={`matter-${matter.id}`}
      data-state={matter.state}
    >
      {isFull(matter) ? (
        <>
          {isNote(matter.id) && <Note id={matter.id} snapshot={snapshot} />}
          {cards[matter.id]}
        </>
      ) : (
        <details>
          <summary>
            <b>{t(`offseason.matters.${matter.id}`)}</b> <span>{lineOf(matter)}</span>
          </summary>
          {isNote(matter.id) && <Note id={matter.id} snapshot={snapshot} />}
          {cards[matter.id]}
        </details>
      )}
    </section>
  );
  const at = ORDER.indexOf(page);
  const back = ORDER[at - 1];
  const next = ORDER[at + 1];

  return (
    <section
      className="offseason-screen"
      hidden={!active}
      aria-labelledby="offseason-title"
      data-testid="offseason-screen"
      data-open={snapshot.offseasonOpen}
      data-page={page}
    >
      <div className="offseason-heading">
        <h1 id="offseason-title">
          {t("offseason.title", { year: snapshot.year, country: country(flagship.countryId) })}
        </h1>
        <p className="offseason-pp" data-testid="offseason-pp">
          {t("offseason.purses", {
            cash:
              snapshot.countries.find((c) => c.countryId === flagship.countryId)?.league?.cash ?? 0,
            fund: snapshot.federation.cash,
          })}
        </p>
      </div>
      <nav className="offseason-tabs" aria-label={t("offseason.pagesLabel")}>
        {ORDER.map((id) => {
          const here = id === "season" ? [] : on(id);
          const now = here.filter((matter) => matter.state === "now").length;
          const can = here.filter((matter) => matter.state === "can").length;
          return (
            <button
              key={id}
              type="button"
              aria-current={page === id ? "page" : undefined}
              data-testid={`offseason-page-${id}`}
              onClick={() => turnTo(id)}
            >
              <b>
                {t(`offseason.pages.${id}`, nouns)}
                {here.some((matter) => newHere(matter.id)) && <NewTag />}
              </b>
              <small className={now > 0 ? "needs-answer" : undefined}>
                {id === "season"
                  ? t("offseason.agenda.heading")
                  : now > 0
                    ? t("offseason.needs", { count: now })
                    : t("offseason.toSee", { count: can })}
              </small>
            </button>
          );
        })}
      </nav>
      <div className="offseason-body" ref={body}>
        {!snapshot.offseasonOpen && (
          <p className="flagship-paused" role="status">
            {t("offseason.closed", nouns)}
          </p>
        )}
        <div className="offseason-page offseason-first" hidden={page !== "season"}>
          <section className="offseason-review" aria-label={t("offseason.review.heading", nouns)}>
            <SeasonRecap snapshot={snapshot} clubName={clubName} countryName={country} />
            {decisions > 0 && (
              <p className="offseason-decisions">
                {t("offseason.review.decisions", { count: decisions })}{" "}
                <button type="button" className="flagship-back" onClick={onWorld}>
                  {t("offseason.review.toMap")}
                </button>
              </p>
            )}
          </section>
          <section className="offseason-agenda" aria-label={t("offseason.agenda.heading")}>
            <Note id="offseason" snapshot={snapshot} />
            {PAGES.map(({ id }) => {
              const lines = ordered(id).filter(
                (matter) => matter.state !== "quiet" || newHere(matter.id),
              );
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`offseason-agenda-${id}`}
                  onClick={() => turnTo(id)}
                >
                  <strong>
                    {t(`offseason.pages.${id}`, nouns)}
                    <i aria-hidden="true">&#8594;</i>
                  </strong>
                  {lines.length === 0 && <span>{t("offseason.agenda.nothing")}</span>}
                  {lines.map((matter) => (
                    <span
                      key={matter.id}
                      className={matter.state === "now" ? "needs-answer" : undefined}
                      data-state={matter.state}
                    >
                      {t("offseason.agenda.line", {
                        matter: t(`offseason.matters.${matter.id}`),
                        line: lineOf(matter),
                      })}
                      {newHere(matter.id) && <NewTag />}
                    </span>
                  ))}
                </button>
              );
            })}
          </section>
        </div>
        {PAGES.map(({ id }) => {
          const all = ordered(id);
          // The stars' cards stand side by side, so they take the page's whole width.
          const wide = all.filter((matter) => isFull(matter) && matter.id === "stars");
          const full = all.filter((matter) => isFull(matter) && matter.id !== "stars");
          const quiet = all.filter((matter) => !isFull(matter));
          const columns = inColumns(full);
          return (
            <div
              key={id}
              className="offseason-page"
              hidden={page !== id}
              data-testid={`offseason-body-${id}`}
            >
              {full.length > 0 && (
                <div className="offseason-columns" data-single={full.length === 1}>
                  {columns.map((column, side) =>
                    column.length > 0 ? (
                      // biome-ignore lint/suspicious/noArrayIndexKey: a column is its position
                      <div key={side}>{column.map(show)}</div>
                    ) : null,
                  )}
                </div>
              )}
              {wide.map(show)}
              {quiet.length > 0 && <div className="offseason-quiet">{quiet.map(show)}</div>}
            </div>
          );
        })}
      </div>
      <div className="offseason-turner">
        <span>{t("offseason.pageOf", { page: at + 1, pages: ORDER.length })}</span>
        {back && (
          <button
            type="button"
            className="flagship-back"
            data-testid="offseason-back"
            onClick={() => turnTo(back)}
          >
            {t("offseason.back")}
          </button>
        )}
        {next && (
          <button
            type="button"
            className="action-button"
            data-testid="offseason-next"
            onClick={() => turnTo(next)}
          >
            {t("offseason.next", { page: t(`offseason.pages.${next}`, nouns) })}
          </button>
        )}
      </div>
    </section>
  );
}

/** The cards that run long, so the two columns come out about even. */
const TALL: readonly MatterId[] = ["championship", "budget", "deals", "rules"];

/** Two columns: each card, in order, goes to the shorter one. */
function inColumns(matters: readonly Matter[]): [Matter[], Matter[]] {
  const columns: [Matter[], Matter[]] = [[], []];
  const heights = [0, 0];
  for (const matter of matters) {
    const side = (heights[1] ?? 0) < (heights[0] ?? 0) ? 1 : 0;
    columns[side].push(matter);
    heights[side] = (heights[side] ?? 0) + (TALL.includes(matter.id) ? 3 : 1);
  }
  return columns;
}

/** How a matter stands, in a line. */
function useMatterLine(snapshot: TurnSnapshot, names: Names) {
  const { t } = useTranslation();
  const ordinal = useOrdinal();
  const nouns = useTermVars(snapshot.identity.terms)();
  const traditions = useTraditionWords(snapshot);
  const trophy = snapshot.culture.traditions.find(
    (tradition) =>
      tradition.id === (snapshot.culture.naming ?? snapshot.culture.rename?.trophyId ?? null),
  );
  return (matter: Matter) => {
    const { rank } = matter.vars;
    return t(`offseason.lines.${matter.id}.${matter.line}`, {
      ...nouns,
      ...matter.vars,
      ...(typeof rank === "number" && { rank: ordinal(rank) }),
      country: names.countries[matter.countryId ?? ""] ?? "",
      trophy: trophy ? traditions.name(trophy) : "",
    });
  };
}

/**
 * Leagues that qualify for promotion this offseason, paid from the league's own cash: the biggest
 * followings first.
 */
function Promotions({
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
  const [confirming, setConfirming] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const ready = snapshot.countries
    .filter(
      (entry): entry is CountrySnapshot & { league: NonNullable<CountrySnapshot["league"]> } =>
        entry.league?.actions.promoteLeague.blocker === null,
    )
    .sort((a, b) => b.fandomScore - a.fandomScore || a.countryId.localeCompare(b.countryId));
  const shown = all ? ready : ready.slice(0, LIST_SHOWN);
  return (
    <section
      className="flagship-card"
      aria-labelledby="offseason-promotions"
      data-testid="offseason-promotions"
    >
      <h2 id="offseason-promotions">{t("offseason.promotions.heading")}</h2>
      {snapshot.bulkPromotions.length > 0 && (
        <BulkPromotion snapshot={snapshot} country={country} busy={busy} onAction={onAction} />
      )}
      {ready.length === 0 ? (
        <p className="flagship-empty">{t("offseason.promotions.none")}</p>
      ) : (
        <ul className="offseason-promotions">
          {shown.map((entry) => {
            const terms = entry.league.actions.promoteLeague.terms;
            if (!terms) return null;
            const from = t(`league.tiers.${entry.league.tier}`);
            const to = t(`league.tiers.${terms.to}`);
            return (
              <li key={entry.countryId} data-country={entry.countryId}>
                <div>
                  <strong>{country(entry.countryId)}</strong>
                  <small>{t("offseason.promotions.step", { from, to })}</small>
                  <small>
                    {t("offseason.promotions.cost", {
                      investment: terms.investment,
                      running: terms.runningCostPerQuarter,
                    })}
                  </small>
                  {terms.revenuePerQuarter < terms.runningCostPerQuarter && (
                    <small className="warning" data-testid="offseason-promotion-shortfall">
                      {t("offseason.promotions.shortfall", {
                        income: terms.revenuePerQuarter,
                        gap: terms.runningCostPerQuarter - terms.revenuePerQuarter,
                      })}
                    </small>
                  )}
                </div>
                {confirming === entry.countryId ? (
                  <div className="offseason-confirm">
                    <button
                      type="button"
                      className="action-button"
                      disabled={busy}
                      data-testid="offseason-promote-confirm"
                      onClick={() => {
                        setConfirming(null);
                        onAction({ type: "promoteLeague", countryId: entry.countryId });
                      }}
                    >
                      {t("offseason.promotions.confirm", { to })}
                    </button>
                    <button
                      type="button"
                      className="flagship-back"
                      onClick={() => setConfirming(null)}
                    >
                      {t("offseason.promotions.cancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="action-button"
                    disabled={busy}
                    data-testid="offseason-promote"
                    onClick={() => setConfirming(entry.countryId)}
                  >
                    {t("offseason.promotions.promote", { to })}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {ready.length > LIST_SHOWN && (
        <button
          type="button"
          className="flagship-back"
          data-testid="offseason-promotions-all"
          onClick={() => setAll(!all)}
        >
          {t(all ? "offseason.promotions.fewer" : "offseason.promotions.all", {
            count: ready.length,
          })}
        </button>
      )}
    </section>
  );
}
