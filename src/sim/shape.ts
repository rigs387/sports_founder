import type { NodeEffect, TraditionType } from "../content";
import { growthNode, type Holdings, heldEffects, holdingsCache, levelsOf } from "./growth";
import type { World } from "./types";

// Shaping the sport (GDD v1.35). The growth tracks' fork sides change what the sport is: where it
// catches on, how its leagues work and how it is played. These effects are global and each ends up
// as one factor of 1 + total on one system, read where that system lives:
//   climateFit     climate's part in the genome's fit (genome.ts leverMultipliers)
//   sponsorValue   sponsor and naming-rights offers (deals.ts)
//   mediaRevenue   every league's media revenue (leagues.ts)
//   ratingParity   flagship clubs' reversion to the league mean (flagship.ts driftRatings)
//   flagshipClubs  the flagship's club count by tier (flagship.ts clubTarget)
//   wageFactor     star wages and the payroll baseline at the seat (league-costs.ts)
//   starPlaces     extra star places at every tier, 1 + total (flagship.ts)
//   starMoves      a star's chance to move clubs (flagship.ts)
//   scoring        scoring chances in flagship matches (flagship.ts)
//   starPull       a backed star's casual conversion lift (flagship.ts backingEffects)
//   traditionBirth divides a tradition type's birth thresholds (culture.ts)
//   promotionInvestment  investors' money for a promotion (leagues.ts promotionTerms)
//   relocationBetrayal   a club move's betrayal (relocation.ts)
//   youthCost      youth program build prices and upkeep (youth.ts)
//   venueCost      venue build prices (venues.ts)
// relocationAsks is a total, not a factor (relocation.ts): at or below -1 owners never ask; each
// whole step above 0 asks a bad season sooner. puristBacklash is no factor: it turns hardcore fans
// in the anchor casual once, when the side is taken (tracks.ts). Efficiency (GDD v1.44) adds its
// shaping effects with the levels'. No factor goes below growthTree.limits.minFactor.

export interface ShapeFactors {
  climateFit: number;
  sponsorValue: number;
  mediaRevenue: number;
  ratingParity: number;
  flagshipClubs: number;
  wageFactor: number;
  starPlaces: number;
  starMoves: number;
  scoring: number;
  starPull: number;
  promotionInvestment: number;
  relocationBetrayal: number;
  youthCost: number;
  venueCost: number;
  /** A total, not a factor: see relocationAsks above. */
  relocationAsks: number;
  /** By tradition type; "all" for effects naming none. */
  traditionBirth: Partial<Record<TraditionType | "all", number>>;
}

type ShapeKey = Exclude<keyof ShapeFactors, "traditionBirth" | "relocationAsks">;
const SHAPE_KEYS: ShapeKey[] = [
  "climateFit",
  "sponsorValue",
  "mediaRevenue",
  "ratingParity",
  "flagshipClubs",
  "wageFactor",
  "starPlaces",
  "starMoves",
  "scoring",
  "starPull",
  "promotionInvestment",
  "relocationBetrayal",
  "youthCost",
  "venueCost",
];

export const NEUTRAL_SHAPE: Readonly<ShapeFactors> = Object.freeze({
  ...(Object.fromEntries(SHAPE_KEYS.map((key) => [key, 1])) as Record<ShapeKey, number>),
  relocationAsks: 0,
  traditionBirth: {},
});

const shapeCache = holdingsCache<ShapeFactors>();

/** The sport's shape from the open growth levels and the efficiency (cached). */
export function shapeFactors(world: World, holdings: Holdings): ShapeFactors {
  const growth = Array.isArray(holdings) ? null : holdings;
  if (levelsOf(holdings).length === 0 && growth === null) return NEUTRAL_SHAPE;
  return shapeCache(world, holdings, "", () => computeShape(world, heldEffects(world, holdings)));
}

function computeShape(world: World, effects: readonly NodeEffect[]): ShapeFactors {
  const totals = Object.fromEntries(SHAPE_KEYS.map((k) => [k, 0])) as Record<ShapeKey, number>;
  const births: Partial<Record<TraditionType | "all", number>> = {};
  let relocationAsks = 0;
  for (const effect of effects) {
    if (effect.type === "traditionBirth") {
      const type = effect.traditionType ?? "all";
      births[type] = (births[type] ?? 0) + effect.amount;
    } else if (effect.type === "relocationAsks") relocationAsks += effect.amount;
    else if ((SHAPE_KEYS as string[]).includes(effect.type))
      totals[effect.type as ShapeKey] += effect.amount;
  }
  const floor = world.growthTree.limits.minFactor;
  const factor = (total: number) => Math.max(floor, 1 + total);
  return {
    ...(Object.fromEntries(SHAPE_KEYS.map((k) => [k, factor(totals[k])])) as Record<
      ShapeKey,
      number
    >),
    relocationAsks,
    traditionBirth: Object.fromEntries(
      Object.entries(births).map(([type, total]) => [type, factor(total)]),
    ),
  };
}

/** How much easier a tradition type's births are: its own factor × the all-types factor. */
export function birthFactor(shape: ShapeFactors, type: TraditionType): number {
  return (shape.traditionBirth[type] ?? 1) * (shape.traditionBirth.all ?? 1);
}

/** The share of the anchor's hardcore fans a level turns casual when bought (puristBacklash). */
export function puristBacklash(world: World, nodeId: string): number {
  return growthNode(world, nodeId)
    .effects.filter((effect) => effect.type === "puristBacklash")
    .reduce((sum, effect) => sum + effect.amount, 0);
}
