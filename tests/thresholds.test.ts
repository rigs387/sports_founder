import { describe, expect, it } from "vitest";
import { growthTreeFileSchema, steepenThresholds } from "../src/content";
import { world } from "./helpers";

// Thresholds follow the campaign, not the clock (GDD v1.44 item 13): each level's quarters rise
// with the level by config, applied once at load.

describe("growth thresholds", () => {
  const tree = { ...world.growthTree, thresholds: { base: 2, steepFrom: 3, growth: 1.5 } };
  const first = world.growthTree.nodes[0];
  if (!first) throw new Error("no growth nodes");
  const node = (level: number) => ({ ...first, level, quarters: 1 });

  it("multiply by the base, and by growth for every level from steepFrom on", () => {
    const steep = steepenThresholds({ ...tree, nodes: [node(1), node(3), node(5)] });
    expect(steep.nodes.map((n) => n.quarters)).toEqual([2, 2, 2 * 1.5 ** 2]);
  });

  it("rise level by level in the shipped tree, applied once at load", () => {
    const { base, steepFrom, growth } = world.growthTree.thresholds;
    const id = "backyard-clinics";
    const loaded = world.growthTree.nodes.find((n) => n.id === id);
    if (!loaded) throw new Error("no level 1 node");
    // Written as 0.6 quarters in content/growth-tree.yaml.
    expect(loaded.quarters).toBeCloseTo(
      0.6 * base * growth ** Math.max(0, loaded.level - steepFrom),
    );
  });

  it("reject a growth below 1", () => {
    const bad = { ...world.growthTree, thresholds: { base: 1, steepFrom: 1, growth: 0.9 } };
    expect(growthTreeFileSchema.safeParse(bad).success).toBe(false);
  });
});
