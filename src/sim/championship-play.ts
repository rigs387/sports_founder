import { yearOfQuarter } from "./calendar";
import { casualReach, lossReach, networkPick, sponsorOwes } from "./championship-deals";
import { payFederation } from "./federation";
import { rollScore, scoringRate } from "./flagship";
import { runningCostPerQuarter } from "./leagues";
import { type NationalTeam, nationalTeams } from "./national-teams";
import { landmarks } from "./records";
import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import {
  type ChampionshipDeals,
  type ChampionshipDraw,
  type ChampionshipFinal,
  type ChampionshipFormat,
  type ChampionshipGroup,
  type ChampionshipLift,
  type ChampionshipMatch,
  type ChampionshipTournament,
  type GameState,
  type LiveChampionship,
  PLAYER_INDEX,
  type World,
} from "./types";

// A World Championship being played (GDD v1.37, v1.58). It opens with the offseason and is played a
// round at a time by `playChampionship`: a straight knockout, or groups of four first. Each round
// the player may put one match in prime time; the final always is. What is left when the turn ends
// is played then. Who wins depends only on the championship's own random stream and the teams'
// strengths, never on how the rounds are clicked through or on the prime-time picks.

/** How far a round of play goes: one round, everything up to the final, or the whole tournament. */
export type PlayTo = "round" | "final" | "result";

const GROUP_TEAMS = 4;
/** The opening match of a group: its two best teams. The one a group can put in prime time. */
const GROUP_PAIRS = [
  [0, 1],
  [2, 3],
  [0, 2],
  [1, 3],
  [0, 3],
  [1, 2],
] as const;
/** The final is told in this many parts. */
const FINAL_PARTS = 3;

/** The sizes a tournament can take, largest first: those configured that enough teams fill. */
export function fieldSizes(teams: number, world: World): number[] {
  const sizes = world.config.worldChampionship.fieldSizes
    .filter((size) => size <= teams)
    .sort((a, b) => b - a);
  if (sizes.length > 0) return sizes;
  return teams >= 2 ? [2 ** Math.floor(Math.log2(teams))] : [];
}

/** Whether a size can start with groups. */
export function formatFits(size: number, format: ChampionshipFormat, world: World): boolean {
  return format === "knockout" || world.config.worldChampionship.groups.sizes.includes(size);
}

/** Seed positions for a knockout of `size` (a power of two): 1 meets the last, and so on. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((seed) => [seed, 2 * order.length + 1 - seed]);
  return order;
}

/**
 * The field (GDD v1.37): the strongest teams that fill the size paid for, or the largest one that
 * can still be fielded; the host always enters, in the weakest place.
 */
function drawField(state: GameState, world: World, hostId: string): NationalTeam[] {
  const all = nationalTeams(state, world, hostId);
  const paid = state.worldChampionship.size ?? Number.POSITIVE_INFINITY;
  const size = fieldSizes(Math.min(all.length, paid), world)[0] ?? 0;
  const field = all.slice(0, size);
  const host = all.find((team) => team.countryId === hostId);
  if (size > 0 && host && !field.includes(host)) field[size - 1] = host;
  return field;
}

/** Groups of four, one team from each quarter of the seeds, dealt back and forth. */
function drawGroups(teams: readonly string[]): ChampionshipGroup[] {
  const count = teams.length / GROUP_TEAMS;
  return Array.from({ length: count }, (_, group) => ({
    teams: Array.from(
      { length: GROUP_TEAMS },
      (_, pot) => teams[pot * count + (pot % 2 === 0 ? group : count - 1 - group)] ?? "",
    ),
    matches: [],
    through: [],
  }));
}

/** The tournament due after `season` begins: its field is drawn and its groups, if it has them. */
export function openChampionship(state: GameState, world: World, season: number): GameState {
  const { hostId, format, deals } = state.worldChampionship;
  if (hostId === null || deals === null) return state;
  const field = drawField(state, world, hostId);
  if (field.length < 2) return state;
  const fits = format !== null && formatFits(field.length, format, world) ? format : "knockout";
  const ids = field.map((team) => team.countryId);
  const live: LiveChampionship = {
    draw: {
      season,
      year: yearOfQuarter(state.quarter, world.config),
      hostId,
      format: fits,
      deals,
      teams: field.map((team, index) => ({
        countryId: team.countryId,
        seed: index + 1,
        players: team.players.map(({ playerId, name }) => ({ playerId, name })),
      })),
      groups: fits === "groups" ? drawGroups(ids) : [],
      rounds: [],
    },
    strengths: field.map((team) => team.strength),
  };
  return { ...state, worldChampionship: { ...state.worldChampionship, live } };
}

