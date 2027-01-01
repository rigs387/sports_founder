import { describe, expect, it } from "vitest";
import { builder } from "../src/runner/policy";
import {
  applyAction,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  foundBlocker,
  foundingPrice,
  type GameState,
  hostBlocker,
  newLeague,
  offerEvents,
  serializeSave,
  settleHost,
  snapshot,
  yearOfQuarter,
} from "../src/sim";
import { funded as fundedWith, invested, setupFor, world } from "./helpers";

// The World Championship's founding, calendar and hosts (GDD v1.37, tech plan 2.23 step 5).

const rules = world.config.worldChampionship;
const brazil = world.countries.findIndex((country) => country.id === "brazil");

/** The campaign with Semi-Pro leagues in `count` countries besides the seat. */
function withTeams(state: GameState, count: number): GameState {
  let left = count;
  return {
    ...state,
    countries: state.countries.map((country, index) => {
      if (country.countryId === state.flagship.countryId || left <= 0) return country;
      left -= 1;
      const league = country.league ?? newLeague(world, index, state.quarter, 0, []);
      // Cash to last: a league with no fans would fold before a tournament.
      return { ...country, league: { ...league, tier: "semi-pro" as const, cash: 1e12 } };
    }),
  };
}

function firstOffseason(): GameState {
  let state = createCampaign(world, setupFor(7, "brazil"));
  while (!state.flagship.offseason) state = endTurn(state, world);
  // Enough in the fund to found it and stage its first tournament (GDD v1.53).
  return fundedWith(withTeams(state, rules.foundingTeams), 1e9);
}

const found = (state: GameState, name = "  The   World Cup ") =>
  applyAction(state, world, { type: "foundChampionship", name });

