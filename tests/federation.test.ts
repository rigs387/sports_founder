import { describe, expect, it } from "vitest";
import {
  checkInvariants,
  createCampaign,
  endTurn,
  leagueCosts,
  leagueIncomePerQuarter,
  runningCostPerQuarter,
  stepQuarter,
} from "../src/sim";
import { countryIndex, setupFor, world } from "./helpers";

// The federation fund (GDD v1.44, tech plan 2.35 step 1): seed money, every league's dues and a
// levy on payouts. Its spending arrives in step 2.

const brazil = countryIndex(world, "brazil");
const { federation } = world.config;

describe("the federation fund (tech plan 2.35 step 1)", () => {
  it("starts with seed money: quarters of the anchor's Amateur running cost", () => {
    const state = createCampaign(world, setupFor(3, "brazil"));
    expect(state.federation.cash).toBeCloseTo(
      federation.seedQuarters * runningCostPerQuarter(world, brazil, "amateur", []),
      9,
    );
    expect(state.federation.last).toEqual({ dues: 0, levy: 0, championship: 0 });
  });

  it("every league pays a share of its income as dues, a line in its costs", () => {
    const state = createCampaign(world, setupFor(3, "brazil"));
    const costs = leagueCosts(state, world, brazil);
    expect(costs.dues).toBeGreaterThan(0);
    expect(costs.dues).toBeCloseTo(
      federation.duesShare * leagueIncomePerQuarter(state, world, brazil),
      9,
    );
  });

  it("a quarter's dues and levy reach the fund, and the ledger counts this turn only", () => {
    const start = createCampaign(world, setupFor(3, "brazil"));
    const stepped = stepQuarter(start, world);
    // The levy is a share of payouts; a new league is below its reserve and pays none.
    expect(stepped.federation.last.levy).toBe(0);
    // Dues are read on the quarter's fans, after they move.
    expect(stepped.federation.last.dues).toBeGreaterThan(0);
    expect(stepped.federation.cash).toBeCloseTo(
      start.federation.cash + stepped.federation.last.dues,
      12,
    );

    const played = endTurn(endTurn(start, world), world);
    const quarters = played.quarter - endTurn(start, world).quarter;
    expect(quarters).toBeGreaterThan(0);
    expect(played.federation.last.dues).toBeGreaterThan(0);
    expect(played.federation.last.dues).toBeLessThan(played.federation.cash);
    expect(checkInvariants(played, world)).toEqual([]);
  });
});