const groupsPlayed = (draw: ChampionshipDraw) =>
  draw.groups.every((group) => group.matches.length > 0);

/** The knockout's next pairs, in bracket order; empty while groups are to be played, or at the end. */
function knockoutPairs(draw: ChampionshipDraw): [string, string][] {
  const last = draw.rounds.at(-1);
  let alive: string[];
  if (last) alive = last.length > 1 ? last.map((match) => match.winner) : [];
  else if (draw.groups.length > 0) {
    // Group winners meet runners-up, and two teams of one group can only meet again in the final.
    const order = seedOrder(draw.groups.length).map((group) => draw.groups[group - 1]);
    alive = order.flatMap((group, i) => [
      group?.through[0] ?? "",
      order[(i + order.length / 2) % order.length]?.through[1] ?? "",
    ]);
  } else alive = seedOrder(draw.teams.length).map((seed) => draw.teams[seed - 1]?.countryId ?? "");
  return Array.from({ length: Math.floor(alive.length / 2) }, (_, i) => [
    alive[2 * i] ?? "",
    alive[2 * i + 1] ?? "",
  ]);
}

/** The matches the player can put in prime time next: a round's, or each group's biggest. */
export function nextMatches(draw: ChampionshipDraw): [string, string][] {
  return groupsPlayed(draw)
    ? knockoutPairs(draw)
    : draw.groups.map((group) => [group.teams[0] ?? "", group.teams[1] ?? ""]);
}

/** Whether only the final is left to play. */
export const finalNext = (draw: ChampionshipDraw) =>
  groupsPlayed(draw) && nextMatches(draw).length === 1;

/** Plays a match: the odds of the strength gap say who wins, the sport's scoring rule the score. */
function playMatch(
  state: GameState,
  world: World,
  live: LiveChampionship,
  rng: Rng,
  a: string,
  b: string,
): ChampionshipMatch {
  const { upsetScale, hostBonus, scoreEdge, primeTime } = world.config.worldChampionship;
  const { teams, hostId } = live.draw;
  const seed = (id: string) => teams.find((team) => team.countryId === id)?.seed ?? 1;
  const strength = (id: string) =>
    (live.strengths[seed(id) - 1] ?? 0) + (id === hostId ? hostBonus : 0);
  const gap = strength(a) - strength(b);
  const winsA = nextFloat(rng) < 1 / (1 + 10 ** (-gap / upsetScale));
  const { scoring } = state.flagship;
  const chances = world.config.flagship.match.chances[scoring];
  // No side is at home: the two rates are read from both ends and averaged.
  const rate = (edge: number) =>
    (scoringRate(edge, 0, true, scoring, world) + scoringRate(edge, 0, false, scoring, world)) / 2;
  const rolled = [
    rollScore(rng, rate(scoreEdge * gap), chances),
    rollScore(rng, rate(-scoreEdge * gap), chances),
  ];
  // The winner takes the larger score; level scores are settled by one more.
  const low = Math.min(...rolled);
  const high = Math.max(Math.max(...rolled), low + 1);
  const winner = winsA ? a : b;
  const loser = winsA ? b : a;
  const upset = seed(winner) - seed(loser) >= primeTime.upsetSeedShare * teams.length;
  const margin = high - low;
  return {
    a,
    b,
    winner,
    score: winsA ? [high, low] : [low, high],
    kind: upset
      ? "upset"
      : margin <= primeTime.close[scoring].margin && low >= primeTime.close[scoring].loser
        ? "close"
        : margin >= primeTime.oneSided[scoring]
          ? "oneSided"
          : "plain",
    primeTime: null,
  };
}

/**
 * Prime time (GDD v1.58): a close match or an upset wins casual fans in both countries, a one-sided
 * one loses some in both. Returns the match with what it did to each side's fans.
 */
