import {
  type AffinityAttributes,
  type GrowthCategory,
  type GrowthNode,
  growthCategorySchema,
  type NodeEffect,
  NUMERIC_ATTRIBUTES,
  numericConditionDelta,
} from "../content";
import { countryAttributes } from "./genome";
import type { GameState, GrowthState, World } from "./types";

// PP growth tree (GDD PP Growth Tree). Nodes are permanent purchases that apply worldwide, often
// conditioned on country attributes. Every effect in the closed vocabulary ends up as a factor on
// one rate, cost or effect size per country:
//   bonus      factor = 1 + total   spread channels, casual and hardcore conversion, PP income
//   reduction  factor = 1 − total   churn, formation threshold, cold-launch premium, running cost,
//                                   rival countermove effects
// Totals sum every owned node's effect value in the country; no factor goes below
// growthTree.limits.minFactor. An effect's value in a country is its amount plus its conditions
// (the genome's condition style), and a condition never flips the effect's sign.
// Since v1.44 levels open by investment (src/sim/tracks.ts), and every unit invested in a track
// also adds its efficiency effects (growthTree.efficiency): the factors read the open levels and
// each track's efficiency in whole steps. Shaping effects are global: src/sim/shape.ts reads them.

/** The four growth tracks in content order (GDD v1.35). */
export const GROWTH_TRACKS: readonly GrowthCategory[] = growthCategorySchema.options;

/**
 * What the factors read: the open levels alone (a plain list: no efficiency), or the state's
 * levels and tracks (GDD v1.44).
 */
export type Holdings = readonly string[] | Pick<GameState, "growthNodes" | "growth">;

const NO_LEVELS: readonly string[] = [];

/**
 * The open levels. Caches key on the list's identity, so every empty list is the same one: a
 * caller passing a literal [] would otherwise miss every time.
 */
export function levelsOf(holdings: Holdings): readonly string[] {
  const levels = Array.isArray(holdings)
    ? (holdings as readonly string[])
    : (holdings as Pick<GameState, "growthNodes">).growthNodes;
  return levels.length === 0 ? NO_LEVELS : levels;
}

/** Each track's efficiency in units, read in whole steps (none for a plain list). */
export function efficiencyUnits(world: World, holdings: Holdings): Record<GrowthCategory, number> {
  const growth = Array.isArray(holdings) ? null : (holdings as { growth: GrowthState }).growth;
  const step = world.growthTree.efficiency.step;
  return Object.fromEntries(
    GROWTH_TRACKS.map((track) => [
      track,
      growth ? Math.floor((growth[track]?.efficiency ?? 0) / step + 1e-9) * step : 0,
    ]),
  ) as Record<GrowthCategory, number>;
}

/** Every effect the holdings apply: the open levels' as written, efficiency's × its units. */
export function heldEffects(world: World, holdings: Holdings): NodeEffect[] {
  const effects = levelsOf(holdings).flatMap((id) => growthNode(world, id).effects);
  const units = efficiencyUnits(world, holdings);
  for (const track of GROWTH_TRACKS) {
    const amount = units[track];
    if (amount <= 0) continue;
    for (const effect of world.growthTree.efficiency.tracks[track] ?? [])
      effects.push({ ...effect, amount: effect.amount * amount });
  }
  return effects;
}

const efficiencyKeys = new WeakMap<World, WeakMap<GrowthState, string>>();

/** The efficiency steps as a cache key, remembered per growth state (it changes each quarter). */
function efficiencyKey(world: World, holdings: Holdings): string {
  if (Array.isArray(holdings)) return "";
  const growth = (holdings as { growth: GrowthState }).growth;
  let keys = efficiencyKeys.get(world);
  if (!keys) {
    keys = new WeakMap();
    efficiencyKeys.set(world, keys);
  }
  const known = keys.get(growth);
  if (known !== undefined) return known;
  const units = efficiencyUnits(world, holdings);
  const key = GROWTH_TRACKS.map((track) => units[track]).join("|");
  keys.set(growth, key);
  return key;
}

/** A cache keyed by the levels list (identity) and each track's efficiency steps. */
export function holdingsCache<T>() {
  const byList = new WeakMap<World, WeakMap<readonly string[], Map<string, T>>>();
  return (world: World, holdings: Holdings, extra: string, make: () => T): T => {
    let lists = byList.get(world);
    if (!lists) {
      lists = new WeakMap();
      byList.set(world, lists);
    }
    const levels = levelsOf(holdings);
    let known = lists.get(levels);
    if (!known) {
      known = new Map();
      lists.set(levels, known);
    }
    const key = `${efficiencyKey(world, holdings)}|${extra}`;
    const hit = known.get(key);
    if (hit !== undefined) return hit;
    const made = make();
    known.set(key, made);
    return made;
  };
}

