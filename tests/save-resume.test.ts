import { describe, expect, it } from "vitest";
import { builder } from "../src/runner/policy";
import {
  applyAction,
  createCampaign,
  deserializeSave,
  endTurn,
  type GameState,
  runTurns,
  SAVE_FORMAT_VERSION,
  SaveError,
  serializeSave,
} from "../src/sim";
import { firstAnchor, funded, presetGenome, setupFor, world } from "./helpers";

const TOTAL_TURNS = 90;

/** Plays turns with the builder bot acting first (legal actions only), until the end if sooner. */
function playWithPolicy(state: GameState, turns: number): GameState {
  let current = state;
  for (let i = 0; i < turns && current.outcome === null; i += 1) {
    current = endTurn(builder(current, world).state, world);
  }
  return current;
}

describe("save and resume", () => {
  it.each([
    [1, 37],
    [17, 5],
    [4471, 61],
  ])("seed %i saved after turn %i and resumed matches an uninterrupted run", (seed, saveAfter) => {
    const setup = setupFor(seed, firstAnchor, presetGenome("long-innings"));

    const uninterrupted = playWithPolicy(createCampaign(world, setup), TOTAL_TURNS);

    const midway = playWithPolicy(createCampaign(world, setup), saveAfter);
    const saveText = serializeSave(midway);
    const resumed = playWithPolicy(deserializeSave(saveText, world), TOTAL_TURNS - saveAfter);

    expect(resumed).toStrictEqual(uninterrupted);
    expect(serializeSave(resumed)).toBe(serializeSave(uninterrupted));
    // The save must have carried real genome, focus, spread, league and history state.
    // The bot may amend rules (GDD v1.20): the genome is the setup's with each amendment applied.
    const amended = { ...setup.genome };
    for (const a of midway.rules.amendments) Object.assign(amended, { [a.axis]: a.to });
    expect(midway.genome).toStrictEqual(amended);
    expect(midway.focus.length).toBeGreaterThanOrEqual(1);
    expect(
      uninterrupted.countries.filter((c) => (c.fans[0]?.casual ?? 0) > 0).length,
    ).toBeGreaterThan(3);
    expect(uninterrupted.countries.filter((c) => c.league !== null).length).toBeGreaterThan(1);
    expect(uninterrupted.landmarks.length).toBeGreaterThan(2);
    expect(uninterrupted.yearly.length).toBeGreaterThan(10);
    expect(uninterrupted.ppTier).toBeGreaterThan(1);
  });

  it("a loaded save re-serializes byte-identically, including RNG, genome and focus", () => {
    let state = runTurns(createCampaign(world, setupFor(3)), world, 25);
    state = applyAction(funded({ ...state }), world, {
      type: "assignFocus",
      slot: 0,
      countryId: "czechia",
    });
    const text = serializeSave(state);
    const loaded = deserializeSave(text, world);
    expect(loaded.rng).toStrictEqual(state.rng);
    expect(loaded.genome).toStrictEqual(state.genome);
    expect(loaded.focus[0]).toBe("czechia");
    expect(loaded.focus).toStrictEqual(state.focus);
    expect(serializeSave(loaded)).toBe(text);
  });

  it("every save records its format version", () => {
    const text = serializeSave(createCampaign(world, setupFor(3)));
    expect(JSON.parse(text).formatVersion).toBe(SAVE_FORMAT_VERSION);
  });

  it("resumes identically from a turn with escalated rivals, spent budgets and countermoves in effect", () => {
    const setup = setupFor(4471, firstAnchor, presetGenome("long-innings"));
    const rivalsActive = (state: GameState) =>
      state.countries.some((c) => c.countermoves.length > 0) &&
      state.countries.some((c) => c.defense.some((front) => front.level !== "none")) &&
      state.rivals.some((rival) => rival.budgetSpent > 0);
    let midway = createCampaign(world, setup);
    let saveAfter = 0;
    while (saveAfter < 150 && midway.outcome === null && !rivalsActive(midway)) {
      midway = playWithPolicy(midway, 1);
      saveAfter += 1;
    }
    expect(rivalsActive(midway)).toBe(true);

    const uninterrupted = playWithPolicy(createCampaign(world, setup), saveAfter + 40);
    const resumed = playWithPolicy(deserializeSave(serializeSave(midway), world), 40);
    expect(resumed).toStrictEqual(uninterrupted);
    expect(serializeSave(resumed)).toBe(serializeSave(uninterrupted));
    // The continuation kept the rival AI busy, so resumed rival state was really exercised.
    expect(
      uninterrupted.landmarks
        .slice(midway.landmarks.length)
        .some((l) => l.kind === "rivalCountermove"),
    ).toBe(true);
  });

  it("rejects a save with an unknown escalation level or a countermove by a sport that is not a rival", () => {
    const save = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save.state.countries[0].defense[0].level = "furious";
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(
      /state\.countries\[0\]\.defense\[0\]\.level/,
    );
    const save2 = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save2.state.countries[0].countermoves = [
      { kind: "mediaBlitz", sportId: "curling", endQuarter: 9 },
    ];
    expect(() => deserializeSave(JSON.stringify(save2), world)).toThrow(/curling/);
  });

  it("rejects a save from a newer format version", () => {
    const text = serializeSave(createCampaign(world, setupFor(3)));
    const future = JSON.stringify({ ...JSON.parse(text), formatVersion: SAVE_FORMAT_VERSION + 1 });
    expect(() => deserializeSave(future, world)).toThrow(SaveError);
    expect(() => deserializeSave(future, world)).toThrow(
      new RegExp(`format version ${SAVE_FORMAT_VERSION + 1}`),
    );
  });

  it("refuses every save older than format 37, with no migration (GDD v1.45)", () => {
    expect(SAVE_FORMAT_VERSION).toBe(38);
    const text = serializeSave(createCampaign(world, setupFor(3)));
    for (const version of [1, 36]) {
      const old = JSON.stringify({ ...JSON.parse(text), formatVersion: version });
      expect(() => deserializeSave(old, world)).toThrow(
        new RegExp(`format version ${version}; this build reads version 38 and has no migration`),
      );
    }
  });

  it("migrates a format 37 save: no rival-against-rival fronts yet (GDD v1.47)", () => {
    const state = createCampaign(world, setupFor(3));
    const old = JSON.parse(serializeSave(state));
    old.formatVersion = 37;
    for (const country of old.state.countries) delete country.contests;
    expect(serializeSave(deserializeSave(JSON.stringify(old), world))).toBe(serializeSave(state));
  });

  it("rejects a save whose league is invalid, naming the field", () => {
    const save = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save.state.countries[0].league.health = "thriving";
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(
      /state\.countries\[0\]\.league\.health/,
    );
  });

  it("rejects a corrupted save and names the bad field", () => {
    const save = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save.state.countries[0].fans[1].casual = -5;
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(
      /state\.countries\[0\]\.fans\[1\]\.casual/,
    );
  });

  it("rejects a save with an invalid genome option", () => {
    const save = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save.state.genome.surface = "water";
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(/state\.genome\.surface/);
  });

  it("rejects a save whose focus does not fit the tier or content", () => {
    const save = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    save.state.focus = ["atlantis"];
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(/atlantis/);
    save.state.focus = [firstAnchor, firstAnchor];
    expect(() => deserializeSave(JSON.stringify(save), world)).toThrow(/focus slot/);
  });

  it("rejects a save that does not match the current content", () => {
    const text = serializeSave(createCampaign(world, setupFor(3)));
    const reordered = { ...world, countries: [...world.countries].reverse() };
    expect(() => deserializeSave(text, reordered)).toThrow(/does not fit the current game content/);
  });
});