function inPrimeTime(
  state: GameState,
  world: World,
  match: ChampionshipMatch,
  deals: ChampionshipDeals,
): { state: GameState; match: ChampionshipMatch } {
  const { gain, loss } = world.config.worldChampionship.primeTime;
  const share = match.kind === "oneSided" ? -loss : match.kind === "plain" ? 0 : gain;
  const changes: [number, number] = [0, 0];
  const countries = state.countries.map((country, index) => {
    const side = country.countryId === match.a ? 0 : country.countryId === match.b ? 1 : null;
    if (side === null) return country;
    return {
      ...country,
      fans: country.fans.map((fans, sport) => {
        if (sport !== PLAYER_INDEX) return fans;
        const room = (world.countries[index]?.population ?? 0) - fans.casual - fans.hardcore;
        // The broadcaster carries what is won; the network's own picks lose more.
        const reach =
          share > 0 ? casualReach(world, deals, country.countryId) : lossReach(world, deals);
        const change = Math.min(Math.max(0, room), Math.round(fans.casual * share * reach));
        changes[side] = change;
        return { ...fans, casual: fans.casual + change };
      }),
    };
  });
  return { state: { ...state, countries }, match: { ...match, primeTime: changes } };
}

/** How the final's score came about: the score after each part, and who scored. */
function tellFinal(
  state: GameState,
  world: World,
  draw: ChampionshipDraw,
  match: ChampionshipMatch,
  rng: Rng,
): ChampionshipFinal {
  const { leaderShare, minutes } = world.config.worldChampionship.final;
  const scores = match.score.flatMap((count, side) => {
    const players =
      draw.teams.find((team) => team.countryId === (side === 0 ? match.a : match.b))?.players ?? [];
    return Array.from({ length: count }, () => {
      const at = nextFloat(rng);
      const named = nextFloat(rng) < leaderShare && players.length > 0;
      const player = named ? players[Math.floor(nextFloat(rng) * players.length)] : undefined;
      return { side: side as 0 | 1, at, name: player?.name ?? null };
    });
  });
  const parts = Array.from({ length: FINAL_PARTS }, (_, part) => {
    const until = scores.filter((score) => score.at < (part + 1) / FINAL_PARTS);
    const of = (side: number) => until.filter((score) => score.side === side);
    /** Each side's best scorer so far. */
    const best = (side: number) => {
      const tally = new Map<string, number>();
      for (const { name } of of(side)) if (name) tally.set(name, (tally.get(name) ?? 0) + 1);
      const top = [...tally].sort((x, y) => y[1] - x[1])[0];
      return top ? { name: top[0], scores: top[1] } : null;
    };
    return {
      score: [of(0).length, of(1).length] as [number, number],
      leaders: [best(0), best(1)] as ChampionshipFinal["parts"][number]["leaders"],
    };
  });
  return {
    parts,
    // A sport with few scores tells each one.
    goals:
      state.flagship.scoring === "low"
        ? scores
            .sort((x, y) => x.at - y.at)
            .map(({ side, at, name }) => ({ side, minute: 1 + Math.floor(at * minutes), name }))
        : [],
  };
}

/** A group's table: matches won, then the difference in scores, then the seed. */
export function groupTable(
  group: ChampionshipGroup,
): { countryId: string; won: number; difference: number }[] {
  return group.teams
    .map((countryId) => {
      const row = { countryId, won: 0, difference: 0 };
      for (const match of group.matches) {
        const side = match.a === countryId ? 0 : match.b === countryId ? 1 : null;
        if (side === null) continue;
        if (match.winner === countryId) row.won += 1;
        row.difference += match.score[side] - match.score[(1 - side) as 0 | 1];
      }
      return row;
    })
    .sort((x, y) => y.won - x.won || y.difference - x.difference);
}

/**
 * Plays the next round, or all the groups, with one of `nextMatches` in prime time or none. A network
 * that bought the say picks it itself.
 */