describe("the World Championship", () => {
  const ready = firstOffseason();

  it("can be founded only in the offseason, with enough teams, a name and the fund's money", () => {
    expect(foundBlocker(ready, world, "World Cup")).toBeNull();
    const closed = { ...ready, flagship: { ...ready.flagship, offseason: false } };
    expect(foundBlocker(closed, world, "World Cup")).toBe("window");
    const few = withTeamsOnly(ready, rules.foundingTeams - 1);
    expect(foundBlocker(few, world, "World Cup")).toBe("teams");
    expect(foundBlocker(ready, world, "")).toBe("name");
    expect(foundBlocker(fundedWith(ready, 0), world, "World Cup")).toBe("fund");
    expect(() =>
      applyAction(closed, world, { type: "foundChampionship", name: "World Cup" }),
    ).toThrow(/offseason/);
  });

  it("is founded for the fund's money with its name, its first tournament after the coming season, and bids", () => {
    const founded = found(ready);
    const championship = founded.worldChampionship;
    expect(ready.federation.cash - founded.federation.cash).toBeCloseTo(
      foundingPrice(ready, world),
    );
    expect(invested(founded)).toBe(invested(ready));
    expect(championship.founded).toEqual({
      name: "The World Cup",
      turn: ready.turn,
      year: yearOfQuarter(ready.quarter, world.config),
    });
    expect(championship.nextSeason).toBe(ready.flagship.season);
    expect(championship.bids.length).toBeGreaterThanOrEqual(rules.bids.min);
    expect(championship.bids.length).toBeLessThanOrEqual(rules.bids.max);
    expect(new Set(championship.bids.map((bid) => bid.countryId)).size).toBe(
      championship.bids.length,
    );
    for (const { countryId } of championship.bids)
      expect(founded.countries.find((c) => c.countryId === countryId)?.league).not.toBeNull();
    expect(founded.landmarks.at(-1)).toMatchObject({ kind: "championshipFounded" });
    expect(founded.rng).toEqual(ready.rng);
    expect(foundBlocker(founded, world, "Another")).toBe("founded");
    const view = snapshot(founded, world).worldChampionship;
    expect(view.founded?.name).toBe("The World Cup");
    expect(view.nextYear).toBe(yearOfQuarter(ready.quarter + 4, world.config));
    expect(view.bids.map((bid) => bid.countryId)).toEqual(
      championship.bids.map((bid) => bid.countryId),
    );
    expect(view.canPick).toBe(true);
    expect(checkInvariants(founded, world)).toEqual([]);
    expect(deserializeSave(serializeSave(founded), world).worldChampionship).toEqual(championship);
  });

  it("is founded by bots as soon as they can, and they pick the bidder with the most people to win", () => {
    const step = builder(ready, world);
    const types = step.actions.map((action) => action.type);
    expect(types).toContain("foundChampionship");
    expect(types).toContain("pickHost");
    const founded = found(ready);
    const room = (id: string) => {
      const index = world.countries.findIndex((country) => country.id === id);
      const fans = founded.countries[index]?.fans[0];
      return (
        (world.countries[index]?.population ?? 0) - (fans?.casual ?? 0) - (fans?.hardcore ?? 0)
      );
    };
    const best = founded.worldChampionship.bids
      .map((bid) => bid.countryId)
      .sort((a, b) => room(b) - room(a))[0];
    expect(step.state.worldChampionship.hostId).toBe(best);
  });

  it("lets the player pick a bidder as host, once", () => {
    const founded = found(ready);
    const [first, second] = founded.worldChampionship.bids.map((bid) => bid.countryId);
    const size = snapshot(founded, world).worldChampionship.sizes[0]?.size ?? 0;
    if (!first || !second) throw new Error("too few bids");
    const outsider = founded.countries.find(
      (c) => !founded.worldChampionship.bids.some((bid) => bid.countryId === c.countryId),
    );
    expect(hostBlocker(founded, world, outsider?.countryId ?? "", size)).toBe("bidder");
    const picked = applyAction(founded, world, {
      type: "pickHost",
      countryId: second,
      size,
      format: "knockout",
      broadcaster: "public",
      sponsor: null,
    });
    expect(picked.worldChampionship.hostId).toBe(second);
    expect(picked.worldChampionship.bids).toEqual([]);
    expect(picked.landmarks.at(-1)).toMatchObject({
      kind: "championshipHost",
      countryId: second,
      season: ready.flagship.season,
      picked: true,
    });
    expect(hostBlocker(picked, world, first, size)).toBe("chosen");
    expect(checkInvariants(picked, world)).toEqual([]);
  });

  it("costs the entrants' running costs, less the host's bid, and can be smaller or called off (GDD v1.53)", () => {
    const founded = found(ready);
    const view = snapshot(founded, world).worldChampionship;
    const price = view.sizes[0]?.price ?? 0;
    expect(price).toBeGreaterThan(0);
    for (const bid of view.bids) {
      const terms = bid.terms[0];
      expect(terms?.bid).toBeGreaterThan(0);
      expect(terms?.bid).toBeLessThanOrEqual(rules.offers.maxShare * price + 1e-9);
      expect((terms?.bid ?? 0) + (terms?.fund ?? 0)).toBeCloseTo(price);
    }
    const [bid] = view.bids;
    if (!bid?.terms[0]) throw new Error("no bids");
    const { size, fund } = bid.terms[0];
    const pick = {
      type: "pickHost",
      countryId: bid.countryId,
      size,
      format: "knockout",
      broadcaster: "public",
      sponsor: null,
    } as const;
    const picked = applyAction(founded, world, pick);
    // The public broadcaster pays its share (GDD v1.58).
    expect(
      founded.federation.cash -
        picked.federation.cash +
        (picked.worldChampionship.deals?.broadcaster.cash ?? 0),
    ).toBeCloseTo(fund);
    expect(picked.worldChampionship.size).toBe(size);
    expect(hostBlocker(founded, world, bid.countryId, size + 1)).toBe("size");
    // With no money it cannot be staged, and closing the offseason calls it off.
    const broke = fundedWith(founded, 0);
    expect(hostBlocker(broke, world, bid.countryId, size)).toBe("fund");
    const off = settleHost(broke, world);
    expect(off).toEqual(applyAction(broke, world, { type: "callOffChampionship" }));
    expect(off.worldChampionship).toMatchObject({
      hostId: null,
      bids: [],
      nextSeason: ready.flagship.season + rules.everySeasons,
    });
    const casual = (state: GameState) => state.countries[brazil]?.fans[0]?.casual ?? 0;
    expect(casual(off)).toBe(casual(broke) - Math.floor(casual(broke) * rules.callOffCasualLoss));
    expect(
      offerEvents(off, world, 1).events.pending.some(
        (event) => event.templateId === "championship-called-off",
      ),
    ).toBe(true);
    expect(checkInvariants(off, world)).toEqual([]);
  });

  it("gives an unpicked tournament to the wealthiest bidder when the offseason closes", () => {
    const founded = found(ready);
    const wealth = (id: string) => {
      const index = world.countries.findIndex((country) => country.id === id);
      return world.derived[index]?.wealthLevel ?? 0;
    };
    const top = Math.max(...founded.worldChampionship.bids.map((bid) => wealth(bid.countryId)));
    const next = endTurn(founded, world);
    const host = next.worldChampionship.hostId;
    expect(host).not.toBeNull();
    expect(founded.worldChampionship.bids.map((bid) => bid.countryId)).toContain(host);
    expect(wealth(host ?? "")).toBe(top);
    expect(next.landmarks.find((l) => l.kind === "championshipHost")).toMatchObject({
      picked: false,
    });
  });

  it("puts each tournament on record when its season ends and takes bids for the next in its offseason", () => {
    let state = found(ready);
    const firstSeason = ready.flagship.season;
    const pick = state.worldChampionship.bids[0]?.countryId;
    const size = snapshot(state, world).worldChampionship.sizes[0]?.size ?? 0;
    if (!pick) throw new Error("no bids");
    state = applyAction(state, world, {
      type: "pickHost",
      countryId: pick,
      size,
      format: "knockout",
      broadcaster: "public",
      sponsor: null,
    });
    while (state.worldChampionship.tournaments.length === 0) state = endTurn(state, world);
    expect(state.worldChampionship.tournaments).toHaveLength(1);
    expect(state.worldChampionship.tournaments[0]).toMatchObject({
      season: firstSeason,
      year: yearOfQuarter(
        // The offseason after it, a quarter on (GDD v1.58).
        (state.flagship.seasons.find((s) => s.season === firstSeason)?.quarter ?? -2) + 1,
        world.config,
      ),
      hostId: pick,
    });
    expect(state.worldChampionship.nextSeason).toBe(firstSeason + rules.everySeasons);
    expect(state.worldChampionship.hostId).toBeNull();
    // No bids until the offseason before the next tournament.
    expect(state.worldChampionship.bids).toEqual([]);
    while (state.worldChampionship.bids.length === 0) {
      state = { ...endTurn(state, world) };
      expect(state.outcome).toBeNull();
    }
    expect(state.flagship.offseason).toBe(true);
    expect(state.flagship.season).toBe(firstSeason + rules.everySeasons);
    expect(state.worldChampionship.bids).not.toContain(pick);
    expect(checkInvariants(state, world)).toEqual([]);
  });
});

