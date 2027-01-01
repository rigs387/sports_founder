import { describe, expect, it } from "vitest";
import { fateOf, stageNames, stagesOf, storyOf } from "../src/renderer/src/championship/tournament";
import {
  applyAction,
  type ChampionshipDeals,
  championshipFactors,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  flops,
  type GameState,
  groupTable,
  hallPoints,
  inducteeFacts,
  type LeagueTierId,
  matchesPlayed,
  nationalTeams,
  newLeague,
  PLAYER_INDEX,
  roundsWon,
  runningCostPerQuarter,
  serializeSave,
  snapshot,
  sponsorCount,
  stagingPrice,
  tiredPlayers,
  underdogs,
  type World,
  yearOfQuarter,
} from "../src/sim";
import { setupFor, withConfig, world } from "./helpers";

// The World Championship's tournament, effects and cards (GDD v1.37, tech plan 2.23 step 6).

const rules = world.config.worldChampionship;
const TIERS: LeagueTierId[] = ["professional", "minor-pro", "semi-pro", "semi-pro"];

/**
 * A campaign in its first offseason with a founded championship due after the coming season:
 * sixteen countries besides the seat have leagues (four Professional, four Minor Pro, eight
 * Semi-Pro) and casual fans, and `host` picks which seed hosts.
 */
function dueTournament(
  host: (teams: string[]) => string,
  format: "knockout" | "groups" = "knockout",
  deals: ChampionshipDeals = {
    broadcaster: { kind: "public", region: null, cash: 0 },
    sponsor: null,
  },
): { state: GameState; field: string[] } {
  let state = createCampaign(world, setupFor(7, "brazil"));
  while (!state.flagship.offseason) state = endTurn(state, world);
  let placed = 0;
  state = {
    ...state,
    countries: state.countries.map((country, index) => {
      if (country.countryId === state.flagship.countryId || placed >= 16) return country;
      const tier = TIERS[Math.floor(placed / 4)] ?? "semi-pro";
      placed += 1;
      return {
        ...country,
        fans: country.fans.map((fans, sport) =>
          sport === PLAYER_INDEX ? { ...fans, casual: 1000 } : fans,
        ),
        league: { ...newLeague(world, index, state.quarter, 0, []), tier, cash: 1e12 },
      };
    }),
  };
  const field = nationalTeams(state, world).map((team) => team.countryId);
  return {
    field,
    state: {
      ...state,
      worldChampionship: {
        ...state.worldChampionship,
        founded: {
          name: "The World Cup",
          turn: state.turn,
          year: yearOfQuarter(state.quarter, world.config),
        },
        nextSeason: state.flagship.season,
        hostId: host(field),
        size: 16,
        format,
        deals,
      },
    },
  };
}

/** Plays on until the tournament opens with the offseason (GDD v1.58). */
function playUntilOpen(state: GameState, w: World): GameState {
  let next = state;
  while (!next.worldChampionship.live) next = endTurn(next, w);
  return next;
}

const play = (
  state: GameState,
  w: World,
  to: "round" | "final" | "result",
  primeTime: number | null = null,
) => applyAction(state, w, { type: "playChampionship", to, primeTime });

const playUntilTournament = (state: GameState, w: World) =>
  play(playUntilOpen(state, w), w, "result");

