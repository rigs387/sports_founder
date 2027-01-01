import { TOP_FIGHT_CAUSES, type TopFightCause } from "../content";
import { rivalConversionBoosts } from "./countermoves";
import { sportTotals } from "./fandom";
import type { PlayerHold } from "./reversals";
import type { Tournament } from "./tournaments";
import type { Country, CountryState, GameState, TopFightQuarter, World } from "./types";

// What moved first place (the #1 retune, build plan 2.54): the fans each cause moved between the
// player's sport and the leading rival over the last year, counted as they move, so the news of losing #1 can say why.
// Presentation only: no rule may read it.

/** People a cause moved one step: to casual or to hardcore for the rival, away for the player. */
export interface Moved {
  casual: number;
  hardcore: number;
}
export type FightFlows = Record<TopFightCause, Moved>;

/** The part of `gain` that a multiplier above 1 added. */
const added = (gain: number, factor: number) => (factor > 1 ? gain * (1 - 1 / factor) : 0);
/** What a multiplier below 1 took from what `gain` would have been. */
const missed = (gain: number, factor: number) =>
  factor > 0 && factor < 1 ? gain * (1 / factor - 1) : 0;

/** One country's quarter: what each cause did there, all but the fans reclaimed. */
export function fightFlows(
  country: Pick<CountryState, "countermoves">,
  sportId: string,
  world: Pick<World, "config">,
  rival: { casualGain: number; hardcoreGain: number },
  player: { casualGain: number; casualChurn: number; hardcoreGain: number; agedOut: number },
  factors: {
    /** On the rival's countermoves against the player. */
    countermoves: number;
    tournament: Tournament | null;
    surge: { casual: number; hardcore: number };
    swing: number;
    hold: PlayerHold;
  },
): FightFlows {
  const { tournament, surge, swing, hold } = factors;
  const own = country.countermoves.filter((move) => move.targetId === undefined);
  const defense = rivalConversionBoosts(
    { countermoves: own },
    sportId,
    world.config,
    factors.countermoves,
  );
  const lifted = (casual: number, hardcore: number): Moved => ({
    casual: added(rival.casualGain, casual),
    hardcore: added(rival.hardcoreGain, hardcore),
  });
  const surged = lifted(surge.casual, surge.hardcore);
  return {
    championship: lifted(
      1 + (tournament?.casualConversionBoost ?? 0),
      1 + (tournament?.hardcoreConversionBoost ?? 0),
    ),
    boom: lifted(swing, swing),
    defense: lifted(defense.casual, defense.hardcore),
    reclaim: { casual: 0, hardcore: 0 },
    reversal: {
      casual:
        surged.casual +
        missed(player.casualGain, hold.casualConversion) +
        added(player.casualChurn, hold.casualChurn),
      hardcore:
        surged.hardcore +
        missed(player.hardcoreGain, hold.hardcoreConversion) +
        added(player.agedOut, hold.turnover),
    },
  };
}

/** The record with this quarter added and the oldest dropped. */
export function recordTopFight(
  state: Pick<GameState, "topFight" | "countries">,
  world: World,
  quarter: number,
  rivalId: string | null,
  flows: readonly (FightFlows | null)[],
): TopFightQuarter[] {
  if (rivalId === null) return [];
  const causes = TOP_FIGHT_CAUSES.map((id) => {
    let casual = 0;
    let hardcore = 0;
    const countries: string[] = [];
    flows.forEach((flow, index) => {
      const moved = flow?.[id];
      if (!moved || moved.casual + moved.hardcore <= 0) return;
      casual += moved.casual;
      hardcore += moved.hardcore;
      countries.push((world.countries[index] as Country).id);
    });
    return { id, casual: Math.round(casual), hardcore: Math.round(hardcore), countries };
  }).filter((cause) => cause.casual + cause.hardcore > 0);
  return [...state.topFight, { quarter, rivalId, causes }].slice(-world.config.topFight.quarters);
}

/** Why #1 was lost to a rival: its lead, and the biggest causes of the last year, biggest first. */
export function topLoss(
  state: Pick<GameState, "topFight" | "sports" | "countries">,
  world: World,
  rivalId: string,
) {
  const { causes: most, minShare, thinShare } = world.config.topFight;
  const { casualWeight } = world.config.fandomScore;
  const totals = sportTotals(state, world);
  const score = (found: (typeof totals)[number] | undefined) => found?.fandomScore ?? 0;
  const rival = score(totals.find((sport) => sport.sportId === rivalId));
  const player = score(totals.find((sport) => sport.kind === "player"));
  const found = TOP_FIGHT_CAUSES.map((id) => {
    const told = state.topFight.flatMap((q) =>
      q.rivalId === rivalId ? q.causes.filter((cause) => cause.id === id) : [],
    );
    const casual = told.reduce((sum, cause) => sum + cause.casual, 0);
    const hardcore = told.reduce((sum, cause) => sum + cause.hardcore, 0);
    return {
      id,
      fans: casual + hardcore,
      countries: new Set(told.flatMap((cause) => cause.countries)).size,
      // What it moved in Fandom Score: a casual fan, or a casual fan turned hardcore.
      weight: casual * casualWeight + hardcore * (1 - casualWeight),
    };
  });
  const all = found.reduce((sum, cause) => sum + cause.weight, 0);
  const told = found
    .filter(({ weight }) => weight >= minShare * all && weight >= thinShare * rival && weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, most)
    .map(({ id, fans, countries }) => ({ id, fans, countries }));
  return { ahead: player > 0 ? Math.max(0, rival / player - 1) : 0, causes: told };
}
