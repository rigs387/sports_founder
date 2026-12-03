import { describe, expect, it } from "vitest";
import { builder } from "../src/runner/policy";
import {
  applyAction,
  createCampaign,
  defaultGenome,
  defaultGroundName,
  defaultIdentitySetup,
  deserializeSave,
  emptyEvents,
  endTurn,
  foundingClubOf,
  type GameState,
  isDaughterName,
  newAgreement,
  newDirectors,
  newFlagship,
  runTurns,
  SAVE_FORMAT_VERSION,
  SaveError,
  serializeSave,
} from "../src/sim";
import {
  firstAnchor,
  funded,
  migratedChampionship,
  migratedCulture,
  migratedHall,
  migratedLegacy,
  migratedStandouts,
  presetGenome,
  setupFor,
  venueless,
  world,
} from "./helpers";

/** What a format 7 → 8 migration adds: a European flagship at the anchor, starting now. */
function migratedFlagship(
  state: GameState,
): Pick<GameState, "seasonFormat" | "flagship" | "identity"> {
  const anchor = state.countries.find((c) => c.countryId === state.anchorCountryId);
  const flagship = newFlagship(
    world,
    state.seed,
    state.anchorCountryId,
    anchor?.league?.tier ?? "amateur",
    state.quarter,
    state.genome.scoring,
  );
  // Format 16 identity defaults: the anchor's oldest club founds the sport under its own name.
  const club = foundingClubOf(flagship.clubs, state.anchorCountryId);
  const defaults = defaultIdentitySetup(world, state.seed, state.anchorCountryId);
  return {
    seasonFormat: "european",
    flagship,
    identity: {
      sportName: defaults.sportName,
      foundingClubId: club?.id ?? 0,
      groundName: defaultGroundName(world, state.seed, club?.place ?? ""),
      birthplace: defaults.birthplace,
      ethos: defaults.ethos,
      terms: defaults.terms,
      emblem: defaults.emblem,
      family: {
        name: defaults.familyName,
        heads: [
          {
            given: defaults.founderName,
            daughter: isDaughterName(world, state.anchorCountryId, defaults.founderName),
            tookOver: 0,
            handedOver: null,
          },
        ],
      },
    },
  };
}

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
    state = applyAction(funded({ ...state, pp: 500 }), world, {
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

  /** A saved state reduced to the version 2 shape: no leagues, tier track, outcome or history. */
  function asVersion2(state: GameState) {
    const { tierTrack: _t, outcome: _o, landmarks: _l, yearly: _y, rivals: _r, ...rest } = state;
    return {
      ...rest,
      countries: state.countries.map((country) => ({
        countryId: country.countryId,
        fans: country.fans,
      })),
    };
  }

  /** A saved state reduced to the version 3 shape: no rival state, fronts or countermoves. */
  function asVersion3(state: GameState) {
    const { rivals: _r, ...rest } = state;
    return {
      ...rest,
      countries: state.countries.map(({ defense: _d, countermoves: _c, ...country }) => country),
    };
  }

  it("migrates a version 3 save: rival genomes come from content, budgets start empty, nobody is watching", () => {
    const current = playWithPolicy(
      createCampaign(world, setupFor(8, firstAnchor, presetGenome("long-innings"))),
      70,
    );
    expect(current.landmarks.some((l) => l.kind === "rivalEscalated")).toBe(true);
    const v3 = JSON.stringify({ formatVersion: 3, state: asVersion3(current) });
    const loaded = deserializeSave(v3, world);
    expect(loaded.rivals).toStrictEqual(
      world.rivals.map((rival) => ({
        sportId: rival.id,
        genome: rival.genome,
        budget: 0,
        budgetSpent: 0,
        ruleCopyReadyQuarter: 0,
      })),
    );
    for (const country of loaded.countries) {
      expect(country.defense.map((front) => front.level)).toEqual(world.rivals.map(() => "none"));
      expect(country.countermoves).toEqual([]);
    }
    expect(loaded.countries.map((c) => c.fans)).toStrictEqual(current.countries.map((c) => c.fans));
    expect(loaded.countries.map((c) => c.league)).toStrictEqual(
      venueless(current).map((c) => c.league),
    );
    expect(loaded.landmarks).toStrictEqual(current.landmarks);
    expect(loaded.tierTrack).toStrictEqual(current.tierTrack);
    expect(loaded.rng).toStrictEqual(current.rng);
    // A migrated campaign keeps playing, and re-saves in the current format.
    const later = playWithPolicy(loaded, 6);
    expect(JSON.parse(serializeSave(later)).formatVersion).toBe(SAVE_FORMAT_VERSION);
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

  it("migrates a version 1 save (no genome, no focus, no leagues) to the current format", () => {
    const current = runTurns(createCampaign(world, setupFor(5)), world, 10);
    const { genome: _genome, focus: _focus, ...v1State } = asVersion2(current);
    const v1 = JSON.stringify({ formatVersion: 1, state: v1State });
    const loaded = deserializeSave(v1, world);
    expect(loaded.genome).toStrictEqual(defaultGenome(world));
    expect(loaded.focus).toStrictEqual([firstAnchor]);
    expect(loaded.countries.map((c) => c.fans)).toStrictEqual(current.countries.map((c) => c.fans));
    expect(loaded.rng).toStrictEqual(current.rng);
  });

  it("migrates a version 2 save: the anchor gets its founding league, history starts empty", () => {
    const current = runTurns(createCampaign(world, setupFor(6)), world, 12);
    const v2 = JSON.stringify({ formatVersion: 2, state: asVersion2(current) });
    const loaded = deserializeSave(v2, world);
    expect(loaded.genome).toStrictEqual(current.genome);
    expect(loaded.focus).toStrictEqual(current.focus);
    expect(loaded.countries.map((c) => c.fans)).toStrictEqual(current.countries.map((c) => c.fans));
    const anchor = loaded.countries.find((c) => c.countryId === firstAnchor);
    expect(anchor?.league).toMatchObject({ tier: "amateur", health: "healthy" });
    expect(loaded.countries.filter((c) => c.league !== null)).toHaveLength(1);
    expect(loaded.outcome).toBeNull();
    expect(loaded.landmarks).toEqual([]);
    expect(loaded.yearly).toEqual([]);
    // A migrated campaign keeps playing.
    expect(() => runTurns(loaded, world, 4)).not.toThrow();
  });

  it("rejects a save from a newer format version", () => {
    const text = serializeSave(createCampaign(world, setupFor(3)));
    const future = JSON.stringify({ ...JSON.parse(text), formatVersion: SAVE_FORMAT_VERSION + 1 });
    expect(() => deserializeSave(future, world)).toThrow(SaveError);
    expect(() => deserializeSave(future, world)).toThrow(
      new RegExp(`format version ${SAVE_FORMAT_VERSION + 1}`),
    );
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
  const bought = (state: GameState) => state.landmarks.filter((l) => l.kind === "nodeBought");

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

  it("migrates a version 4 save: no nodes owned, everything else kept, same key order", () => {
    const current = playWithPolicy(createCampaign(world, setup), 60);
    expect(current.growthNodes.length).toBeGreaterThan(0);
    const withoutTree: GameState = {
      ...current,
      growthNodes: [],
      landmarks: current.landmarks.filter((l) => l.kind !== "nodeBought"),
    };
    const {
      growthNodes: _g,
      win: _w,
      events: _e,
      seasonFormat: _s,
      flagship: _f,
      identity: _i,
      rules: _r,
      ...v4State
    } = withoutTree;
    const loaded = deserializeSave(JSON.stringify({ formatVersion: 4, state: v4State }), world);
    expect(loaded.growthNodes).toStrictEqual([]);
    expect(serializeSave(loaded)).toBe(
      serializeSave({
        ...withoutTree,
        countries: venueless(withoutTree),
        events: emptyEvents(withoutTree.landmarks.length),
        ...migratedFlagship(withoutTree),
        rules: { amendments: [], proposal: null },
        culture: migratedCulture({ ...withoutTree, ...migratedFlagship(withoutTree) }),
        hallOfFame: migratedHall({ ...withoutTree, ...migratedFlagship(withoutTree) }),
        standouts: migratedStandouts({ ...withoutTree, ...migratedFlagship(withoutTree) }),
        worldChampionship: migratedChampionship({
          ...withoutTree,
          ...migratedFlagship(withoutTree),
        }),
        legacy: migratedLegacy(),
        agreement: newAgreement(withoutTree.seed),
        directors: newDirectors(withoutTree.seed),
      }),
    );
    const later = playWithPolicy(loaded, 6);
    expect(JSON.parse(serializeSave(later)).formatVersion).toBe(SAVE_FORMAT_VERSION);
  });

  it("migrates a version 5 save: the win hold starts from nothing, same key order", () => {
    const current = playWithPolicy(createCampaign(world, setup), 40);
    expect(current.win).toStrictEqual({ atTop: false, turnsHeld: 0, won: null });
    const {
      win: _w,
      events: _e,
      seasonFormat: _s,
      flagship: _f,
      identity: _i,
      rules: _r,
      ...v5State
    } = current;
    const loaded = deserializeSave(JSON.stringify({ formatVersion: 5, state: v5State }), world);
    expect(loaded.win).toStrictEqual({ atTop: false, turnsHeld: 0, won: null });
    const migrated = {
      ...current,
      countries: venueless(current),
      events: emptyEvents(current.landmarks.length),
      ...migratedFlagship(current),
      rules: { amendments: [], proposal: null },
      culture: migratedCulture({ ...current, ...migratedFlagship(current) }),
      hallOfFame: migratedHall({ ...current, ...migratedFlagship(current) }),
      standouts: migratedStandouts({ ...current, ...migratedFlagship(current) }),
      worldChampionship: migratedChampionship({ ...current, ...migratedFlagship(current) }),
      legacy: migratedLegacy(),
      directors: newDirectors(current.seed),
    };
    expect(serializeSave(loaded)).toBe(serializeSave(migrated));
    expect(playWithPolicy(loaded, 6)).toStrictEqual(playWithPolicy(migrated, 6));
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