describe("saves with the growth tree (format 5)", () => {
  const setup = setupFor(4471, firstAnchor, presetGenome("long-innings"));
  const bought = (state: GameState) => state.landmarks.filter((l) => l.kind === "levelOpened");

  it("resumes identically when the bot bought nodes before the save and keeps buying after", () => {
    let midway = createCampaign(world, setup);
    let saveAfter = 0;
    while (bought(midway).length < 4 && saveAfter < 160) {
      midway = playWithPolicy(midway, 1);
      saveAfter += 1;
    }
    expect(bought(midway).length).toBeGreaterThanOrEqual(4);
    expect(new Set(bought(midway).map((l) => l.turn)).size).toBeGreaterThan(1);

    // Play on until the next node is bought rather than for a fixed number of turns: how long a
    // fifth node takes is a balance value, and pinning it here would make this test fail whenever
    // growth is retuned, without telling anyone what actually broke.
    let extraTurns = 0;
    let probe = midway;
    while (bought(probe).length <= bought(midway).length && extraTurns < 160) {
      probe = playWithPolicy(probe, 1);
      extraTurns += 1;
    }
    expect(bought(probe).length).toBeGreaterThan(bought(midway).length);

    const uninterrupted = playWithPolicy(createCampaign(world, setup), saveAfter + extraTurns);
    const resumed = playWithPolicy(deserializeSave(serializeSave(midway), world), extraTurns);
    expect(resumed).toStrictEqual(uninterrupted);
    expect(serializeSave(resumed)).toBe(serializeSave(uninterrupted));
    expect(bought(uninterrupted).length).toBeGreaterThan(bought(midway).length);
    expect(uninterrupted.growthNodes).toStrictEqual(bought(uninterrupted).map((l) => l.nodeId));
  });

  it("rejects a save with an unknown node, both sides of a fork, or a node before its prerequisite", () => {
    const base = JSON.parse(serializeSave(createCampaign(world, setupFor(3))));
    const load = (nodes: string[]) =>
      deserializeSave(
        JSON.stringify({ ...base, state: { ...base.state, growthNodes: nodes } }),
        world,
      );
    expect(() => load(["hall-of-fame"])).toThrow(/"hall-of-fame" is not in the growth tree/);
    const toFork = ["backyard-clinics", "weekend-leagues", "word-of-mouth"];
    expect(() => load([...toFork, "cheap-gear", "premium-gear"])).toThrow(
      /both owned in fork gear/,
    );
    expect(() => load(["weekend-leagues", "backyard-clinics"])).toThrow(
      /bought before its prerequisite "backyard-clinics"/,
    );
    expect(() => load([...toFork, "fan-meetups"])).toThrow(/before a side of the fork/);
    expect(load(["backyard-clinics", "weekend-leagues"]).growthNodes).toHaveLength(2);
  });
});
