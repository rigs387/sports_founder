import { describe, expect, it } from "vitest";
import {
  broadcastEffects,
  checkInvariants,
  createCampaign,
  eliteCountries,
  eliteSnapshot,
  type GameState,
  type LeagueTierId,
  leagueStanding,
  legacyProgress,
  newLeague,
  PLAYER_INDEX,
  PLAYER_SPORT_ID,
  playerStandings,
  pullChance,
  settleSport,
  snapshot,
  updateElite,
  updateStandouts,
} from "../src/sim";
import { countryIndex, setupFor, world } from "./helpers";

// Elite places (GDD v1.56, build plan 2.48).

const base = createCampaign(world, setupFor(3, "brazil"));
const rules = world.config.elite;

/** Leagues at a tier with a share of each country's people as hardcore fans. */
function withLeagues(
  state: GameState,
  shares: Record<string, number>,
  tier: LeagueTierId = "professional",
): GameState {
  return {
    ...state,
    countries: state.countries.map((country, index) => {
      const share = shares[country.countryId];
      if (share === undefined) return country;
      const league = country.league ?? newLeague(world, index, state.quarter, 0, []);
      const hardcore = Math.round(share * (world.countries[index]?.population ?? 0));
      return {
        ...country,
        league: { ...league, tier },
        fans: country.fans.map((fans, i) => (i === PLAYER_INDEX ? { ...fans, hardcore } : fans)),
      };
    }),
  };
}
/** The settlement at the year's end, `years` after the campaign began. */
const settle = (state: GameState, years: number) =>
  updateElite({ ...state, quarter: 4 * years }, world, 4 * years - 1);

const NINE = ["germany", "france", "italy", "spain", "japan", "canada", "australia", "poland"];
const shares = Object.fromEntries(NINE.map((id) => [id, 0.2]));

describe("a league's standing", () => {
  it("grows with the share, with wealth, and with people only up to the cap", () => {
    const at = (id: string, share: number, w = world) => {
      const index = countryIndex(w, id);
      return leagueStanding(w, index, share * (w.countries[index]?.population ?? 0));
    };
    expect(at("germany", 0.2)).toBeCloseTo(2 * at("germany", 0.1));
    const china = world.countries[countryIndex(world, "china")];
    expect(at("china", 0.1)).toBeCloseTo(
      0.1 * Math.sqrt(rules.populationCap * (china?.incomePerPerson ?? 0)),
    );
  });
});

describe("Elite places", () => {
  it("go to the real top leagues of each rival sport at the start, never to the player", () => {
    const soccer = eliteCountries(base, "soccer");
    expect(soccer.size).toBe(rules.places);
    for (const id of ["germany", "england", "italy", "spain", "france", "brazil"])
      expect(soccer).toContain(id);
    expect(eliteCountries(base).size).toBe(0);
  });

  it("need the ladder's last step and a fifth of the strongest league's standing", () => {
    const state = withLeagues(
      withLeagues(base, { germany: 0.2, france: 0.2 }),
      {
        italy: 0.2,
      },
      "minor-pro",
    );
    const weak = withLeagues(state, { spain: 0.001 });
    expect([...eliteCountries(settle(weak, 1))].sort()).toEqual(["france", "germany"]);
  });

  it("give a holder one year's notice, then the place goes to the ninth", () => {
    const held = settle(withLeagues(base, shares), 1);
    expect(eliteCountries(held).size).toBe(rules.places);
    const last = playerStandings(held, world)
      .filter((entry) => entry.eligible)
      .at(-1)?.countryId;
    if (!last) throw new Error("no last place");

    // Two strong newcomers: the weakest holders are noticed and keep their places this year.
    const pushed = settle(withLeagues(held, { "united-states": 0.4 }), 2);
    expect(eliteCountries(pushed)).toContain(last);
    expect(eliteCountries(pushed)).not.toContain("united-states");
    expect(pushed.landmarks.at(-1)).toMatchObject({ kind: "eliteNotice", countryId: last });

    const before = pushed.countries[countryIndex(world, last)]?.fans[PLAYER_INDEX];
    const lost = settle(pushed, 3);
    expect(eliteCountries(lost)).not.toContain(last);
    expect(eliteCountries(lost)).toContain("united-states");
    const after = lost.countries[countryIndex(world, last)]?.fans[PLAYER_INDEX];
    const moved = Math.floor((before?.hardcore ?? 0) * rules.loss.hardcoreShare);
    expect(moved).toBeGreaterThan(0);
    expect(after?.hardcore).toBe((before?.hardcore ?? 0) - moved);
    expect(after?.casual).toBe((before?.casual ?? 0) + moved);

    // A noticed league that climbs back is safe again.
    const back = settle(withLeagues(pushed, { [last]: 0.6 }), 3);
    expect(back.elite.places.find((p) => p.countryId === last)).toMatchObject({ notice: false });
  });

  it("are lost at once by a league that drops a step", () => {
    const held = settle(withLeagues(base, shares), 1);
    const dropped = settle(withLeagues(held, { japan: 0.2 }, "minor-pro"), 2);
    expect(eliteCountries(dropped)).not.toContain("japan");
  });

  it("settle only when a year ends", () => {
    const state = { ...withLeagues(base, shares), quarter: 6 };
    expect(updateElite(state, world, 5)).toBe(state);
  });

  it("never pass the limit, whoever is on notice", () => {
    const ranked = Array.from({ length: 12 }, (_, i) => ({
      countryId: `c${i}`,
      value: 12 - i,
      eligible: true,
    }));
    const held = [9, 10, 11].map((i) => ({
      sportId: PLAYER_SPORT_ID,
      countryId: `c${i}`,
      sinceYear: 2026,
      notice: false,
    }));
    const settled = settleSport(PLAYER_SPORT_ID, held, ranked, world, 2030);
    expect(settled.places).toHaveLength(rules.places);
    expect(settled.won).toHaveLength(rules.places - 3);
  });
});