export interface GrowthFactors {
  proximity: number;
  language: number;
  media: number;
  casualConversion: number;
  hardcoreConversion: number;
  churn: number;
  formationThreshold: number;
  /** Multiplies the cold-launch premium of a focus slot (the part above the exposed cost). */
  coldLaunchPremium: number;
  ppIncome: number;
  runningCost: number;
  /** Multiplies the size of every rival countermove's effect on the player. */
  countermoveEffect: number;
}

type FactorKey = keyof GrowthFactors;

/** The factor an effect sets, or null for Culture effects (src/sim/culture.ts reads those). */
function factorKey(effect: NodeEffect): { key: FactorKey; reduction: boolean } | null {
  switch (effect.type) {
    case "spreadChannel":
      return { key: effect.channel ?? "proximity", reduction: false };
    case "casualConversion":
      return { key: "casualConversion", reduction: false };
    case "hardcoreConversion":
      return { key: "hardcoreConversion", reduction: false };
    case "ppIncome":
      return { key: "ppIncome", reduction: false };
    case "churnReduction":
      return { key: "churn", reduction: true };
    case "formationThresholdReduction":
      return { key: "formationThreshold", reduction: true };
    case "coldLaunchCostReduction":
      return { key: "coldLaunchPremium", reduction: true };
    case "runningCostReduction":
      return { key: "runningCost", reduction: true };
    case "countermoveResistance":
      return { key: "countermoveEffect", reduction: true };
    case "traditionStrength":
    case "traditionReach":
    case "traditionProtection":
    case "traditionHold":
      return null;
    // Shaping effects are global (GDD v1.35): src/sim/shape.ts reads them.
    default:
      return null;
  }
}

const FACTOR_KEYS: FactorKey[] = [
  "proximity",
  "language",
  "media",
  "casualConversion",
  "hardcoreConversion",
  "churn",
  "formationThreshold",
  "coldLaunchPremium",
  "ppIncome",
  "runningCost",
  "countermoveEffect",
];

export const NEUTRAL_FACTORS: Readonly<GrowthFactors> = Object.freeze(
  Object.fromEntries(FACTOR_KEYS.map((key) => [key, 1])) as unknown as GrowthFactors,
);

/** An effect's value in a country: amount plus conditions, never flipping the amount's sign. */
export function effectValue(effect: NodeEffect, attributes: AffinityAttributes): number {
  let value = effect.amount;
  const conditions = effect.conditions;
  if (conditions) {
    value += conditions.climate?.[attributes.climate] ?? 0;
    for (const attribute of NUMERIC_ATTRIBUTES) {
      const weight = conditions[attribute];
      if (weight !== undefined) {
        value += numericConditionDelta(weight, attributes.position[attribute]);
      }
    }
  }
  return effect.amount > 0 ? Math.max(0, value) : Math.min(0, value);
}

export function growthNode(world: World, nodeId: string): GrowthNode {
  const node = world.growthTree.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) throw new Error(`Unknown growth node "${nodeId}"`);
  return node;
}

// Factors depend only on static content, the open levels and the efficiency steps, and are read
// many times per quarter, so they are cached.
const factorCache = holdingsCache<GrowthFactors[]>();

/** Per country (content order): the factors every open level and the efficiency apply there. */
export function growthFactors(world: World, holdings: Holdings): readonly GrowthFactors[] {
  return factorCache(world, holdings, "", () => computeFactors(world, holdings));
}

interface LevelTotals {
  /** Per country: each factor's summed effect values from the open levels. */
  totals: Record<FactorKey, number>[];
  reductions: Set<FactorKey>;
}

// The open levels' totals per country, by the levels list's identity: conditions make them
// differ by country, so they cost a pass over the world. Efficiency (unconditioned, the same
// everywhere, changing every quarter) is added on top without that pass.
const levelTotalsCache = new WeakMap<World, WeakMap<readonly string[], LevelTotals>>();

function levelTotals(world: World, levels: readonly string[]): LevelTotals {
  let lists = levelTotalsCache.get(world);
  if (!lists) {
    lists = new WeakMap();
    levelTotalsCache.set(world, lists);
  }
  const known = lists.get(levels);
  if (known) return known;
  const effects = levels.flatMap((id) => growthNode(world, id).effects);
  const reductions = new Set<FactorKey>();
  const totals = world.countries.map((_country, index) => {
    const attributes = countryAttributes(world, index);
    const sums = Object.fromEntries(FACTOR_KEYS.map((k) => [k, 0])) as Record<FactorKey, number>;
    for (const effect of effects) {
      const target = factorKey(effect);
      if (!target) continue;
      sums[target.key] += effectValue(effect, attributes);
      if (target.reduction) reductions.add(target.key);
    }
    return sums;
  });
  const made = { totals, reductions };
  lists.set(levels, made);
  return made;
}

