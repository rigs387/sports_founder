import { describe, expect, it } from "vitest";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  championshipMarket,
  checkInvariants,
  createCampaign,
  type GameState,
  offerEvents,
  PLAYER_INDEX,
  reclaimAllowed,
  sportTotals,
  stepQuarter,
  tournamentEditionAt,
  tournamentsStarting,
  type World,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, withoutPlayer, world } from "./helpers";

// Rivals win ground back near #1 (GDD v1.17, tech plan 2.7): reclaim and world championships.

const soccer = world.config.rivalAI.tournaments.find((t) => t.sportId === "soccer");
const cricket = world.config.rivalAI.tournaments.find((t) => t.sportId === "cricket");

describe("world championships", () => {
  it("run on each rival's real cycle: soccer from mid-2026, cricket from late 2027", () => {
    if (!soccer || !cricket) throw new Error("Both rivals need a world championship");
    const config = world.config;
    // Quarter q is in year 2026 + ⌊q ÷ 4⌋; soccer starts in the second quarter of 2026.
    expect(tournamentEditionAt(soccer, 0, config)).toBeNull();
    expect(tournamentEditionAt(soccer, 1, config)).toBe(1);
    expect(tournamentEditionAt(soccer, 4, config)).toBe(1);
    expect(tournamentEditionAt(soccer, 5, config)).toBeNull();
    expect(tournamentEditionAt(soccer, 17, config)).toBe(17);
    expect(tournamentEditionAt(cricket, 7, config)).toBe(7);
    expect(tournamentEditionAt(cricket, 10, config)).toBe(7);
    expect(tournamentEditionAt(cricket, 11, config)).toBeNull();
    const starts = Array.from({ length: 40 }, (_, q) => q).filter((q) =>
      tournamentsStarting(q, config).some((t) => t.sportId === "soccer"),
    );
    expect(starts).toEqual([1, 17, 33]);
    expect(world.names.tournaments.soccer).toMatch(/world championship/);
  });

  it("run on the remaining rivals' cycles (GDD v1.45 topic 4), baseball's and ice hockey's 2026 editions under way at the start", () => {
    const config = world.config;
    const of = (sportId: string) => {
      const tournament = config.rivalAI.tournaments.find((t) => t.sportId === sportId);
      if (!tournament) throw new Error(`no championship for ${sportId}`);
      return tournament;
    };
    const startsOf = (sportId: string) =>
      Array.from({ length: 40 }, (_, q) => q).filter((q) =>
        tournamentsStarting(q, config).some((t) => t.sportId === sportId),
      );
    // Quarter q is in year 2026 + ⌊q ÷ 4⌋, its quarter of the year q mod 4 + 1.
    expect(startsOf("baseball")).toEqual([0, 16, 32]);
    expect(startsOf("ice-hockey")).toEqual([0, 16, 32]);
    expect(startsOf("basketball")).toEqual([6, 22, 38]);
    expect(startsOf("rugby")).toEqual([7, 23, 39]);
    expect(tournamentEditionAt(of("baseball"), 0, config)).toBe(0);
    expect(tournamentEditionAt(of("ice-hockey"), 3, config)).toBe(0);
    // None for American football or combat sports: neither has a real global pinnacle.
    expect(startsOf("american-football")).toEqual([]);
    expect(startsOf("combat-sports")).toEqual([]);
    // Full size where the championship is the sport's pinnacle, half where a league is.
    expect(
      Object.fromEntries(config.rivalAI.tournaments.map((t) => [t.sportId, t.weight])),
    ).toEqual({
      soccer: "full",
      cricket: "full",
      basketball: "half",
      baseball: "half",
      "ice-hockey": "half",
      rugby: "full",
    });
    const full = of("rugby");
    const half = of("basketball");
    expect(half.casualConversionBoost).toBeCloseTo(full.casualConversionBoost / 2, 9);
    expect(half.hardcoreConversionBoost).toBeCloseTo(full.hardcoreConversionBoost / 2, 9);
  });

  it("lift a rival above its starting level everywhere, then the ground ages away", () => {
    // No player: only the championship moves the rivals (the world rests otherwise).
    const w = withConfig(world, (config) => {
      config.dynamics.noise = 0;
    });
    let state = withoutPlayer(createCampaign(w, setupFor(1, "brazil")));
    const home = sportTotals(state, w).find((s) => s.sportId === "soccer")?.fandomScore ?? 0;
    const soccerAt = (s: GameState) =>
      (sportTotals(s, w).find((sport) => sport.sportId === "soccer")?.fandomScore ?? 0) / home;
    const trace: number[] = [];
    for (let q = 0; q < 18; q += 1) {
      state = stepQuarter(state, w);
      trace.push(soccerAt(state));
    }
    // With no player the anchor has no league, which only the invariants notice.
    expect(checkInvariants(state, w).filter((p) => !p.includes("anchor has no league"))).toEqual(
      [],
    );
    const peak = Math.max(...trace.slice(0, 6));
    // About a 1% lift of soccer's world Fandom Score at the peak.
    expect(peak).toBeGreaterThan(1.005);
    // Just before the next edition the surge has mostly aged away.
    expect(trace[15] ?? 0).toBeLessThan(peak);
    expect(
      state.landmarks
        .filter((l) => l.kind === "rivalTournament")
        .map((l) => [l.quarter, l.sportId]),
    ).toEqual([
      [1, "baseball"],
      [1, "ice-hockey"],
      [2, "soccer"],
      [7, "basketball"],
      [8, "cricket"],
      [8, "rugby"],
      [17, "baseball"],
      [17, "ice-hockey"],
      [18, "soccer"],
    ]);
  });

  const championshipCards: World = {
    ...world,
    events: {
      ...world.events,
      cards: world.events.cards.filter((c) => c.trigger === "rivalTournament"),
    },
  };

  it("are each told once, in the player's biggest market where that sport has fans", () => {
    let state = createCampaign(world, setupFor(1, "brazil"));
    // Baseball's and ice hockey's start in the first quarter, soccer's in the second.
    state = stepQuarter(stepQuarter(state, world), world);
    const offered = offerEvents(state, championshipCards, 1).events.pending;
    const told = offered.map((e) => [e.templateId, e.facts.rivalId, e.countryId]);
    // Brazil has no ice hockey fans: its card goes to the biggest market that has.
    const hockey = championshipMarket(state, "ice-hockey");
    expect(hockey).not.toBe("brazil");
    expect(told).toEqual([
      ["rival-championship-minor", "baseball", "brazil"],
      ["rival-championship-minor", "ice-hockey", hockey],
      ["rival-championship", "soccer", "brazil"],
    ]);
    const hockeyAt = state.countries.find((c) => c.countryId === hockey);
    const sport = state.sports.findIndex((s) => s.id === "ice-hockey");
    expect(
      (hockeyAt?.fans[sport]?.casual ?? 0) + (hockeyAt?.fans[sport]?.hardcore ?? 0),
    ).toBeGreaterThan(0);
    // Read again next turn, nothing is told twice.
    const again = offerEvents(
      { ...state, events: { ...state.events, landmarkCursor: state.landmarks.length } },
      championshipCards,
      1,
    ).events.pending;
    expect(again).toEqual([]);
    expect(en.events.cards["rival-championship"].body).toContain("{{tournament}}");
    expect(en.events.cards["rival-championship-minor"].body).toContain("{{tournament}}");
  });

  it("half size is a minor moment with no slot; full size needs a slot", () => {
    const minor = world.events.cards.find((c) => c.id === "rival-championship-minor");
    expect(minor).toMatchObject({ weight: "minor", noSlot: true, kind: "moment" });
    let state = createCampaign(world, setupFor(1, "brazil"));
    state = stepQuarter(stepQuarter(state, world), world);
    // Every moment slot taken: the half-size cards are still told, soccer's is not.
    const full: World = {
      ...championshipCards,
      events: {
        ...championshipCards.events,
        settings: { ...championshipCards.events.settings, maxMoments: 0 },
      },
    };
    const told = offerEvents(state, full, 1).events.pending.map((e) => e.facts.rivalId);
    expect(told).toEqual(["baseball", "ice-hockey"]);
  });

  it("with no market where the sport has fans, there is no card (the lift still runs)", () => {
    let state = createCampaign(world, setupFor(1, "brazil"));
    state = stepQuarter(state, world);
    const sport = state.sports.findIndex((s) => s.id === "baseball");
    const fanless: GameState = {
      ...state,
      countries: state.countries.map((c) => ({
        ...c,
        fans: c.fans.map((f, i) => (i === sport ? { ...f, casual: 0, hardcore: 0 } : f)),
      })),
    };
    expect(championshipMarket(fanless, "baseball")).toBeNull();
    const told = offerEvents(fanless, championshipCards, 1).events.pending.map(
      (e) => e.facts.rivalId,
    );
    expect(told).toEqual(["ice-hockey"]);
  });
});

