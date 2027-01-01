import { type CSSProperties, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import {
  type Action,
  type ChampionshipDraw,
  type ChampionshipGroup,
  type ChampionshipMatch,
  type ChampionshipTournament,
  groupTable,
  sponsorCount,
  type TurnSnapshot,
} from "../../../sim";
import { CrestMark } from "../crests/ClubCrest";
import { countryCrest, sideColors } from "../crests/crest";
import { fateOf, primeOf, type Stage, seedOf, stageNames, stagesOf, storyOf } from "./tournament";
import "../almanac/almanac.css";
import "./tournament.css";

interface Props {
  snapshot: TurnSnapshot;
  names: Names;
  busy: boolean;
  onAction: (action: Action) => void;
  onDone: () => void;
}

/** The final is told in parts; past the last one it is over. */
const PARTS = ["start", "second", "third"] as const;

/**
 * A World Championship as it is played (GDD v1.58): full screen, a click a round. Before a round one
 * match can be put in prime time; after it come its headline and scores; the final is told in three
 * parts. Every result comes from the simulation: this screen only decides when to show it.
 */
export function TournamentScreen({ snapshot, names, busy, onAction, onDone }: Props) {
  const { t } = useTranslation();
  const { live, tournaments, founded, primeTime, tired, deliver, dealTerms } =
    snapshot.worldChampionship;
  const finished = live ? null : (tournaments.at(-1) ?? null);
  const draw = live?.draw ?? finished;
  const played = draw ? stagesOf(draw).length : 0;
  // Stages whose results have been read; a campaign loaded in mid-tournament goes on from there.
  const [read, setRead] = useState(played);
  const [started, setStarted] = useState(played > 0);
  const [pick, setPick] = useState<number | null>(null);
  const [part, setPart] = useState(1);
  if (!draw) return null;

  const country = (id: string) => names.countries[id] ?? id;
  const home = snapshot.flagship.countryId;
  const { sponsor } = draw.deals;
  const done = sponsorCount(draw);
  const all = stageNames(draw);
  const stage = stagesOf(draw)[read];
  const isFinal = finished !== null && read === all.length - 1;
  const play = (to: "round" | "final" | "result", primeTimePick: number | null) => {
    setStarted(true);
    setPick(null);
    onAction({ type: "playChampionship", to, primeTime: primeTimePick });
  };

  // Played on to the final, and the answer is still on its way.
  const waiting = live !== null && !live.finalNext && read === all.length - 1;

  const body = waiting ? null : !started ? (
    <Opening draw={draw} country={country} home={home} names={names} />
  ) : isFinal ? (
    <Final
      tournament={finished}
      part={part}
      country={country}
      tired={finished.format === "groups" ? tired : []}
      names={names}
    />
  ) : stage ? (
    <Played draw={draw} stage={stage} country={country} home={home} />
  ) : live?.finalNext ? (
    <BeforeFinal draw={draw} pair={live.next[0]} country={country} />
  ) : (
    <Choose
      draw={draw}
      next={live?.next ?? []}
      name={all[read] ?? "first"}
      pick={live?.network ?? pick}
      network={live?.network !== null}
      country={country}
      home={home}
      busy={busy}
      terms={{
        gain: primeTime.gain,
        loss: primeTime.loss * (live?.network === null ? 1 : dealTerms.networkLoss),
      }}
      onPick={setPick}
    />
  );

  const button = (id: string, label: string, onClick: () => void, main = false) => (
    <button
      type="button"
      className={main ? "action-button" : "flagship-back"}
      disabled={busy}
      data-testid={id}
      onClick={onClick}
    >
      {label}
    </button>
  );
  const toFinal = () => {
    setRead(all.length - 1);
    play("final", null);
  };
  const result = () => {
    setRead(all.length - 1);
    setPart(PARTS.length);
    play("result", null);
  };

  return (
    <section
      className="almanac-screen tournament-screen"
      aria-labelledby="tournament-title"
      data-testid="tournament-screen"
      data-stage={started ? (all[read] ?? "") : "opening"}
      data-over={isFinal && part >= PARTS.length}
    >
      <header>
        <h1 id="tournament-title">
          {t("tournament.title", {
            name: founded?.name ?? t("championship.heading"),
            year: draw.year,
          })}
        </h1>
        <span>
          {t("tournament.where", { country: country(draw.hostId), count: draw.teams.length })}
        </span>
      </header>
      <ol className="tournament-stages" aria-label={t("tournament.stagesLabel")}>
        {all.map((name, index) => (
          <li
            key={name}
            className={!started || index > read ? "" : index === read ? "is-now" : "is-past"}
            aria-current={started && index === read ? "step" : undefined}
          >
            {t(`championship.page.rounds.${name}`)}
          </li>
        ))}
      </ol>
      {sponsor && sponsor.kind !== "safe" && started && !(isFinal && part < PARTS.length) && (
        <p className="tournament-sponsor" data-testid="tournament-sponsor">
          {isFinal
            ? t(
                done >= deliver[sponsor.kind]
                  ? "tournament.sponsor.paid"
                  : "tournament.sponsor.unpaid",
                {
                  value: sponsor.cash,
                },
              )
            : t(`tournament.sponsor.${sponsor.kind}`, {
                country: country(sponsor.countryId ?? ""),
                done,
                count: deliver[sponsor.kind],
              })}
        </p>
      )}
      <div className="tournament-body">{body}</div>
      <footer>
        {!started ? (
          <>
            {button("tournament-follow", t("tournament.follow"), () => setStarted(true), true)}
            {button("tournament-result", t("tournament.onlyResult"), result)}
          </>
        ) : isFinal ? (
          part < PARTS.length ? (
            <>
              {button("tournament-part", t("tournament.playOn"), () => setPart(part + 1), true)}
              {button("tournament-end", t("tournament.showResult"), () => setPart(PARTS.length))}
            </>
          ) : (
            button("tournament-done", t("tournament.done"), onDone, true)
          )
        ) : stage ? (
          <>
            {button(
              "tournament-next",
              t(read === all.length - 2 ? "tournament.onToFinal" : "tournament.nextRound"),
              () => setRead(read + 1),
              true,
            )}
            {read < all.length - 2 && button("tournament-final", t("tournament.toFinal"), toFinal)}
          </>
        ) : live?.finalNext ? (
          <>
            {button("tournament-play", t("tournament.startFinal"), () => play("round", null), true)}
            {button("tournament-result", t("tournament.showResult"), result)}
          </>
        ) : (
          <>
            {button("tournament-play", t("tournament.playRound"), () => play("round", pick), true)}
            {button("tournament-final", t("tournament.toFinal"), toFinal)}
          </>
        )}
      </footer>
    </section>
  );
}

type Country = (id: string) => string;

function Opening({
  draw,
  country,
  home,
  names,
}: {
  draw: ChampionshipDraw;
  country: Country;
  home: string;
  names: Names;
}) {
  const { t } = useTranslation();
  const [first, second, third] = draw.teams;
  const mine = draw.teams.find((team) => team.countryId === home);
  const squad = mine?.players.map((player) => player.name) ?? [];
  return (
    <>
      <div>
        <h2>{t("tournament.opening.title", { country: country(draw.hostId) })}</h2>
        <p>
          {t("tournament.opening.favorites", {
            first: country(first?.countryId ?? ""),
            others: [second, third].flatMap((team) => (team ? [country(team.countryId)] : [])),
          })}
        </p>
        <p>
          {mine
            ? t("tournament.opening.home", { country: country(home), seed: mine.seed })
            : t("tournament.opening.homeOut", { country: names.countries[home] ?? home })}
        </p>
        {squad.length > 0 && <p>{t("championship.page.squad", { names: squad })}</p>}
        {draw.format === "groups" && <p>{t("tournament.opening.groups")}</p>}
      </div>
      <ol className="tournament-seeds">
        {draw.teams.map((team) => (
          <li key={team.countryId} className={team.countryId === home ? "is-home" : undefined}>
            <small>{team.seed}</small> {country(team.countryId)}
          </li>
        ))}
      </ol>
    </>
  );
}

function Choose({
  draw,
  next,
  name,
  pick,
  network,
  country,
  home,
  busy,
  terms,
  onPick,
}: {
  draw: ChampionshipDraw;
  next: readonly [string, string][];
  name: string;
  pick: number | null;
  /** The broadcaster picks (GDD v1.58): its choice is shown, not asked for. */
  network: boolean;
  country: Country;
  home: string;
  busy: boolean;
  terms: { gain: number; loss: number };
  onPick: (pick: number | null) => void;
}) {
  const { t } = useTranslation();
  const chosen = pick === null ? undefined : next[pick];
  const grouped = name === "groups";
  return (
    <>
      <div>
        <h2>{t(`championship.page.rounds.${name}`)}</h2>
        <p>
          {t(
            network
              ? "tournament.choose.network"
              : grouped
                ? "tournament.choose.introGroups"
                : "tournament.choose.intro",
          )}
        </p>
        <p className="tournament-good">{t("tournament.choose.gain", { share: terms.gain })}</p>
        <p className="tournament-bad">{t("tournament.choose.loss", { share: terms.loss })}</p>
        <p aria-live="polite" data-testid="tournament-pick">
          <strong>
            {chosen
              ? t("tournament.choose.chosen", { a: country(chosen[0]), b: country(chosen[1]) })
              : t("tournament.choose.none")}
          </strong>
        </p>
      </div>
      <div className="tournament-matches">
        {next.map(([a, b], index) => (
          <button
            type="button"
            key={a}
            className="tournament-match"
            aria-pressed={pick === index}
            disabled={busy || network}
            data-testid="tournament-match"
            onClick={() => onPick(pick === index ? null : index)}
          >
            {[a, b].map((id) => (
              <span key={id} className={id === home ? "is-home" : undefined}>
                <small>{seedOf(draw, id)}</small> <i>{country(id)}</i>
              </span>
            ))}
            {grouped && (
              <em>
                {t("tournament.choose.alsoInGroup", {
                  names: (draw.groups[index]?.teams.slice(2) ?? []).map(country),
                })}
              </em>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

function Played({
  draw,
  stage,
  country,
  home,
}: {
  draw: ChampionshipDraw;
  stage: Stage;
  country: Country;
  home: string;
}) {
  const { t } = useTranslation();
  const story = storyOf(draw, stage);
  const fate = fateOf(draw, stage, home);
  const prime = primeOf(draw, stage);
  const calm = stage.groups ? "calmGroups" : "calm";
  const words =
    story.kind === "calm"
      ? {}
      : {
          loser: country(story.loser),
          loserSeed: seedOf(draw, story.loser),
          ...("winner" in story && {
            winner: country(story.winner),
            winnerSeed: seedOf(draw, story.winner),
            score: story.score[0],
            against: story.score[1],
          }),
        };
  const key = story.kind === "calm" ? calm : story.kind;
  return (
    <>
      <div>
        <h2 data-testid="tournament-headline">{t(`tournament.stories.${key}.title`, words)}</h2>
        <p>{t(`tournament.stories.${key}.body`, words)}</p>
        {fate && (
          <p>
            {t(`tournament.fate.${fate.kind}`, {
              country: country(home),
              ...(fate.kind === "out" && {
                opponent: country(fate.to),
                score: fate.score[0],
                against: fate.score[1],
              }),
            })}
          </p>
        )}
        {prime ? (
          <>
            <BigScore match={prime} score={prime.score} draw={draw} country={country} />
            <PrimeTime match={prime} country={country} />
          </>
        ) : (
          <p>{t("tournament.prime.none")}</p>
        )}
      </div>
      {stage.groups ? (
        <div className="tournament-matches">
          {draw.groups.map((group) => (
            <GroupTable key={group.teams[0]} group={group} country={country} home={home} />
          ))}
        </div>
      ) : (
        <div className="tournament-matches">
          {stage.matches.map((match) => (
            <MatchCard key={match.a} match={match} draw={draw} country={country} home={home} />
          ))}
        </div>
      )}
    </>
  );
}

/** What prime time did to the two countries' casual fans. */
function PrimeTime({ match, country }: { match: ChampionshipMatch; country: Country }) {
  const { t } = useTranslation();
  const [a, b] = match.primeTime ?? [0, 0];
  const tone =
    match.kind === "oneSided" ? "tournament-bad" : match.kind === "plain" ? "" : "tournament-good";
  return (
    <p className={tone} data-testid="tournament-prime" data-kind={match.kind}>
      {t(`tournament.prime.${match.kind}`, {
        a: country(match.a),
        b: country(match.b),
        fansA: a,
        fansB: b,
      })}
    </p>
  );
}

export function MatchCard({
  match,
  draw,
  country,
  home,
}: {
  match: ChampionshipMatch;
  draw: ChampionshipDraw;
  country: Country;
  home?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className={`tournament-match${match.primeTime ? " is-prime" : ""}`}>
      {([0, 1] as const).map((side) => {
        const id = side === 0 ? match.a : match.b;
        return (
          <span
            key={id}
            className={`${id === match.winner ? "won" : "lost"}${id === home ? " is-home" : ""}`}
          >
            <small>{seedOf(draw, id)}</small> <i>{country(id)}</i>
            <b>{t("format.count", { value: match.score[side] })}</b>
          </span>
        );
      })}
      {match.kind === "upset" && <em>{t("tournament.upset")}</em>}
    </div>
  );
}

export function GroupTable({
  group,
  country,
  home,
}: {
  group: ChampionshipGroup;
  country: Country;
  home?: string;
}) {
  const { t } = useTranslation();
  return (
    <table className="tournament-group">
      <thead>
        <tr>
          <th scope="col">{t("tournament.group.team")}</th>
          <th scope="col">{t("tournament.group.won")}</th>
          <th scope="col">{t("tournament.group.difference")}</th>
        </tr>
      </thead>
      <tbody>
        {groupTable(group).map((row) => (
          <tr
            key={row.countryId}
            className={`${group.through.includes(row.countryId) ? "won" : "lost"}${row.countryId === home ? " is-home" : ""}`}
          >
            <th scope="row">{country(row.countryId)}</th>
            <td>{t("format.count", { value: row.won })}</td>
            <td>{t("tournament.group.signed", { value: row.difference })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function BigScore({
  match,
  score,
  draw,
  country,
}: {
  match: { a: string; b: string };
  score: readonly [number, number] | null;
  draw: ChampionshipDraw;
  country: Country;
}) {
  const { t } = useTranslation();
  const crests = [countryCrest(country(match.a)), countryCrest(country(match.b))] as const;
  const [a, b] = sideColors(crests[0], crests[1]);
  return (
    <div className="tournament-score" style={{ "--a": a, "--b": b } as CSSProperties}>
      {([0, 1] as const).map((side) => {
        const id = side === 0 ? match.a : match.b;
        return (
          <div key={id}>
            <CrestMark crest={crests[side]} size={52} />
            {score && <b>{t("format.count", { value: score[side] })}</b>}
            <strong>{country(id)}</strong>
            <small>{t("tournament.seeded", { seed: seedOf(draw, id) })}</small>
          </div>
        );
      })}
    </div>
  );
}

function BeforeFinal({
  draw,
  pair,
  country,
}: {
  draw: ChampionshipDraw;
  pair: [string, string] | undefined;
  country: Country;
}) {
  const { t } = useTranslation();
  if (!pair) return null;
  const [a, b] = pair;
  return (
    <>
      <div>
        <h2>{t("tournament.final.title")}</h2>
        <p>{t("tournament.final.before")}</p>
        <BigScore match={{ a, b }} score={null} draw={draw} country={country} />
      </div>
      <div>
        {[a, b].map((id) => {
          const players = draw.teams.find((team) => team.countryId === id)?.players ?? [];
          return (
            <div key={id} className="tournament-squad">
              <h3>{country(id)}</h3>
              <p>
                {players.length > 0
                  ? t("championship.page.squad", { names: players.map((player) => player.name) })
                  : t("almanac.teams.noPlayers")}
              </p>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Final({
  tournament,
  part,
  country,
  tired,
  names,
}: {
  tournament: ChampionshipTournament;
  part: number;
  country: Country;
  tired: readonly string[];
  names: Names;
}) {
  const { t } = useTranslation();
  const match = tournament.rounds.at(-1)?.[0];
  const { parts, goals } = tournament.final;
  const now = parts[part - 1];
  if (!match || !now) return null;
  const over = part >= parts.length;
  const [a, b] = now.score;
  const leader = country(a > b ? match.a : match.b);
  const title = over
    ? t("championship.page.champions", { country: country(tournament.championId) })
    : a === b
      ? t("tournament.final.level")
      : t("tournament.final.leads", { country: leader });
  // The winning score may be the one that settled a level match: the record has it in the last part.
  const told = goals.filter(
    (goal, index) =>
      goals.slice(0, index + 1).filter((g) => g.side === goal.side).length <= now.score[goal.side],
  );
  return (
    <>
      <div>
        <h2 data-testid="tournament-headline">{title}</h2>
        <BigScore match={match} score={now.score} draw={tournament} country={country} />
        <p>
          {over
            ? t("tournament.final.won", { seed: seedOf(tournament, tournament.championId) })
            : t(`tournament.final.part${part}`)}
        </p>
        {over && (
          <>
            <PrimeTime match={match} country={country} />
            <p className="tournament-good">
              {t("tournament.final.effects", {
                champion: country(tournament.championId),
                host: names.countries[tournament.hostId] ?? tournament.hostId,
              })}
            </p>
            {tired.length > 0 && (
              <p className="tournament-bad" data-testid="tournament-tired">
                {t("tournament.final.tired", { names: tired, count: tired.length })}
              </p>
            )}
          </>
        )}
      </div>
      <ol className="tournament-goals">
        {goals.length > 0
          ? told.map((goal, index) => {
              const side = country(goal.side === 0 ? match.a : match.b);
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: two scores can share a minute
                <li key={index}>
                  <b>{t("tournament.final.minute", { minute: goal.minute })}</b>
                  <span>
                    {goal.name
                      ? t("tournament.final.goal", { name: goal.name, country: side })
                      : t("tournament.final.goalUnnamed", { country: side })}
                  </span>
                </li>
              );
            })
          : parts.slice(0, part).map(({ score, leaders }, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the parts are fixed and ordered
              <li key={index}>
                <b>{t("tournament.final.score", { a: score[0], b: score[1] })}</b>
                <span>
                  {leaders.flatMap((best, side) =>
                    best
                      ? [
                          <span key={best.name}>
                            {t("tournament.final.best", {
                              name: best.name,
                              country: country(side === 0 ? match.a : match.b),
                              count: best.scores,
                            })}
                          </span>,
                        ]
                      : [],
                  )}
                </span>
              </li>
            ))}
      </ol>
    </>
  );
}