describe("losing a place", () => {
  it("sends the league's best player to the strongest other Elite league", () => {
    const held = updateStandouts(settle(withLeagues(base, shares), 1), world);
    const ranked = playerStandings(held, world).filter((entry) => entry.eligible);
    const last = ranked.at(-1)?.countryId ?? "";
    const best = held.standouts.players
      .filter((player) => player.countryId === last && !player.finalSeason)
      .sort((a, b) => b.skill - a.skill)[0];
    if (!best) throw new Error("no standout");
    const strong = {
      ...held,
      standouts: {
        ...held.standouts,
        players: held.standouts.players.map((p) =>
          p.id === best.id ? { ...p, skill: 99, peakSkill: 99 } : p,
        ),
      },
    };
    const lost = settle(withLeagues(strong, { [last]: 0.2 }, "minor-pro"), 2);
    const moved = lost.standouts.players.find((player) => player.id === best.id);
    expect(moved).toMatchObject({ countryId: ranked[0]?.countryId, bornIn: last });
    expect(lost.landmarks.at(-1)).toMatchObject({
      kind: "eliteLost",
      player: { name: best.name, toId: ranked[0]?.countryId },
    });
    expect(checkInvariants(lost, world).filter((p) => p.includes("standout"))).toEqual([]);
  });

  it("takes the flagship's best unbacked player, and a young one steps in", () => {
    const all = withLeagues(base, { ...shares, brazil: 0.5 });
    const held = settle({ ...all, flagship: { ...all.flagship, season: 2, offseason: true } }, 1);
    expect(eliteCountries(held)).toContain("brazil");
    const fallen = settle(withLeagues(held, { brazil: 0.5 }, "minor-pro"), 2);
    const gone = fallen.flagship.players.filter((player) => player.leftFor !== null);
    expect(gone).toHaveLength(1);
    const abroad = fallen.standouts.players.find((player) => player.name === gone[0]?.name);
    expect(abroad).toMatchObject({ countryId: gone[0]?.leftFor, bornIn: gone[0]?.countryId });
    const club = fallen.flagship.players.filter(
      (player) => player.clubId === gone[0]?.clubId && player.retiredSeason === null,
    );
    expect(club).toHaveLength(1);
  });
});

describe("the flagship", () => {
  const seat = withLeagues(base, { ...shares, brazil: 0.1 });

  it("is lifted by what the player has built, up to about half again", () => {
    const most = Object.values(rules.building).reduce((sum, part) => sum + part, 0);
    expect(most).toBeCloseTo(0.5);
    const index = countryIndex(world, "brazil");
    const built: GameState = {
      ...seat,
      countries: seat.countries.map((country, i) =>
        i === index && country.league
          ? {
              ...country,
              league: { ...country.league, venue: { ...country.league.venue, level: 5 } },
            }
          : country,
      ),
    };
    const value = (state: GameState) =>
      playerStandings(state, world).find((entry) => entry.countryId === "brazil")?.value ?? 0;
    expect(value(built)).toBeGreaterThan(value(seat));
  });

  it("with a place broadcasts further and draws players; without one it draws fewer", () => {
    const places = (countryId: string): GameState => ({
      ...seat,
      elite: { places: [{ sportId: PLAYER_SPORT_ID, countryId, sinceYear: 2030, notice: false }] },
    });
    const [held, other, none] = [places("brazil"), places("germany"), seat];
    expect(broadcastEffects(held, world).boost).toBeCloseTo(
      broadcastEffects(none, world).boost * rules.broadcast,
    );
    expect(pullChance(held, world)).toBeGreaterThan(pullChance(none, world));
    expect(pullChance(other, world)).toBeLessThan(pullChance(none, world));
  });

  it("is told where it stands, and which countries are around it", () => {
    const view = eliteSnapshot(seat, world).flagship;
    const order = playerStandings(seat, world).map((entry) => entry.countryId);
    const rank = order.indexOf("brazil") + 1;
    expect(view).toMatchObject({ held: false, rank });
    expect(view.above).toBe(order[rank - 2] ?? null);
    const shown = snapshot(seat, world);
    expect(shown.countries[countryIndex(world, "brazil")]?.elite?.rank).toBe(rank);
  });
});

it("Elite leagues on four continents are a legacy goal", () => {
  const state = settle(
    withLeagues(base, { germany: 0.2, japan: 0.2, brazil: 0.3, canada: 0.2 }),
    1,
  );
  expect(legacyProgress(state, world).find((g) => g.goalId === "eliteContinents")).toMatchObject({
    have: 4,
    need: 4,
  });
});
