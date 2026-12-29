import type { ReversalCause } from "../content";
import { defaultGenome, type World } from "../sim";
import type { CampaignPlan } from "./campaign";
import type { BotId } from "./policy";
import type { Play, PlayedSummary } from "./pool";
import type { RegionYear, ReversalFacts } from "./reversal-facts";

// The reversal comparison (GDD v1.49, tech plan 2.40 step 1): each seed is played twice, with one
// forced reversal and without it, and the region (the starting country and every neighbor reached)
// is compared year by year.

export interface ReversalSettings {
  anchor: string;
  seeds: number[];
  turns: number;
  bot: BotId;
  turn: number;
  causeId: ReversalCause;
  sportId: string | null;
  countryId: string;
}

export interface ReversalPair {
  seed: number;
  reached: ReversalFacts["reached"];
  /** The starting country, then each neighbor reached. */
  countries: { countryId: string; without: RegionYear[]; with: RegionYear[] }[];
  /** Per year: the region's player and rival fans, without and with the reversal. */
  region: {
    year: number;
    without: number;
    with: number;
    change: number;
    rivalWithout: number;
    rivalWith: number;
  }[];
  lowest: { year: number; change: number } | null;
}

export interface ReversalReport {
  settings: ReversalSettings;
  pairs: ReversalPair[];
}

export function reversalPlans(world: World, settings: ReversalSettings): CampaignPlan[] {
  const { turn, causeId, sportId, countryId } = settings;
  return settings.seeds.flatMap((seed) =>
    [false, true].map(
      (start): CampaignPlan => ({
        seed,
        anchorCountryId: settings.anchor,
        genome: defaultGenome(world),
        genomeLabel: "default",
        bot: settings.bot,
        turns: settings.turns,
        reversal: { turn, causeId, sportId, countryId, start },
      }),
    ),
  );
}

export function runReversal(
  world: World,
  settings: ReversalSettings,
  play: Play,
  onCampaign?: (played: PlayedSummary) => void,
): ReversalReport {
  const plans = reversalPlans(world, settings);
  const facts = plans.map((plan) => {
    const played = play(plan);
    onCampaign?.(played);
    if (!played.result.reversal) throw new Error("a reversal campaign recorded no region");
    return played.result.reversal;
  });
  const pairs = settings.seeds.map((seed, i): ReversalPair => {
    const without = facts[i * 2];
    const forced = facts[i * 2 + 1];
    if (!without || !forced) throw new Error(`Seed ${seed} was not played twice`);
    const ids = [settings.countryId, ...forced.reached.map((r) => r.countryId)];
    const of = (from: ReversalFacts, id: string) => from.years.filter((y) => y.countryId === id);
    const countries = ids.map((countryId) => ({
      countryId,
      without: of(without, countryId),
      with: of(forced, countryId),
    }));
    // A campaign that ended early has fewer years: only years both played are compared.
    const years = Math.min(
      ...countries.flatMap((country) => [country.without.length, country.with.length]),
    );
    const region = Array.from({ length: years }, (_, y) => {
      const total = (side: "without" | "with", read: (row: RegionYear) => number) =>
        countries.reduce((sum, country) => {
          const row = country[side][y];
          return sum + (row ? read(row) : 0);
        }, 0);
      const mine = (row: RegionYear) => row.playerCasual + row.playerHardcore;
      const before = total("without", mine);
      const after = total("with", mine);
      return {
        year: countries[0]?.with[y]?.year ?? y,
        without: before,
        with: after,
        change: before > 0 ? after / before - 1 : 0,
        rivalWithout: total("without", (row) => row.rivalFans),
        rivalWith: total("with", (row) => row.rivalFans),
      };
    });
    const lowest = region.reduce<ReversalPair["lowest"]>(
      (low, row) =>
        low === null || row.change < low.change ? { year: row.year, change: row.change } : low,
      null,
    );
    return { seed, reached: forced.reached, countries, region, lowest };
  });
  return { settings, pairs };
}
