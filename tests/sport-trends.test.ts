// The rival sports' real trends (GDD v1.47 topic 3, build plan 2.38 step 1): the build script
// rebuilds exactly what is on disk, and refuses a data file it cannot source.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSportTrends, PATHS, readInputs } from "../scripts/build-sport-trends";

describe("sport trends build", () => {
  it("rebuilds the shipped content and review exactly, so a second run changes nothing", () => {
    const inputs = readInputs();
    const once = buildSportTrends(inputs);
    expect(once.sports).toBe(inputs.sports);
    expect(once.sources).toBe(inputs.sources);
    expect(once.review).toBe(readFileSync(PATHS.review, "utf8"));
    const twice = buildSportTrends({ ...inputs, sports: once.sports, sources: once.sources });
    expect(twice).toEqual(once);
  });

  it("refuses a rate with no source and a rate outside the config bounds", () => {
    const inputs = readInputs();
    const data = inputs.data
      .replace(
        /united-states: \[0\.04, "survey: Gallup[^\n]*/,
        'united-states: [0.04, "none", "-", "no evidence of change"]',
      )
      .replace(/japan: \[0\.04, "proxy: B\.League/, 'japan: [0.09, "proxy: B.League');
    expect(data).not.toBe(inputs.data);
    expect(() => buildSportTrends({ ...inputs, data })).toThrow(
      /soccer\.united-states: a rate of 0\.04 with no source[\s\S]*basketball\.japan: rate 0\.09 outside/,
    );
  });
});