describe("a World Championship tournament", () => {
  const due = dueTournament((teams) => teams[5] ?? "");
  const played = playUntilTournament(due.state, world);
  const tournament = played.worldChampionship.tournaments[0];
  if (!tournament) throw new Error("no tournament");

  it("is a seeded knockout of the sixteen strongest teams, kept whole", () => {
    expect(tournament.season).toBe(due.state.flagship.season);
    // It opens with the offseason, a turn after the flagship's champion (GDD v1.58).
    expect(played.flagship.offseason).toBe(true);
    const crowned = played.landmarks.find(
      (l) => l.kind === "seasonChampion" && l.season === tournament.season,
    );
    expect(played.turn - (crowned?.turn ?? 0)).toBe(2);
    expect(tournament.teams.map((team) => team.seed)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1),
    );
    expect(tournament.teams.map((team) => team.countryId).sort()).toEqual([...due.field].sort());
    expect(tournament.rounds.map((round) => round.length)).toEqual([8, 4, 2, 1]);
    // 1 meets 16, 2 meets 15: the top two seeds can only meet in the final.
    const seedOf = (id: string) => tournament.teams.find((t) => t.countryId === id)?.seed ?? 0;
    for (const match of tournament.rounds[0] ?? [])
      expect(seedOf(match.a) + seedOf(match.b)).toBe(17);
    expect(tournament.rounds.at(-1)?.[0]?.winner).toBe(tournament.championId);
    expect(roundsWon(tournament, tournament.championId)).toBe(4);
    expect(played.landmarks.find((l) => l.kind === "championshipPlayed")).toMatchObject({
      countryId: tournament.championId,
      season: tournament.season,
      hostId: tournament.hostId,
    });
    expect(played.worldChampionship.nextSeason).toBe(tournament.season + rules.everySeasons);
    expect(played.worldChampionship.hostId).toBeNull();
    expect(checkInvariants(played, world)).toEqual([]);
    expect(deserializeSave(serializeSave(played), world).worldChampionship).toEqual(
      played.worldChampionship,
    );
    // The same campaign plays the same tournament.
    expect(playUntilTournament(due.state, world).worldChampionship.tournaments[0]).toEqual(
      tournament,
    );
  });

  it("lifts the sport where its teams came from, more the further they went, for a year", () => {
    const lifts = played.worldChampionship.lifts;
    expect(lifts.map((lift) => lift.countryId).sort()).toEqual([...due.field].sort());
    const surprise = new Set(underdogs(tournament, world));
    for (const lift of lifts) {
      const matches = matchesPlayed(tournament, lift.countryId);
      expect(lift.casual).toBeCloseTo(
        1 +
          rules.casualPerRound * matches +
          (lift.countryId === tournament.championId ? rules.championBonus : 0) +
          (surprise.has(lift.countryId) ? rules.underdog.bonus : 0),
      );
      expect(lift.hardcore).toBe(lift.countryId === tournament.hostId ? rules.hostHardcore : 1);
      expect(lift.endQuarter).toBe(played.quarter + rules.liftQuarters);
    }
    const champion = championshipFactors(played, tournament.championId);
    expect(champion.casual).toBeGreaterThan(1 + rules.casualPerRound * 4);
    expect(championshipFactors(played, "brazil")).toEqual({ casual: 1, hardcore: 1 });
    // A year on, the lifts are gone.
    let later = played;
    while (later.quarter < played.quarter + rules.liftQuarters) later = endTurn(later, world);
    expect(later.worldChampionship.lifts).toEqual([]);
    expect(championshipFactors(later, tournament.championId)).toEqual({ casual: 1, hardcore: 1 });
  });

  it("tells the champion as a headline from the champion's country", () => {
    const view = snapshot(played, world);
    const card = view.events.find((event) => event.templateId === "championship-champion");
    expect(card?.countryId).toBe(tournament.championId);
    expect(card?.weight).toBe("headline");
    expect(card?.facts.championship).toMatchObject({
      season: tournament.season,
      number: 1,
      hostId: tournament.hostId,
      roundsWon: 4,
      rounds: 4,
      champion: true,
    });
    const final = tournament.rounds.at(-1)?.[0];
    const beaten = final?.a === tournament.championId ? final?.b : final?.a;
    expect(card?.facts.championship?.opponentId).toBe(beaten);
    // Brazil's Amateur league fields no team, so there is no seat story.
    expect(view.events.some((event) => event.templateId === "championship-seat-run")).toBe(false);
    // The page gets the whole bracket.
    expect(view.worldChampionship.tournaments).toEqual([tournament]);
  });

  it("counts a world title toward the Hall of Fame for a flagship player on the winning team", () => {
    const leader = played.flagship.players[0];
    if (!leader) throw new Error("no flagship player");
    const none = inducteeFacts(played, world, leader);
    expect(none.worldTitles).toBe(0);
    const won: GameState = {
      ...played,
      worldChampionship: {
        ...played.worldChampionship,
        tournaments: [
          {
            ...tournament,
            teams: tournament.teams.map((team) =>
              team.countryId === tournament.championId
                ? { ...team, players: [{ playerId: leader.id, name: leader.name }] }
                : team,
            ),
          },
        ],
      },
    };
    const facts = inducteeFacts(won, world, leader);
    expect(facts.worldTitles).toBe(1);
    expect(hallPoints(facts, world) - hallPoints(none, world)).toBe(
      world.config.hallOfFame.points.worldTitle,
    );
  });

  it("goes to the favorites when upsets are impossible", () => {
    const sure = withConfig(world, (config) => {
      config.worldChampionship.upsetScale = 0.001;
      config.worldChampionship.hostBonus = 0;
    });
    const result = playUntilTournament(due.state, sure).worldChampionship.tournaments[0];
    if (!result) throw new Error("no tournament");
    const seedOf = (id: string) => result.teams.find((t) => t.countryId === id)?.seed ?? 0;
    for (const match of result.rounds.flat())
      expect(seedOf(match.winner)).toBe(Math.min(seedOf(match.a), seedOf(match.b)));
    expect(seedOf(result.championId)).toBe(1);
    expect(flops(result, sure)).toEqual([]);
    expect(underdogs(result, sure)).toEqual([]);
  });

  it("makes a weak host an underdog, pays its league, and costs a flopped top seed casual fans", () => {
    // The sixteenth seed hosts and cannot lose at home: it meets the top seed first.
    const rigged = withConfig(world, (config) => {
      config.worldChampionship.upsetScale = 0.001;
      config.worldChampionship.hostBonus = 1000;
      // Every first-round loser counts as a flop, whichever seed the host draws.
      config.worldChampionship.topSeeds = 16;
    });
    const home = dueTournament((teams) => teams[15] ?? "");
    const before = home.state;
    const after = playUntilTournament(before, rigged);
    const result = after.worldChampionship.tournaments[0];
    if (!result) throw new Error("no tournament");
    const hostId = result.hostId;
    const opening = result.rounds[0]?.find((match) => match.winner === hostId);
    const top = (opening?.a === hostId ? opening?.b : opening?.a) ?? "";
    expect(result.championId).toBe(hostId);
    expect(underdogs(result, rigged)).toContain(hostId);
    expect(flops(result, rigged)).toContain(top);
    expect(flops(result, rigged)).toHaveLength(8);
    const lift = after.worldChampionship.lifts.find((entry) => entry.countryId === hostId);
    expect(lift?.casual).toBeCloseTo(
      1 +
        rigged.config.worldChampionship.casualPerRound * 4 +
        rules.championBonus +
        rules.underdog.bonus,
    );
    expect(lift?.hardcore).toBe(rules.hostHardcore);
    // Compare with the same turn unplayed.
    const unfounded: GameState = {
      ...before,
      worldChampionship: {
        ...before.worldChampionship,
        founded: null,
        nextSeason: null,
        hostId: null,
      },
    };
    let plain = unfounded;
    while (plain.turn < after.turn) plain = endTurn(plain, rigged);
    const at = (state: GameState, id: string) => {
      const index = state.countries.findIndex((country) => country.countryId === id);
      return { index, country: state.countries[index] };
    };
    const hosted = at(after, hostId);
    const unhosted = at(plain, hostId);
    const cost = runningCostPerQuarter(
      rigged,
      hosted.index,
      hosted.country?.league?.tier ?? "semi-pro",
      after.growthNodes,
    );
    expect((hosted.country?.league?.cash ?? 0) - (unhosted.country?.league?.cash ?? 0)).toBeCloseTo(
      rules.hostCashQuarters * cost,
      0,
    );
    // The fund takes its share of the host's gain, on top of it (GDD v1.44).
    expect(after.federation.last.championship).toBeCloseTo(
      rigged.config.federation.championshipShare * rules.hostCashQuarters * cost,
      0,
    );
    const casual = (state: GameState, id: string) =>
      at(state, id).country?.fans[PLAYER_INDEX]?.casual ?? 0;
    expect(casual(after, top) / casual(plain, top)).toBeCloseTo(1 - rules.flopCasualLoss, 2);
    expect(Number.isInteger(casual(after, top))).toBe(true);
    expect(checkInvariants(after, rigged)).toEqual([]);
  });
});

