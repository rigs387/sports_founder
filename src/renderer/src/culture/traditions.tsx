import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TraditionSnapshot, TurnSnapshot } from "../../../sim";
import { PLAIN_TERMS, useTermVars } from "../identity/terms";
import { useGameStore } from "../state/game-store";
import { FACT_KINDS, STORY_KINDS } from "./kinds";
import "./culture.css";

/** Seasons a redemption's curse lasted: its first season to the title's (GDD v1.36). */
export function cursedSeasons(tradition: TraditionSnapshot): number {
  return Math.max(0, (tradition.seasons.at(-1) ?? 0) - (tradition.seasons[0] ?? 0));
}

// Traditions as the player sees them (GDD v1.22): names and origin facts come only from what the
// simulation recorded; strength is a bar described in words, never a number.

/** How a strength reads in words. */
export function strengthWord(strength: number): "strong" | "steady" | "fading" {
  if (strength >= 0.75) return "strong";
  if (strength >= 0.35) return "steady";
  return "fading";
}

/** Names and origin facts of traditions, from the recorded clubs, players and countries. */
export function useTraditionWords(snapshot: TurnSnapshot | null) {
  const { t } = useTranslation();
  const { names } = useGameStore();
  const termVars = useTermVars(snapshot?.identity.terms ?? PLAIN_TERMS);
  const club = (id: number | undefined) => snapshot?.flagship.clubs.find((c) => c.id === id);
  const clubName = (id: number | undefined) => {
    const found = club(id);
    return found ? t("flagship.club", { place: found.place, nickname: found.nickname }) : "";
  };
  const player = (id: number | null) =>
    snapshot?.flagship.players.find((p) => p.id === id)?.name ?? "";
  const country = (id: string) => names?.countries[id] ?? id;

  const name = (tradition: TraditionSnapshot): string => {
    const [first, second] = tradition.clubIds;
    switch (tradition.type) {
      case "derby": {
        const a = club(first)?.place ?? "";
        const b = club(second)?.place ?? "";
        return a === b
          ? t("culture.names.derby_same", { place: a })
          : t("culture.names.derby", { a, b });
      }
      case "legacy":
        return t("culture.names.legacy", { player: player(tradition.playerId) });
      case "venue":
        return club(first)?.ground ?? "";
      case "trophy":
        return tradition.name ?? t("culture.names.trophy", { ground: club(first)?.ground ?? "" });
      case "chant":
        return t("culture.names.chant", { song: tradition.name ?? "" });
      // GDD v1.35: named from the club, the year or the star's family name (the last word).
      case "curse":
      case "era":
      case "redemption":
        return t(`culture.names.${tradition.type}`, { nickname: club(first)?.nickname ?? "" });
      case "invincibles":
        return t("culture.names.invincibles", { year: tradition.bornYear });
      case "signatureMove":
        return t("culture.names.signatureMove", {
          family: player(tradition.playerId).split(" ").at(-1) ?? "",
          move: tradition.name ?? "",
        });
      default:
        return tradition.name ?? "";
    }
  };

  const vars = (tradition: TraditionSnapshot) => ({
    ...termVars({
      seasons:
        tradition.type === "redemption" ? cursedSeasons(tradition) : tradition.seasons.length,
    }),
    year: tradition.bornYear,
    count: tradition.seasons.length,
    cursed: cursedSeasons(tradition),
    club: clubName(tradition.clubIds[0]),
    clubA: clubName(tradition.clubIds[0]),
    clubB: clubName(tradition.clubIds[1]),
    player: player(tradition.playerId),
    country: country(tradition.countryId),
  });

  /** The facts that made it, as one line. */
  const fact = (tradition: TraditionSnapshot): string =>
    t(`culture.facts.${tradition.type}`, vars(tradition));

  return { name, fact, vars, clubName, player, country };
}

interface ListProps {
  traditions: TraditionSnapshot[];
  /** The country the list is shown for: followers abroad hold it more lightly. */
  countryId?: string;
  testId?: string;
  /** Show the rules each tradition was born under (the Rulebook). */
  showRules?: boolean;
}