describe("reclaim", () => {
  const argentina = countryIndex(world, "argentina");

  /** Argentina with player hardcore fans and a soccer reclaim running. */
  function reclaiming(w: World): GameState {
    const state = createCampaign(w, setupFor(2, "argentina"));
    return {
      ...state,
      countries: state.countries.map((country, i) =>
        i === argentina
          ? {
              ...country,
              fans: country.fans.map((fans, f) =>
                f === PLAYER_INDEX ? { ...fans, casual: 2_000_000, hardcore: 1_000_000 } : fans,
              ),
              countermoves: [{ kind: "reclaim", sportId: "soccer", endQuarter: 100 }],
            }
          : country,
      ),
    };
  }

  it("is allowed only near #1, where the rival was the incumbent", () => {
    const state = reclaiming(world);
    const country = {
      ...state.countries[argentina],
      countermoves: [],
    } as GameState["countries"][number];
    const min = world.config.rivalAI.countermoves.reclaim.minNearTopProgress;
    expect(reclaimAllowed(country, "soccer", world, argentina, min)).toBe(true);
    expect(reclaimAllowed(country, "soccer", world, argentina, min / 2)).toBe(false);
    expect(reclaimAllowed(state.countries[argentina] as never, "soccer", world, argentina, 1)).toBe(
      false,
    );
    // Cricket was never the incumbent in Argentina.
    expect(reclaimAllowed(country, "cricket", world, argentina, 1)).toBe(false);
  });

  it("turns the player's hardcore fans into the rival's, who stay casual about the player's sport", () => {
    // No other flows, so only reclaim moves anyone.
    const still = withConfig(world, (config) => {
      config.dynamics.player = {
        casualConversionRate: 0,
        casualChurnRate: 0,
        casualDecayRate: 0,
        hardcoreConversionRate: 0,
      };
      config.turnover.annualRate = 0;
      config.poaching.rate = 0;
      config.rivalAI.tournaments = [];
    });
    const before = reclaiming(still);
    const after = stepQuarter(before, still);
    expect(checkInvariants(after, still)).toEqual([]);
    const fans = (s: GameState, sport: number) => s.countries[argentina]?.fans[sport];
    const soccerIndex = before.sports.findIndex((s) => s.id === "soccer");
    const lost =
      (fans(before, PLAYER_INDEX)?.hardcore ?? 0) - (fans(after, PLAYER_INDEX)?.hardcore ?? 0);
    const floor = Math.ceil(
      still.config.turnover.floorShare * (still.countries[argentina]?.population ?? 0),
    );
    expect(lost).toBe(
      Math.round((1_000_000 - floor) * still.config.rivalAI.countermoves.reclaim.sharePerQuarter),
    );
    // Counted for the news of losing #1 (build plan 2.54).
    expect(after.topFight.at(-1)?.causes.find(({ id }) => id === "reclaim")).toEqual({
      id: "reclaim",
      casual: 0,
      hardcore: lost,
      countries: ["argentina"],
    });
    expect(fans(after, PLAYER_INDEX)?.casual).toBe(
      (fans(before, PLAYER_INDEX)?.casual ?? 0) + lost,
    );
    expect(
      (fans(after, soccerIndex)?.hardcore ?? 0) - (fans(before, soccerIndex)?.hardcore ?? 0),
    ).toBe(lost);
  });

  it("is told as a pressure moment where it happens", () => {
    const state = reclaiming(world);
    const told = {
      ...state,
      quarter: 4,
      landmarks: [
        ...state.landmarks,
        {
          kind: "rivalCountermove" as const,
          turn: 1,
          quarter: 1,
          countryId: "argentina",
          sportId: "soccer",
          move: "reclaim" as const,
          endQuarter: 13,
        },
      ],
    };
    const only: World = {
      ...world,
      events: {
        ...world.events,
        cards: world.events.cards.filter((c) => c.id === "rival-reclaim"),
      },
    };
    const offered = offerEvents(told, only, 1).events.pending;
    expect(offered).toHaveLength(1);
    expect(offered[0]).toMatchObject({ countryId: "argentina", facts: { rivalId: "soccer" } });
  });
});