describe("playing a World Championship round by round (GDD v1.58)", () => {
  const due = dueTournament((teams) => teams[5] ?? "");
  const open = playUntilOpen(due.state, world);
  const casualOf = (state: GameState, id: string) =>
    state.countries.find((country) => country.countryId === id)?.fans[PLAYER_INDEX]?.casual ?? 0;

  it("gives the same results however it is played, and whatever is in prime time", () => {
    const whole = play(open, world, "result").worldChampionship.tournaments[0];
    let stepped = open;
    for (let round = 0; round < 3; round += 1) {
      expect(stepped.worldChampionship.live?.draw.rounds).toHaveLength(round);
      stepped = play(stepped, world, "round", 0);
      expect(checkInvariants(stepped, world)).toEqual([]);
      expect(deserializeSave(serializeSave(stepped), world).worldChampionship).toEqual(
        stepped.worldChampionship,
      );
    }
    expect(snapshot(stepped, world).worldChampionship.live?.finalNext).toBe(true);
    const told = play(stepped, world, "round").worldChampionship.tournaments[0];
    const results = (t: typeof whole) =>
      t?.rounds.map((round) => round.map(({ primeTime: _, ...match }) => match));
    expect(results(told)).toEqual(results(whole));
    expect(told?.final).toEqual(whole?.final);
    // The final is always in prime time; nothing else is unless picked.
    expect(whole?.rounds.flat().filter((match) => match.primeTime !== null)).toHaveLength(1);
    expect(told?.rounds.flat().filter((match) => match.primeTime !== null)).toHaveLength(4);
    const score = whole?.rounds.at(-1)?.[0]?.score;
    expect(whole?.final.parts.at(-1)?.score).toEqual(score);
    // "To the final" stops before it, and a turn ended early plays what is left.
    const before = play(open, world, "final");
    expect(before.worldChampionship.live?.draw.rounds).toHaveLength(3);
    const ended = endTurn(before, world);
    expect(ended.worldChampionship.live).toBeNull();
    expect(results(ended.worldChampionship.tournaments[0])).toEqual(results(whole));
  });

  it("wins fans with a close match or an upset in prime time, and loses them with a one-sided one", () => {
    const { gain, loss } = rules.primeTime;
    const seen = new Set<string>();
    const count = snapshot(open, world).worldChampionship.live?.next.length ?? 0;
    for (let pick = 0; pick < count; pick += 1) {
      const after = play(open, world, "round", pick);
      const match = after.worldChampionship.live?.draw.rounds[0]?.[pick];
      if (!match?.primeTime) throw new Error("the match was not in prime time");
      seen.add(match.kind);
      const share = { close: gain, upset: gain, plain: 0, oneSided: -loss }[match.kind];
      for (const [side, id] of [match.a, match.b].entries()) {
        const change = casualOf(after, id) - casualOf(open, id);
        expect(change).toBe(match.primeTime[side]);
        expect(change).toBe(Math.round(casualOf(open, id) * share));
      }
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(() => play(open, world, "round", count)).toThrow(/prime time/);
    expect(() => play(due.state, world, "round")).toThrow(/no World Championship/);
  });

  it("can start with groups of four, which cost more and tire the flagship's players", () => {
    const grouped = dueTournament((teams) => teams[5] ?? "", "groups");
    const opened = playUntilOpen(grouped.state, world);
    const first = play(opened, world, "round", 1);
    const groups = first.worldChampionship.live?.draw.groups ?? [];
    expect(groups).toHaveLength(4);
    for (const group of groups) {
      expect(group.matches).toHaveLength(6);
      expect(group.through).toEqual(
        groupTable(group)
          .slice(0, 2)
          .map((row) => row.countryId),
      );
    }
    expect(groups.flatMap((g) => g.matches).filter((m) => m.primeTime)).toHaveLength(1);
    const next = snapshot(first, world).worldChampionship.live?.next ?? [];
    // Each group winner meets another group's runner-up.
    for (const [a, b] of next) {
      expect(groups.some((group) => group.through[0] === a)).toBe(true);
      expect(groups.some((group) => group.through[1] === b && group.through[0] !== a)).toBe(true);
    }
    const done = play(first, world, "result");
    const tournament = done.worldChampionship.tournaments[0];
    if (!tournament) throw new Error("no tournament");
    expect(tournament.rounds.map((round) => round.length)).toEqual([4, 2, 1]);
    expect(matchesPlayed(tournament, tournament.championId)).toBe(6);
    expect(checkInvariants(done, world)).toEqual([]);
    const called = tournament.teams.flatMap((team) => team.players.map((p) => p.playerId));
    expect(tiredPlayers(done, tournament.season + 1)).toEqual(called);
    expect(tiredPlayers(done, tournament.season + 2)).toEqual([]);
    expect(tiredPlayers(play(open, world, "result"), tournament.season + 1)).toEqual([]);
    // Tired players score less the season after; with no form at all, nothing.
    const scored = (tiredForm: number) => {
      const w = withConfig(world, (config) => {
        config.worldChampionship.groups.tiredForm = tiredForm;
      });
      // The flagship's own leading players were all called up.
      const players = done.flagship.players
        .filter((player) => player.retiredSeason === null)
        .map(({ id, name }) => ({ playerId: id, name }));
      const teams = tournament.teams.map((team, i) => (i === 0 ? { ...team, players } : team));
      let state: GameState = {
        ...done,
        worldChampionship: {
          ...done.worldChampionship,
          tournaments: [{ ...tournament, teams }],
        },
      };
      const ids = players.map((player) => player.playerId);
      for (let turn = 0; turn < 2; turn += 1) state = endTurn(state, w);
      return (state.flagship.tallies ?? [])
        .filter((tally) => ids.includes(tally.playerId))
        .reduce((sum, tally) => sum + tally.scores, 0);
    };
    expect(scored(0)).toBe(0);
    expect(scored(1)).toBeGreaterThan(0);
    const price = (format: "knockout" | "groups") =>
      stagingPrice(opened, world, 16, nationalTeams(opened, world), format);
    expect(price("groups")).toBeCloseTo(rules.groups.bill * price("knockout"));
  });
});

describe("a tournament's stories on its screen (GDD v1.58)", () => {
  it("names every stage and leads with the favorites out, else the biggest upset", () => {
    const due = dueTournament((teams) => teams[5] ?? "", "groups");
    const done = play(playUntilOpen(due.state, world), world, "result");
    const draw = done.worldChampionship.tournaments[0];
    if (!draw) throw new Error("no tournament");
    expect(stageNames(draw)).toEqual(["groups", "quarter", "semi", "final"]);
    expect(stagesOf(draw)).toHaveLength(4);
    const [a, b, c, d] = draw.teams.map((team) => team.countryId) as [
      string,
      string,
      string,
      string,
    ];
    const match = (x: string, y: string, score: [number, number], kind: "upset" | "plain") => ({
      a: x,
      b: y,
      winner: score[0] > score[1] ? x : y,
      score,
      kind,
      primeTime: null,
    });
    const stage = (...matches: ReturnType<typeof match>[]) => ({ matches, groups: false });
    expect(
      storyOf(draw, stage(match(b, d, [1, 3], "upset"), match(a, c, [0, 2], "plain"))),
    ).toEqual({ kind: "favoriteOut", winner: c, loser: a, score: [2, 0] });
    expect(
      storyOf(draw, stage(match(b, d, [1, 3], "upset"), match(a, c, [2, 0], "plain"))),
    ).toEqual({ kind: "upset", winner: d, loser: b, score: [3, 1] });
    expect(storyOf(draw, stage(match(a, c, [2, 0], "plain")))).toEqual({ kind: "calm" });
    expect(fateOf(draw, stage(match(a, c, [2, 0], "plain")), c)).toMatchObject({
      kind: "out",
      to: a,
    });
  });
});

describe("a World Championship's deals (GDD v1.58)", () => {
  const first = (teams: string[]) => teams[5] ?? "";
  const played = (deals: ChampionshipDeals) => {
    const open = playUntilOpen(dueTournament(first, "knockout", deals).state, world);
    return { open, done: play(open, world, "result") };
  };
  const none = { kind: "public" as const, region: null, cash: 0 };
  const lifts = (state: GameState) => state.worldChampionship.lifts;

  it("carries casual gains as far as the broadcaster reaches", () => {
    const { reach } = rules.deals;
    const full = lifts(played({ broadcaster: none, sponsor: null }).done);
    const pay = lifts(played({ broadcaster: { ...none, kind: "pay" }, sponsor: null }).done);
    const continent = (id: string) => world.countries.find((c) => c.id === id)?.continent ?? "";
    const region = continent(full[0]?.countryId ?? "");
    const regional = lifts(
      played({ broadcaster: { kind: "regional", region, cash: 0 }, sponsor: null }).done,
    );
    for (const [i, lift] of full.entries()) {
      expect((pay[i]?.casual ?? 0) - 1).toBeCloseTo((lift.casual - 1) * reach.pay);
      expect(pay[i]?.hardcore).toBe(lift.hardcore);
      const far = continent(lift.countryId) === region ? reach.region : reach.elsewhere;
      expect((regional[i]?.casual ?? 0) - 1).toBeCloseTo((lift.casual - 1) * far);
    }
  });

  it("lets the network pick prime time, and pays a sponsor only for what was delivered", () => {
    const network = { ...none, kind: "network" as const };
    const { open, done } = played({ broadcaster: network, sponsor: null });
    expect(() => play(open, world, "round", 0)).toThrow(/network/);
    const rounds = done.worldChampionship.tournaments[0]?.rounds ?? [];
    for (const round of rounds) expect(round.filter((m) => m.primeTime)).toHaveLength(1);

    const fund = (kind: "screen" | "drama", countryId: string | null) => {
      const { done: paid } = played({
        broadcaster: network,
        sponsor: { kind, countryId, cash: 1000 },
      });
      const tournament = paid.worldChampionship.tournaments[0];
      if (!tournament) throw new Error("no tournament");
      const delivered = sponsorCount(tournament) >= rules.deals.deliver[kind];
      expect(paid.federation.cash - done.federation.cash).toBeCloseTo(delivered ? 1000 : 0);
      return delivered;
    };
    const shown = rounds.flatMap((round) => round.filter((m) => m.primeTime));
    const often = shown.flatMap((m) => [m.a, m.b]);
    const twice = often.find((id) => often.filter((other) => other === id).length >= 2);
    const never = open.worldChampionship.live?.draw.teams.find((t) => !often.includes(t.countryId));
    expect(fund("screen", twice ?? null)).toBe(true);
    expect(fund("screen", never?.countryId ?? null)).toBe(false);
  });
});
