import { runningCostPerQuarter } from "./leagues";
import type { FederationFlows, FederationState, World } from "./types";

// The federation fund (GDD v1.44, tech plan 2.35): the sport's governing body's money, in the
// sim's cash unit. It pays for the world (step 2). Its income: every league's dues (a cost line
// in `leagueCosts`), a levy on league payouts (both collected in `stepQuarter`) and a share of a
// played World Championship (`playTournament`). Config `federation`.

/** A fund ledger with nothing in it yet. */
export const NO_FLOWS: Readonly<FederationFlows> = Object.freeze({
  dues: 0,
  levy: 0,
  championship: 0,
});

/** A new campaign's fund: `seedQuarters` of the anchor's Amateur running cost. */
export function newFederation(world: World, anchorIndex: number): FederationState {
  const seed =
    world.config.federation.seedQuarters * runningCostPerQuarter(world, anchorIndex, "amateur", []);
  return { cash: seed, last: { ...NO_FLOWS } };
}

/** Adds money to the fund, counted in this turn's ledger under `source`. */
export function payFederation(
  federation: FederationState,
  source: keyof FederationFlows,
  amount: number,
): FederationState {
  return {
    cash: federation.cash + amount,
    last: { ...federation.last, [source]: federation.last[source] + amount },
  };
}