/** A list of traditions: name, type, origin fact and a strength bar (lost ones greyed). */
export function TraditionList({ traditions, countryId, testId, showRules }: ListProps) {
  const { t, i18n } = useTranslation();
  const rules = (tradition: TraditionSnapshot) =>
    new Intl.ListFormat(i18n.language).format(
      tradition.rules.map(({ axis, option }) =>
        t("culture.rule", {
          trait: t(`genome.axes.${axis}`),
          option: t(`genome.options.${axis}.${option}`),
        }),
      ),
    );
  const { snapshot } = useGameStore();
  const words = useTraditionWords(snapshot);
  return (
    <ul className="tradition-list" data-testid={testId}>
      {traditions.map((tradition) => {
        const abroad = countryId !== undefined && tradition.countryId !== countryId;
        const word = strengthWord(tradition.strength);
        // Matchday food holds no rules and never fades.
        const plain = tradition.type === "matchdayFood";
        return (
          <li
            key={tradition.id}
            className={tradition.lost ? "tradition lost" : "tradition"}
            data-type={tradition.type}
            data-testid="tradition"
          >
            <span className="tradition-pennant" aria-hidden="true" data-type={tradition.type} />
            <div>
              <strong>{words.name(tradition)}</strong>
              <small>
                {t(abroad ? "culture.typeAbroad" : "culture.typeHome", {
                  type: t(`culture.types.${tradition.type}`),
                  country: words.country(tradition.countryId),
                })}
              </small>
              <p>{words.fact(tradition)}</p>
              {showRules && !plain && !tradition.lost && tradition.rules.length > 0 && (
                <p className="culture-note">
                  {t("culture.offends", { name: words.name(tradition), rules: rules(tradition) })}
                </p>
              )}
              {tradition.lost ? (
                <p className="tradition-lost">
                  {t(`culture.lost.${tradition.lost.reason}`, { year: tradition.lost.year })}
                </p>
              ) : plain ? null : (
                <meter
                  min={0}
                  max={1}
                  low={0.35}
                  high={0.75}
                  optimum={1}
                  value={tradition.strength}
                  aria-label={t("culture.strength", {
                    name: words.name(tradition),
                    word: t(`culture.strengthWords.${word}`),
                  })}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** One fact about a tradition that is counted, as the stars' are. */
function Row({ label, value, id }: { label: string; value: ReactNode; id?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd data-testid={id}>{value}</dd>
    </div>
  );
}

/** What one of the four has brought, what ends it, and how a lost one returns (GDD v1.60). */
function StoryCard({
  tradition,
  snapshot,
}: {
  tradition: TraditionSnapshot;
  snapshot: TurnSnapshot;
}) {
  const { t, i18n } = useTranslation();
  const words = useTraditionWords(snapshot);
  const nouns = useTermVars(snapshot.identity.terms)();
  const { type, lost, brought } = tradition;
  const fans = (value: number) => t("flagship.stars.signed", { value: Math.round(value) });
  const abroad = tradition.followers.slice(1).map(words.country);
  const list = (items: string[]) => new Intl.ListFormat(i18n.language).format(items);
  return (
    <li
      className={lost ? "tradition-card lost" : "tradition-card"}
      data-testid="tradition-card"
      data-type={type}
      data-lost={lost !== null}
    >
      <header>
        <span className="tradition-pennant" aria-hidden="true" data-type={type} />
        <strong>{words.name(tradition)}</strong>
        <small>
          {t("culture.card.since", {
            type: t(`culture.types.${type}`),
            year: tradition.bornYear,
          })}
        </small>
      </header>
      <p>{words.fact(tradition)}</p>
      {abroad.length > 0 && !lost && <p>{t("culture.card.abroad", { names: list(abroad) })}</p>}
      <dl className="star-worth">
        <Row
          label={t(`culture.card.fans.${type}`)}
          value={fans(brought.fans)}
          id="tradition-fans"
        />
        {!lost && (
          <Row label={t("culture.card.lastSeason", nouns)} value={fans(brought.last.fans)} />
        )}
        {type === "derby" && (
          <Row
            label={t("culture.card.income")}
            value={t("culture.card.money", { amount: brought.income })}
            id="tradition-income"
          />
        )}
      </dl>
      {!lost && tradition.mode && <p>{t(`culture.card.modes.${tradition.mode}`, nouns)}</p>}
      {lost ? (
        <>
          <p className="tradition-lost">
            {t(`culture.lost.${lost.reason}`, { year: lost.year })}
            {lost.fans > 0 && <> {t("culture.card.lostFans", { count: Math.round(lost.fans) })}</>}
          </p>
          {type !== "curse" && (
            <p data-testid="tradition-returns">{t(`culture.card.returns.${type}`, nouns)}</p>
          )}
        </>
      ) : (
        <p className="tradition-ends">
          <b>{t(type === "curse" ? "culture.card.liftedBy" : "culture.card.lostIf")}</b>{" "}
          {t(`culture.card.ends.${type}`, { ...nouns, club: words.clubName(tradition.clubIds[0]) })}
          {tradition.weakClubId !== null && tradition.mode !== "apart" && (
            <span className="warning">
              {" "}
              {t("culture.card.weak", { ...nouns, club: words.clubName(tradition.weakClubId) })}
            </span>
          )}
        </p>
      )}
      {!lost && type !== "curse" && (
        <meter
          min={0}
          max={1}
          low={0.35}
          high={0.75}
          optimum={1}
          value={tradition.strength}
          aria-label={t("culture.strength", {
            name: words.name(tradition),
            word: t(`culture.strengthWords.${strengthWord(tradition.strength)}`),
          })}
        />
      )}
    </li>
  );
}

/**
 * The Rulebook's Traditions section (GDD v1.60): the places the league has and what is in them, the
 * trophy and the food, then the lost ones that what happens may still bring back.
 */
export function TraditionsSection({ snapshot }: { snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const { traditions, places, mostPlaces } = snapshot.culture;
  const story = traditions.filter((tradition) => STORY_KINDS.includes(tradition.type));
  const living = story
    .filter((tradition) => tradition.lost === null)
    .sort((a, b) => STORY_KINDS.indexOf(a.type) - STORY_KINDS.indexOf(b.type) || a.id - b.id);
  const used = living.filter((t) => t.countryId === snapshot.flagship.countryId).length;
  const sleeping = story
    .filter((tradition) => tradition.lost !== null && tradition.type !== "curse")
    .sort((a, b) => (b.lost?.year ?? 0) - (a.lost?.year ?? 0) || b.id - a.id);
  const flavor = traditions.filter(
    (tradition) =>
      tradition.lost === null && (tradition.type === "trophy" || tradition.type === "matchdayFood"),
  );
  return (
    <section className="culture-section" data-testid="rulebook-traditions">
      <h4>{t("culture.heading")}</h4>
      <p className="culture-note">{t("culture.intro")}</p>
      <p data-testid="tradition-places" data-places={places} data-used={used}>
        <b>{t("culture.places", { count: places, used })}</b>{" "}
        {places < mostPlaces && t("culture.morePlaces")}
      </p>
      {living.length === 0 ? (
        <p>{t("culture.none")}</p>
      ) : (
        <ul className="tradition-cards">
          {living.map((tradition) => (
            <StoryCard key={tradition.id} tradition={tradition} snapshot={snapshot} />
          ))}
        </ul>
      )}
      {flavor.length > 0 && <TraditionList traditions={flavor} showRules />}
      {sleeping.length > 0 && (
        <details className="tradition-group" data-testid="tradition-sleeping">
          <summary>
            {t("culture.sleeping")} <span className="culture-tag">{sleeping.length}</span>
          </summary>
          <p className="culture-note">{t("culture.sleepingNote")}</p>
          <ul className="tradition-cards">
            {sleeping.map((tradition) => (
              <StoryCard key={tradition.id} tradition={tradition} snapshot={snapshot} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** How many facts show before the rest fold away. */
const FACTS_SHOWN = 8;

/** The Almanac's traditions that are simply true (GDD v1.60): no strength, never lost, newest first. */
export function TraditionFacts({ snapshot }: { snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const words = useTraditionWords(snapshot);
  const facts = snapshot.culture.traditions
    .filter((tradition) => FACT_KINDS.includes(tradition.type))
    .sort((a, b) => b.bornYear - a.bornYear || b.id - a.id);
  const list = (shown: TraditionSnapshot[], testId?: string) => (
    <ol className="moments-wing tradition-facts" data-testid={testId}>
      {shown.map((tradition) => (
        <li key={tradition.id} data-type={tradition.type}>
          <span className="roll-year">{tradition.bornYear}</span>
          <span>
            <strong>{words.name(tradition)}</strong>{" "}
            {t(`culture.recorded.${tradition.type}`, words.vars(tradition))}
          </span>
        </li>
      ))}
    </ol>
  );
  return (
    <section className="almanac-card" aria-labelledby="almanac-facts-heading">
      <h2 id="almanac-facts-heading">{t("culture.factsHeading")}</h2>
      {facts.length === 0 ? (
        <p className="almanac-empty">{t("culture.factsNone")}</p>
      ) : (
        <>
          {list(facts.slice(0, FACTS_SHOWN), "almanac-facts")}
          {facts.length > FACTS_SHOWN && (
            <details className="tradition-group">
              <summary>{t("culture.factsMore", { count: facts.length - FACTS_SHOWN })}</summary>
              {list(facts.slice(FACTS_SHOWN))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
