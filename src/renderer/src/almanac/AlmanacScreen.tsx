import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type {
  BuilderSnapshot,
  FamilyHeadSnapshot,
  InducteeFacts,
  InducteeSnapshot,
  TurnSnapshot,
} from "../../../sim";
import { useAwardWords } from "../awards/words";
import { TraditionFacts } from "../culture/traditions";
import { Emblem } from "../identity/Emblem";
import { useTermVars } from "../identity/terms";
import { Lives } from "../stories/StorySoFar";
import { RivalWing } from "./RivalWing";
import "./almanac.css";

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  active: boolean;
  /** Shows a country on the world map (a plaque's home). */
  onCountry: (countryId: string) => void;
}

// The Almanac (GDD v1.31, v1.35): what the sport remembers. The Hall of Fame's players, the
// ballot for the next class, the sport's history (its firsts) and the records it is chosen from.
// Every line is read from retained records in the snapshot; points come from the simulation.
// Later it holds other kept history (all-time leaderboards, the heatmap timelapse).
export function AlmanacScreen({ snapshot, names, active, onCountry }: Props) {
  const { t } = useTranslation();
  const hall = snapshot.hallOfFame;
  const nouns = useTermVars(snapshot.identity.terms);
  const awards = useAwardWords(snapshot);
  const country = (id: string) => names.countries[id] ?? id;
  const clubs = new Map(snapshot.flagship.clubs.map((club) => [club.id, club]));
  const club = (id: number | null) => {
    const found = id === null ? undefined : clubs.get(id);
    return found ? t("flagship.club", { place: found.place, nickname: found.nickname }) : "";
  };
  const player = (id: number | null) =>
    snapshot.flagship.players.find((p) => p.id === id)?.name ?? "";
  const players = [...hall.inductees].reverse();
  const builders = [...hall.builders].reverse();
  // The Family wing (GDD v1.40): heads who handed over, newest first; the current head apart.
  const family = snapshot.family.filter((head) => head.inducted).reverse();
  const leading = snapshot.family.find((head) => !head.inducted);
  const { champions, scorers, crowd, mostAwards } = hall.records;
  // Seasons lost to a stoppage (GDD v1.39) keep their place in the roll, newest first.
  const roll = [
    ...champions.map((season) => ({ ...season, lost: false as const })),
    ...hall.records.lost.map((season) => ({ ...season, lost: true as const })),
  ].sort((a, b) => b.season - a.season);

  return (
    <section
      className="almanac-screen"
      hidden={!active}
      aria-labelledby="almanac-title"
      data-testid="almanac-screen"
      data-inductees={hall.inductees.length}
      data-builders={hall.builders.length}
    >
      <div className="almanac-heading">
        <Emblem
          {...snapshot.identity.emblem}
          primary={snapshot.identity.colors.primary}
          secondary={snapshot.identity.colors.secondary}
          size={56}
          label={t("flagship.foundingEmblem", { sport: snapshot.identity.sportName })}
        />
        <div className="almanac-title">
          <span className="eyebrow">{t("almanac.eyebrow")}</span>
          <h1 id="almanac-title">{t("almanac.title", { sport: snapshot.identity.sportName })}</h1>
        </div>
        <p className="almanac-status">
          {t("almanac.status", {
            count: hall.inductees.length,
            seasons: champions.length,
            seasonsNoun: nouns({ seasons: champions.length }).seasonsNoun,
          })}
        </p>
        {/* A long Hall of Fame pushes the rivals' wing far down the page. */}
        <button
          type="button"
          className="almanac-jump"
          data-testid="almanac-to-rivals"
          onClick={() => document.getElementById("almanac-rivals-heading")?.scrollIntoView()}
        >
          {t("almanac.rivals.jump")}
        </button>
      </div>
      <div className="almanac-layout">
        <div className="almanac-main">
          <section className="almanac-card" aria-labelledby="almanac-players-heading">
            <h2 id="almanac-players-heading">{t("almanac.players.heading")}</h2>
            {players.length === 0 ? (
              <p className="almanac-empty">{t("almanac.players.empty")}</p>
            ) : (
              <ul className="plaques" data-testid="hall-players">
                {players.map((inductee) => (
                  <Plaque
                    key={inductee.id}
                    inductee={inductee}
                    name={player(inductee.playerId)}
                    club={club(inductee.clubId)}
                    home={country(inductee.countryId)}
                    nouns={nouns}
                    onHome={() => onCountry(inductee.countryId)}
                  />
                ))}
              </ul>
            )}
          </section>
          <section className="almanac-card" aria-labelledby="almanac-builders-heading">
            <h2 id="almanac-builders-heading">{t("almanac.builders.heading")}</h2>
            {builders.length === 0 ? (
              <p className="almanac-empty">{t("almanac.builders.empty")}</p>
            ) : (
              <ul className="plaques" data-testid="hall-builders">
                {builders.map((builder) => (
                  <BuilderPlaque
                    key={builder.directorId}
                    builder={builder}
                    home={country(builder.countryId)}
                    onHome={() => onCountry(builder.countryId)}
                  />
                ))}
              </ul>
            )}
          </section>
          <section className="almanac-card" aria-labelledby="almanac-family-heading">
            <h2 id="almanac-family-heading">{t("almanac.family.heading")}</h2>
            {leading && (
              <p data-testid="family-leading">
                {t("almanac.family.leading", { name: leading.name, year: leading.fromYear })}
              </p>
            )}
            {family.length === 0 ? (
              <p className="almanac-empty">{t("almanac.family.empty")}</p>
            ) : (
              <ul className="plaques" data-testid="hall-family">
                {family.map((head) => (
                  <FamilyPlaque key={head.tookOver} head={head} />
                ))}
              </ul>
            )}
          </section>
          <Lives snapshot={snapshot} />
          <section className="almanac-card" aria-labelledby="almanac-history-heading">
            <h2 id="almanac-history-heading">
              {t("almanac.history.heading", { sport: snapshot.identity.sportName })}
            </h2>
            {hall.history.length === 0 ? (
              <p className="almanac-empty">{t("almanac.history.empty")}</p>
            ) : (
              <ol className="moments-wing" data-testid="almanac-history">
                {hall.history.map((entry) => (
                  <li key={entry.first}>
                    <span className="roll-year">{entry.year}</span>
                    <span>
                      {t(`hall.firsts.${entry.first}`, {
                        year: entry.year,
                        player: player(entry.playerId),
                        club: club(entry.clubId),
                        country: country(entry.countryId),
                      })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <TraditionFacts snapshot={snapshot} />
          {/* Only while the Almanac is open, so it opens on the strongest rival each time. */}
          {active && <RivalWing snapshot={snapshot} names={names} />}
        </div>
        <div className="almanac-side">
          <section className="almanac-card" aria-labelledby="almanac-ballot-heading">
            <h2 id="almanac-ballot-heading">{t("almanac.ballot.heading")}</h2>
            {hall.ballot.length === 0 ? (
              <p className="almanac-empty">{t("almanac.ballot.empty")}</p>
            ) : (
              <ul className="waiting" data-testid="hall-ballot">
                {hall.ballot.map((entry) => (
                  <li
                    key={entry.playerId}
                    className={entry.points >= hall.bar ? "clears" : undefined}
                  >
                    <strong>{player(entry.playerId)}</strong>
                    <small>
                      {t("almanac.ballot.points", {
                        club: club(entry.clubId),
                        points: entry.points,
                        bar: hall.bar,
                      })}
                    </small>
                    <small>
                      {entry.eligibleSeason > snapshot.flagship.season - 1
                        ? t("almanac.ballot.from", { ...nouns(), season: entry.eligibleSeason })
                        : t("almanac.ballot.left", { count: entry.classesLeft })}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            <p className="almanac-note">{t("almanac.ballot.note")}</p>
          </section>
          <section className="almanac-card" aria-labelledby="almanac-records-heading">
            <h2 id="almanac-records-heading">{t("almanac.records.heading")}</h2>
            <p className="record-crowd">
              {crowd
                ? t("almanac.records.crowd", {
                    crowd: crowd.crowd,
                    year: crowd.year,
                    country: country(crowd.countryId),
                  })
                : t("almanac.records.noCrowd")}
            </p>
            <h3>{t("almanac.records.scorers", { scoresNoun: nouns().scoresNoun })}</h3>
            {scorers.length === 0 ? (
              <p className="almanac-empty">{t("almanac.records.noScorers")}</p>
            ) : (
              <ol className="scorers" data-testid="almanac-scorers">
                {scorers.map((row) => (
                  <li key={row.playerId} className={row.retired ? "retired" : undefined}>
                    <span>
                      {player(row.playerId)}
                      <small>{club(row.clubId)}</small>
                    </span>
                    <b>{t("format.count", { value: row.scores })}</b>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {mostAwards.length > 0 && (
            <section className="almanac-card" aria-labelledby="almanac-awards-heading">
              <h2 id="almanac-awards-heading">
                {t("almanac.records.mostAwards", { award: awards.award })}
              </h2>
              <ol className="scorers" data-testid="almanac-most-awards">
                {mostAwards.map((row) => (
                  <li key={row.playerId}>
                    <span>
                      {player(row.playerId)}
                      <small>{club(row.clubId)}</small>
                    </span>
                    <b>{t("format.count", { value: row.awards })}</b>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="almanac-card" aria-labelledby="almanac-legacy-heading">
            <h2 id="almanac-legacy-heading">{t("almanac.legacy.heading")}</h2>
            <ul className="legacy-goals" data-testid="almanac-legacy">
              {snapshot.legacy.goals.map((goal) => (
                <li
                  key={goal.goalId}
                  className={goal.done ? "met" : undefined}
                  data-goal={goal.goalId}
                >
                  <span>
                    {t(`almanac.legacy.goals.${goal.goalId}`, {
                      rival: names.sports[snapshot.legacy.heartlandSportId] ?? "",
                    })}
                  </span>
                  <b>
                    {goal.done
                      ? t("almanac.legacy.met", { year: goal.done.year })
                      : t("almanac.legacy.progress", { have: goal.have, need: goal.need })}
                  </b>
                </li>
              ))}
            </ul>
            <p className="almanac-note">{t("almanac.legacy.note")}</p>
          </section>
          <section className="almanac-card" aria-labelledby="almanac-teams-heading">
            <h2 id="almanac-teams-heading">{t("almanac.teams.heading")}</h2>
            {snapshot.nationalTeams.length === 0 ? (
              <p className="almanac-empty">{t("almanac.teams.empty")}</p>
            ) : (
              <ol className="roll" data-testid="almanac-teams">
                {snapshot.nationalTeams.map((team) => (
                  <li key={team.countryId}>
                    <span className="roll-year">{team.rank}</span>
                    <span>
                      <button
                        type="button"
                        className="team-country"
                        onClick={() => onCountry(team.countryId)}
                      >
                        <strong>{country(team.countryId)}</strong>
                      </button>
                      <small>
                        {team.players.length === 0
                          ? t("almanac.teams.noPlayers")
                          : t("almanac.teams.players", {
                              names: team.players.map((member) =>
                                member.atFlagship
                                  ? t("almanac.teams.atFlagship", { name: member.name })
                                  : member.name,
                              ),
                            })}
                      </small>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className="almanac-note">{t("almanac.teams.note")}</p>
          </section>
          <section className="almanac-card" aria-labelledby="almanac-roll-heading">
            <h2 id="almanac-roll-heading">{t("almanac.roll.heading")}</h2>
            {roll.length === 0 ? (
              <p className="almanac-empty">{t("almanac.roll.empty")}</p>
            ) : (
              <ol className="roll" data-testid="almanac-roll">
                {roll.map((season) =>
                  season.lost ? (
                    <li key={season.season} className="roll-lost" data-testid="almanac-lost-season">
                      <span className="roll-year">{season.year}</span>
                      <span>
                        <strong>{t("almanac.roll.lost", nouns())}</strong>
                      </span>
                    </li>
                  ) : (
                    <li key={season.season}>
                      <span className="roll-year">{season.year}</span>
                      <span>
                        <strong>{club(season.championId)}</strong>
                        {season.topScorer && (
                          <small>
                            {t("almanac.roll.scorer", {
                              ...nouns({ score: season.topScorer.scores }),
                              player: player(season.topScorer.playerId),
                              count: season.topScorer.scores,
                            })}
                          </small>
                        )}
                        {season.playerOfSeason !== null && (
                          <small>
                            {t("almanac.roll.award", {
                              award: awards.award,
                              player: player(season.playerOfSeason),
                            })}
                          </small>
                        )}
                        {snapshot.playersOfYear
                          .filter((winner) => winner.season === season.season)
                          .map((winner) => (
                            <small key={winner.playerId} data-testid="almanac-player-of-year">
                              {t("almanac.roll.playerOfYear", {
                                context: winner.clubId === null ? "abroad" : undefined,
                                player: winner.name,
                                club: club(winner.clubId),
                                country: country(winner.countryId),
                              })}
                            </small>
                          ))}
                      </span>
                    </li>
                  ),
                )}
              </ol>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

/** One player's plaque: name, club, class, the facts that put them there, and their home. */
function Plaque({
  inductee,
  name,
  club,
  home,
  nouns,
  onHome,
}: {
  inductee: InducteeSnapshot;
  name: string;
  club: string;
  home: string;
  nouns: ReturnType<typeof useTermVars>;
  onHome: () => void;
}) {
  const { t } = useTranslation();
  const facts: InducteeFacts = inductee.facts;
  const stats: [string, number][] = [
    [t("almanac.stats.starSeasons"), facts.starSeasons],
    [t("almanac.stats.titles"), facts.titles],
    [t("almanac.stats.topScorer"), facts.topScorerSeasons],
    [t("almanac.stats.awards"), facts.awards],
    ...(facts.worldTitles > 0
      ? ([[t("almanac.stats.worldTitles"), facts.worldTitles]] as [string, number][])
      : []),
    [t("almanac.stats.scores", { scoresNoun: nouns().scoresNoun }), facts.scores],
  ];
  return (
    <li className="plaque" data-player={inductee.playerId}>
      <span className="plaque-class">{t("almanac.classOf", { year: inductee.year })}</span>
      <h3>{name}</h3>
      <p>{club}</p>
      <dl>
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{t("format.count", { value })}</dd>
          </div>
        ))}
      </dl>
      {facts.record && <p className="plaque-record">{t("almanac.recordHolder")}</p>}
      <button type="button" className="plaque-home" onClick={onHome}>
        {t("almanac.home", { country: home })}
      </button>
    </li>
  );
}

/** A builder's plaque (GDD v1.40): name, the league they ran and when, how it rose under them. */
function BuilderPlaque({
  builder,
  home,
  onHome,
}: {
  builder: BuilderSnapshot;
  home: string;
  onHome: () => void;
}) {
  const { t } = useTranslation();
  const { facts } = builder;
  const stats: [string, string][] = [
    [
      t("almanac.builders.rise"),
      t("almanac.builders.riseValue", {
        from: t(`league.tiers.${facts.tierOnArrival}`),
        to: t(`league.tiers.${facts.tierOnLeaving}`),
      }),
    ],
    [t("almanac.builders.promotions"), t("format.count", { value: facts.promotions })],
    [
      t("almanac.builders.hardcore"),
      t("format.multiplier", {
        value: facts.hardcoreOnLeaving / Math.max(1, facts.hardcoreOnArrival),
      }),
    ],
  ];
  return (
    <li className="plaque plaque-builder" data-director={builder.directorId}>
      <span className="plaque-class">{t("almanac.classOf", { year: builder.year })}</span>
      <h3>{builder.name}</h3>
      <p>
        {t("almanac.builders.role", { country: home, from: builder.fromYear, to: builder.toYear })}
      </p>
      <p>{t(`directors.traits.${builder.trait}.name`)}</p>
      <dl>
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="plaque-home" onClick={onHome}>
        {t("almanac.home", { country: home })}
      </button>
    </li>
  );
}

/** A Family wing plaque (GDD v1.40): a head of the founding family and what happened on their watch. */
function FamilyPlaque({ head }: { head: FamilyHeadSnapshot }) {
  const { t } = useTranslation();
  const { watch } = head;
  const top = watch.tiers.length > 0 ? Math.max(...watch.tiers) : null;
  const lines = [
    top !== null ? t("almanac.family.watch.tier", { name: t(`tiers.${top}`) }) : null,
    watch.leaguesAbroad > 0
      ? t("almanac.family.watch.leaguesAbroad", { count: watch.leaguesAbroad })
      : null,
    watch.rankOneTaken > 0
      ? t("almanac.family.watch.rankOne", { count: watch.rankOneTaken })
      : null,
    watch.rankOneLost > 0
      ? t("almanac.family.watch.rankOneLost", { count: watch.rankOneLost })
      : null,
    watch.championshipFounded ? t("almanac.family.watch.championship") : null,
    watch.won ? t("almanac.family.watch.won") : null,
  ].filter((line): line is string => line !== null);
  return (
    <li className="plaque plaque-family" data-head={head.tookOver}>
      <span className="plaque-class">{t("almanac.classOf", { year: head.toYear ?? 0 })}</span>
      <h3>{head.name}</h3>
      <p>{t("almanac.family.tenure", { from: head.fromYear, to: head.toYear ?? 0 })}</p>
      <ul className="plaque-watch">
        {(lines.length > 0 ? lines : [t("almanac.family.watch.quiet")]).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </li>
  );
}
