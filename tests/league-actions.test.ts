import { describe, expect, it } from "vitest";
import {
  applyAction,
  checkAction,
  createCampaign,
  type GameState,
  LEAGUE_TIERS,
  type LeagueActionKind,
  type LeagueState,
  leagueActions,
  PLAYER_INDEX,
  promotionTerms,
  snapshot,
} from "../src/sim";
import { countryIndex, funded, invested, setupFor, world } from "./helpers";

const anchor = "austria";
const index = countryIndex(world, anchor);
const initial = createCampaign(world, setupFor(27, anchor));
const make = (league: Partial<LeagueState> = {}, _pp = 10000, hardcore = 100000): GameState => ({
  ...initial,
  flagship: { ...initial.flagship, offseason: true },
  countries: initial.countries.map((country, i) =>
    i !== index
      ? country
      : {
          ...country,
          league: country.league ? { ...country.league, cash: 10000, ...league } : null,
          fans: country.fans.map((sport, j) =>
            j === PLAYER_INDEX ? { ...sport, hardcore } : sport,
          ),
        },
  ),
});
const view = (state: GameState) => snapshot(state, world).countries[index]?.league;
const action = (type: LeagueActionKind) => ({ type, countryId: anchor });

describe("league action quotes and eligibility", () => {
  it("matches legal actions across health, tier, season, and budget boundaries", () => {
    for (const tier of LEAGUE_TIERS)
      for (const health of ["healthy", "struggling", "near-collapse"] as const)
        for (const pp of [0, 10000])
          for (const quarter of [0, 2]) {
            const state = { ...make({ tier, health, cash: pp }), quarter };
            const options = view(state)?.actions;
            for (const kind of ["promoteLeague", "stepDownLeague", "bailoutLeague"] as const)
              expect(options?.[kind].blocker === null).toBe(
                checkAction(state, world, action(kind)) === null,
              );
          }
  });

  it("promotion quotes the exact investment and subsequent running costs (GDD v1.34)", () => {
    const terms = promotionTerms(world, index, "amateur", []);
    if (!terms) throw new Error("Missing promotion terms");
    const state = make({ cash: 5 }, 0, terms.hardcoreNeeded);
    const offer = view(state)?.actions.promoteLeague;
    expect(offer?.blocker).toBeNull();
    const after = applyAction(state, world, action("promoteLeague"));
    expect(view(after)?.cash).toBeCloseTo(5 + (offer?.terms?.investment ?? 0), 8);
    expect(view(after)?.runningCostPerQuarter).toBe(offer?.terms?.runningCostPerQuarter);
    expect(invested(after)).toBe(invested(state));
    expect(after.turn).toBe(state.turn);
    expect(
      view(make({ cash: 5, health: "struggling" }, 0, terms.hardcoreNeeded))?.actions.promoteLeague
        .blocker?.kind,
    ).toBe("unhealthy");
    expect(
      view(make({ cash: 5 }, 0, terms.hardcoreNeeded - 1))?.actions.promoteLeague.blocker?.kind,
    ).toBe("hardcore");
  });

  it("restructuring quotes the actual fan demotion and keeps all money", () => {
    const state = make({ tier: "professional", health: "near-collapse" }, 50, 1234);
    const offer = view(state)?.actions.stepDownLeague;
    expect(offer?.blocker).toBeNull();
    const after = applyAction(state, world, action("stepDownLeague"));
    expect(after.countries[index]?.fans[PLAYER_INDEX]?.hardcore).toBe(
      1234 - (offer?.terms?.hardcoreDemoted ?? 0),
    );
    expect(after.countries[index]?.fans[PLAYER_INDEX]?.casual).toBe(
      (state.countries[index]?.fans[PLAYER_INDEX]?.casual ?? 0) +
        (offer?.terms?.hardcoreDemoted ?? 0),
    );
    expect(view(after)).toMatchObject({
      tier: offer?.terms?.to,
      cash: view(state)?.cash,
      health: "struggling",
    });
    // The quote reads dues on income at today's health (GDD v1.44): close, not exact.
    expect(view(after)?.runningCostPerQuarter).toBeCloseTo(
      offer?.terms?.runningCostPerQuarter ?? 0,
      2,
    );
    expect(invested(after)).toBe(invested(state));
    expect(view(after)?.actions.stepDownLeague.blocker?.kind).toBe("notNearCollapse");
  });

  it("bailout quotes match the transfer and cooldown without promising a health recovery", () => {
    const state = funded({
      ...make({ health: "struggling", cash: 1 }),
      tierTrack: { ...initial.tierTrack, peakTier: 2 },
    });
    const offer = view(state)?.actions.bailoutLeague;
    if (!offer) throw new Error("Missing bailout");
    expect(offer.blocker).toBeNull();
    const after = applyAction(state, world, action("bailoutLeague"));
    // The federation fund pays the grant (GDD v1.44).
    expect(invested(after)).toBe(invested(state));
    expect(after.federation.cash).toBeCloseTo(state.federation.cash - offer.terms.cash, 9);
    expect(view(after)?.cash).toBe(1 + offer.terms.cash);
    expect(view(after)?.health).toBe("struggling");
    expect(view(after)?.actions.bailoutLeague.blocker).toMatchObject({
      kind: "cooldown",
      remainingQuarters: offer.terms.cooldownQuarters,
    });
    expect(() => applyAction(after, world, action("bailoutLeague"))).toThrow("cooldown");
    expect(
      view({ ...after, quarter: after.quarter + offer.terms.cooldownQuarters })?.actions
        .bailoutLeague.blocker,
    ).toBeNull();
  });

  it("quotes no actions for a missing league and disables every action after game over", () => {
    const missing = {
      ...initial,
      countries: initial.countries.map((country, i) =>
        i === index ? { ...country, league: null } : country,
      ),
    };
    expect(leagueActions(missing, world, index)).toBeNull();
    const ended: GameState = {
      ...make({ health: "near-collapse", tier: "semi-pro" }),
      outcome: { kind: "anchorCollapse", countryId: anchor, turn: 1, quarter: 0 },
    };
    for (const offer of Object.values(view(ended)?.actions ?? {}))
      expect(offer.blocker?.kind).toBe("ended");
  });
});