function playRound(state: GameState, world: World, asked: number | null): GameState {
  const live = state.worldChampionship.live;
  if (!live) return state;
  const pick =
    live.draw.deals.broadcaster.kind === "network"
      ? networkPick(world, nextMatches(live.draw))
      : asked;
  const rng = restoreRng(state.worldChampionship.rng);
  const { draw } = live;
  let next = state;
  const play = (a: string, b: string, shown: boolean) => {
    const match = playMatch(state, world, live, rng, a, b);
    if (!shown) return match;
    const told = inPrimeTime(next, world, match, draw.deals);
    next = told.state;
    return told.match;
  };
  let played: ChampionshipDraw;
  let final: ChampionshipFinal | null = null;
  if (!groupsPlayed(draw)) {
    const groups = draw.groups.map((group, index) => {
      const matches = GROUP_PAIRS.map(([a, b], i) =>
        play(group.teams[a] ?? "", group.teams[b] ?? "", i === 0 && index === pick),
      );
      const table = groupTable({ ...group, matches });
      return { ...group, matches, through: table.slice(0, 2).map((row) => row.countryId) };
    });
    played = { ...draw, groups };
  } else {
    const isFinal = finalNext(draw);
    const round = knockoutPairs(draw).map(([a, b], i) => play(a, b, isFinal || i === pick));
    played = { ...draw, rounds: [...draw.rounds, round] };
    const last = round[0];
    if (isFinal && last) final = tellFinal(state, world, played, last, rng);
  }
  next = {
    ...next,
    worldChampionship: {
      ...next.worldChampionship,
      rng: saveRng(rng),
      live: { ...live, draw: played },
    },
  };
  const championId = played.rounds.at(-1)?.[0]?.winner;
  return final && championId ? conclude(next, world, { ...played, final, championId }) : next;
}

/** Plays on: a round, up to the final, or to the end. Only the round played next has a pick. */
export function playChampionship(
  state: GameState,
  world: World,
  to: PlayTo,
  pick: number | null = null,
): GameState {
  let next = state;
  let chosen = pick;
  while (next.worldChampionship.live) {
    if (to === "final" && finalNext(next.worldChampionship.live.draw)) break;
    next = playRound(next, world, chosen);
    chosen = null;
    if (to === "round") break;
  }
  return next;
}

/** Why the tournament cannot be played on so, or null when it can. */
export function playBlocker(
  state: GameState,
  pick: number | null,
): "none" | "match" | "network" | null {
  const live = state.worldChampionship.live;
  if (!live) return "none";
  if (pick !== null && live.draw.deals.broadcaster.kind === "network") return "network";
  return pick === null || (Number.isInteger(pick) && nextMatches(live.draw)[pick]) ? null : "match";
}

/** How many knockout matches a team won in a tournament. */
export function roundsWon(tournament: ChampionshipDraw, countryId: string): number {
  return tournament.rounds.filter((round) => round.some((match) => match.winner === countryId))
    .length;
}

/** How many matches a team played, its group's included. */
export function matchesPlayed(tournament: ChampionshipDraw, countryId: string): number {
  return [...tournament.groups.map((group) => group.matches), ...tournament.rounds]
    .flat()
    .filter((match) => match.a === countryId || match.b === countryId).length;
}

/** Whether a team went out in the groups. */
export function outInGroups(tournament: ChampionshipDraw, countryId: string): boolean {
  return (
    tournament.groups.length > 0 &&
    !tournament.groups.some((group) => group.through.includes(countryId))
  );
}

/** The teams whose run was an underdog's: seeded in the bottom of the field, in the last four. */
export function underdogs(tournament: ChampionshipTournament, world: World): string[] {
  const { seedShare } = world.config.worldChampionship.underdog;
  const lastFour = Math.max(0, tournament.rounds.length - 2);
  return tournament.teams
    .filter(
      (team) =>
        team.seed > tournament.teams.length * seedShare &&
        !outInGroups(tournament, team.countryId) &&
        roundsWon(tournament, team.countryId) >= lastFour,
    )
    .map((team) => team.countryId);
}

/** The top seeds out at once: in the first round of a knockout, or in the groups. */
export function flops(tournament: ChampionshipTournament, world: World): string[] {
  return tournament.teams
    .filter(
      ({ seed, countryId }) =>
        seed <= world.config.worldChampionship.topSeeds &&
        (tournament.groups.length > 0
          ? outInGroups(tournament, countryId)
          : roundsWon(tournament, countryId) === 0),
    )
    .map((team) => team.countryId);
}

/**
 * The tournament goes on record and lands what it does (GDD v1.37, sizes v1.58): a casual lift for a
 * year where each team came from, larger the more it played; the host's hardcore lift and league
 * cash; and a top seed out at once costs casual fans at home.
 */