/** `state` with Semi-Pro leagues in exactly `count` countries besides the seat. */
function withTeamsOnly(state: GameState, count: number): GameState {
  const bare: GameState = {
    ...state,
    countries: state.countries.map((country) =>
      country.countryId === state.flagship.countryId ? country : { ...country, league: null },
    ),
  };
  return withTeams(bare, count);
}

describe("the World Championship's offers (GDD v1.58)", () => {
  it("take their money off the bill, and can be asked for more once", () => {
    const ready = found(firstOffseason());
    const { offers, sizes, bids } = snapshot(ready, world).worldChampionship;
    const kinds = offers.filter((o) => o.slot === "broadcaster").map((o) => o.kind);
    expect(kinds).toHaveLength(3);
    expect(kinds.at(-1)).toBe("public");
    for (const offer of offers) for (const cash of offer.cash) expect(cash).toBeGreaterThan(0);
    const ask = (kind: string) =>
      applyAction(ready, world, { type: "askChampionshipDeal", kind } as never);
    expect(() => ask("public")).toThrow(/never pays more/);
    const kind = kinds[0] ?? "pay";
    const asked = ask(kind);
    expect(checkInvariants(asked, world)).toEqual([]);
    const after = snapshot(asked, world).worldChampionship.offers.find((o) => o.kind === kind);
    expect(["raised", "left"]).toContain(after?.asked);
    expect(after?.canAsk).toBe(false);
    const size = sizes[0];
    const bid = bids[0];
    if (!size || !bid) throw new Error("nothing to host");
    const rich = { ...ready, federation: { ...ready.federation, cash: 1e15 } };
    const host = (broadcaster: string, sponsor: string | null) =>
      applyAction(rich, world, {
        type: "pickHost",
        countryId: bid.countryId,
        size: size.size,
        format: size.format,
        broadcaster,
        sponsor,
      } as never);
    const paid = (state: GameState) =>
      rich.federation.cash +
      rich.budget.championshipCash -
      state.federation.cash -
      state.budget.championshipCash;
    const cash = (k: string) => offers.find((o) => o.kind === k)?.cash[0] ?? 0;
    const plain = paid(host("public", null));
    expect(plain - paid(host("public", "safe")) - cash("safe")).toBeCloseTo(0, 0);
    expect(paid(host("public", "drama"))).toBeCloseTo(plain, 0);
    expect(paid(host(kind, null))).toBeCloseTo(plain - cash(kind) + cash("public"), 0);
    const missing = ["pay", "network", "regional"].find((k) => !kinds.includes(k as never));
    expect(() => host(missing ?? "", null)).toThrow(/not on the table/);
    expect(checkInvariants(host(kind, "screen"), world)).toEqual([]);
  });
});