function computeFactors(world: World, holdings: Holdings): GrowthFactors[] {
  const floor = world.growthTree.limits.minFactor;
  const { totals, reductions: levelReductions } = levelTotals(world, levelsOf(holdings));
  const reductions = new Set(levelReductions);
  const extra = Object.fromEntries(FACTOR_KEYS.map((k) => [k, 0])) as Record<FactorKey, number>;
  const units = efficiencyUnits(world, holdings);
  const anywhere = countryAttributes(world, 0);
  for (const track of GROWTH_TRACKS) {
    if (units[track] <= 0) continue;
    for (const effect of world.growthTree.efficiency.tracks[track] ?? []) {
      const target = factorKey(effect);
      if (!target) continue;
      // Efficiency takes no conditions (validated at load): its value is the same everywhere.
      extra[target.key] += effectValue(effect, anywhere) * units[track];
      if (target.reduction) reductions.add(target.key);
    }
  }
  return totals.map(
    (sums) =>
      Object.fromEntries(
        FACTOR_KEYS.map((k) => {
          const total = sums[k] + extra[k];
          return [k, Math.max(floor, reductions.has(k) ? 1 - total : 1 + total)];
        }),
      ) as unknown as GrowthFactors,
  );
}

/** The factors in one country. */
export function growthFactorsAt(
  world: World,
  holdings: Holdings,
  countryIndex: number,
): GrowthFactors {
  const factors = growthFactors(world, holdings)[countryIndex];
  if (!factors) throw new Error(`No country #${countryIndex} in content`);
  return factors;
}

export function categoryUnlockTier(world: World, category: GrowthCategory): number | null {
  return world.growthTree.categories[category]?.unlockTier ?? null;
}

/** The fork a node belongs to, if any. */
export function forkOf(world: World, nodeId: string) {
  return world.growthTree.forks.find((fork) => fork.nodes.includes(nodeId)) ?? null;
}

/** A track's levels in order: each level's node ids (a fork's two sides share a level). */
export function trackLevels(world: World, track: GrowthCategory): string[][] {
  const levels = new Map<number, string[]>();
  for (const node of world.growthTree.nodes) {
    if (node.category !== track) continue;
    levels.set(node.level, [...(levels.get(node.level) ?? []), node.id]);
  }
  return [...levels.entries()].sort((a, b) => a[0] - b[0]).map(([, ids]) => ids);
}

/** The track's next level (its node ids), or null when every level is open. */
export function nextLevel(
  state: Pick<GameState, "growthNodes">,
  world: World,
  track: GrowthCategory,
): string[] | null {
  return (
    trackLevels(world, track).find((ids) => !ids.some((id) => state.growthNodes.includes(id))) ??
    null
  );
}

/** The PP tier that unlocks a level (GDD v1.54): tiers unlock depth on every track. */
export function levelTier(world: World, level: number): number {
  const tier = world.growthTree.levelTiers.findIndex((last) => level <= last);
  return tier < 0 ? world.growthTree.levelTiers.length : tier + 1;
}

/** The tier a track waits for before its next level (GDD v1.54), or null when nothing holds it. */
export function heldForTier(
  state: Pick<GameState, "growthNodes" | "ppTier">,
  world: World,
  track: GrowthCategory,
): number | null {
  const next = nextLevel(state, world, track)?.[0];
  if (next === undefined) return null;
  const tier = levelTier(world, growthNode(world, next).level);
  return tier > state.ppTier ? tier : null;
}

/** Whether a track is open at the current PP tier (every one from tier 1 since GDD v1.54). */
export function trackOpen(state: Pick<GameState, "ppTier">, world: World, track: GrowthCategory) {
  const tier = categoryUnlockTier(world, track);
  return tier !== null && state.ppTier >= tier;
}

/** How a level stands (GDD v1.44). */
export type LevelStatus =
  /** Open: its effects apply. */
  | "open"
  /** The fork side not taken. */
  | "excluded"
  /** The track's next level, investment flowing toward it. */
  | "next"
  /** A fork whose card waits on the board for a side. */
  | "waiting"
  /** Further along the track, or past what this tier unlocks (GDD v1.54). */
  | "locked";

export function levelStatus(
  state: Pick<GameState, "growthNodes" | "growth" | "ppTier">,
  world: World,
  nodeId: string,
): LevelStatus {
  if (state.growthNodes.includes(nodeId)) return "open";
  const node = growthNode(world, nodeId);
  const fork = forkOf(world, nodeId);
  if (fork?.nodes.some((id) => state.growthNodes.includes(id))) return "excluded";
  if (!trackOpen(state, world, node.category)) return "locked";
  if (fork && state.growth[node.category]?.waiting === fork.id) return "waiting";
  if (levelTier(world, node.level) > state.ppTier) return "locked";
  return nextLevel(state, world, node.category)?.includes(nodeId) ? "next" : "locked";
}

/** The tracks at the start (GDD v1.44): nothing invested, the content's starting dials. */
export function newGrowth(world: World): GrowthState {
  return Object.fromEntries(
    GROWTH_TRACKS.map((track) => [
      track,
      {
        units: 0,
        efficiency: 0,
        sinceLevel: 0,
        dial: world.growthTree.startDials[track] ?? 0,
        waiting: null,
      },
    ]),
  ) as GrowthState;
}