function conclude(state: GameState, world: World, tournament: ChampionshipTournament): GameState {
  const championship = state.worldChampionship;
  const rules = world.config.worldChampionship;
  const { hostId, championId } = tournament;
  const surprise = new Set(underdogs(tournament, world));
  const lifts: ChampionshipLift[] = tournament.teams.map((team) => ({
    countryId: team.countryId,
    casual:
      1 +
      casualReach(world, tournament.deals, team.countryId) *
        (rules.casualPerRound * matchesPlayed(tournament, team.countryId) +
          (team.countryId === championId ? rules.championBonus : 0) +
          (surprise.has(team.countryId) ? rules.underdog.bonus : 0)),
    hardcore: team.countryId === hostId ? rules.hostHardcore : 1,
    endQuarter: state.quarter + rules.liftQuarters,
  }));
  const flopped = new Set(flops(tournament, world));
  let hostGain = 0;
  const countries = state.countries.map((country, index) => {
    let next = country;
    if (flopped.has(country.countryId))
      next = {
        ...next,
        fans: next.fans.map((fans, sport) =>
          sport === PLAYER_INDEX
            ? { ...fans, casual: fans.casual - Math.round(fans.casual * rules.flopCasualLoss) }
            : fans,
        ),
      };
    if (country.countryId === hostId && next.league) {
      hostGain =
        rules.hostCashQuarters * runningCostPerQuarter(world, index, next.league.tier, state);
      next = { ...next, league: { ...next.league, cash: next.league.cash + hostGain } };
    }
    return next;
  });
  return {
    ...state,
    countries,
    // The fund's share of the tournament (GDD v1.44), on top of the host's gain, and its sponsor.
    federation: payFederation(
      state.federation,
      "championship",
      world.config.federation.championshipShare * hostGain + sponsorOwes(tournament, world),
    ),
    worldChampionship: {
      ...championship,
      live: null,
      tournaments: [...championship.tournaments, tournament],
      lifts: [...championship.lifts, ...lifts],
    },
    landmarks: [
      ...state.landmarks,
      landmarks.championshipPlayed(
        state.turn,
        state.quarter,
        championId,
        tournament.season,
        hostId,
      ),
    ],
  };
}

/**
 * The players a tournament with groups sent back tired for the flagship season after it (GDD
 * v1.58). Called from the match engine, so it reads only the record.
 */
export function tiredPlayers(
  state: Pick<GameState, "worldChampionship">,
  season: number,
): number[] {
  const last = state.worldChampionship.tournaments.at(-1);
  if (!last || last.format !== "groups" || last.season !== season - 1) return [];
  return last.teams.flatMap((team) => team.players.map((player) => player.playerId));
}

/** What past tournaments do to the player's conversion in a country now. */
export function championshipFactors(
  state: Pick<GameState, "worldChampionship" | "quarter">,
  countryId: string,
): { casual: number; hardcore: number } {
  const factors = { casual: 1, hardcore: 1 };
  for (const lift of state.worldChampionship.lifts) {
    if (lift.countryId !== countryId || lift.endQuarter <= state.quarter) continue;
    factors.casual *= lift.casual;
    factors.hardcore *= lift.hardcore;
  }
  return factors;
}

/** Every way a tournament, finished or not, is invalid. */
export function drawProblems(draw: ChampionshipDraw): string[] {
  const problems: string[] = [];
  const name = `championship tournament of season ${draw.season}`;
  const field = new Set(draw.teams.map((team) => team.countryId));
  if (field.size !== draw.teams.length || !field.has(draw.hostId))
    problems.push(`${name} has a bad field`);
  if ((draw.format === "groups") !== draw.groups.length > 0)
    problems.push(`${name} does not match its format`);
  const entered = draw.groups.flatMap((group) => group.teams);
  if (entered.length > 0 && new Set(entered).size !== field.size)
    problems.push(`${name} has bad groups`);
  for (const group of draw.groups)
    if (
      group.matches.length > 0 !== (group.through.length === 2) ||
      group.through.some((id) => !group.teams.includes(id))
    )
      problems.push(`${name} has a bad group`);
  let alive = draw.groups.length > 0 ? draw.groups.length * 2 : draw.teams.length;
  for (const round of draw.rounds) {
    if (round.length * 2 !== alive) problems.push(`${name} has a bad round`);
    alive = round.length;
  }
  for (const match of [...draw.groups.map((group) => group.matches), ...draw.rounds].flat()) {
    const [a, b] = match.score;
    if (
      !field.has(match.a) ||
      !field.has(match.b) ||
      a === b ||
      match.winner !== (a > b ? match.a : match.b)
    )
      problems.push(`${name} has a bad match`);
  }
  return problems;
}
