import { describe, expect, it } from "vitest";
import {
  checkInvariants,
  createCampaign,
  deserializeSave,
  eventRecordSchema,
  type GameState,
  type Landmark,
  landmarks,
  offerRivalNewsCards,
  poachingRates,
  type RivalTradition,
  rivalTraditionShelter,
  runTurns,
  serializeSave,
  snapshot,
  updateRivalTraditions,
} from "../src/sim";
import { countryIndex, setupFor, withConfig, world } from "./helpers";

// Rival traditions (GDD v1.50 topic 4, build plan 2.41 step 5): what makes one, what ends one, the
// limit, the news, and that no fan number moves while the shelter is off.

const settings = world.config.rivalTraditions;
const start = createCampaign(world, setupFor(4, "nigeria"));
const soccer = start.sports.findIndex((s) => s.id === "soccer");

/** The turn that ends at `quarter`, with these facts recorded in it. */
function turn(state: GameState, quarter: number, facts: Landmark[] = []): GameState {
  return updateRivalTraditions(
    { ...state, quarter, landmarks: [...state.landmarks, ...facts] },
    world,
    quarter - 1,
  );
}
const retook = (quarter: number, countryId: string, sportId = "soccer") =>
  landmarks.rivalLeads(1, quarter, countryId, sportId, "player");
const born = (state: GameState) => state.rivalTraditions.list.filter((t) => t.moment !== "start");
const named = (state: GameState, name: string) =>
  state.rivalTraditions.list.find((t) => t.name === name) as RivalTradition;

describe("rival traditions", () => {
  it("begin with every rival's starting set, all living", () => {
    const { rivals } = world.names.traditions;
    expect(start.rivalTraditions.list.map((t) => t.name).sort()).toEqual(
      Object.values(rivals)
        .flat()
        .map((t) => t.name)
        .sort(),
    );
    expect(start.rivalTraditions.list.every((t) => t.lost === null)).toBe(true);
  });

  it("are born from a home championship, a legend and #1 taken back, never in a small country", () => {
    const legend = { ...start.rivalStars.active[0], id: 900, leftYear: 2040, name: "Riley Hart" };
    const edition = {
      sportId: "soccer",
      quarter: 57,
      hostId: "mexico",
      championId: "mexico",
      mvpId: 900,
      breakthrough: false,
    };
    const facts: GameState = {
      ...start,
      rivalStars: {
        ...start.rivalStars,
        past: [legend as (typeof start.rivalStars.past)[number]],
        championships: [edition, { ...edition, championId: "japan", sportId: "rugby" }],
      },
    };
    const after = turn(facts, 57, [
      landmarks.rivalLegendRetired(1, 57, { id: 900, countryId: "australia", sportId: "rugby" }),
      retook(57, "germany"),
      retook(57, "malta"),
      landmarks.rivalLeads(1, 57, "france", "soccer", "rugby"),
    ]);
    expect(born(after)).toMatchObject([
      { moment: "home", type: "venue", countryId: "mexico" },
      { moment: "legend", type: "legacy", countryId: "australia", name: "Hart" },
      { moment: "retook", type: "chant", countryId: "germany" },
    ]);
    // Nothing is born twice from the same facts, and the same moment again only renews.
    expect(born(turn(after, 58))).toHaveLength(3);
    const again = turn(after, 60, [retook(60, "germany")]);
    expect(born(again)).toHaveLength(3);
    expect(born(again)[2]?.renewedQuarter).toBe(60);
  });

  it("go down with their league, or when 40% of their best hardcore following is gone", () => {
    const gone = turn(start, 6, [
      landmarks.rivalLeagueCollapsed(1, 6, "argentina", "soccer", "professional", "minor-pro"),
    ]);
    expect(named(gone, "the River Derby").lost).toEqual({ quarter: 6, reason: "collapse" });
    expect(named(gone, "the Old Ground").lost).toBeNull();

    const shrunk = (share: number): GameState => ({
      ...start,
      countries: start.countries.map((c) =>
        c.countryId === "argentina"
          ? {
              ...c,
              fans: c.fans.map((f, i) =>
                i === soccer ? { ...f, hardcore: Math.floor(f.hardcore * share) } : f,
              ),
            }
          : c,
      ),
    });
    expect(named(turn(shrunk(0.65), 8), "the River Derby").lost).toBeNull();
    // Read at a year's end only.
    expect(named(turn(shrunk(0.5), 7), "the River Derby").lost).toBeNull();
    const faded = turn(shrunk(0.5), 8);
    expect(named(faded, "the River Derby").lost).toEqual({ quarter: 8, reason: "fans" });
    expect(faded.landmarks.at(-1)).toMatchObject({ kind: "rivalTraditionLost", reason: "fans" });
  });

  it("keep six born in play: a seventh pushes out the stalest, never a starting one", () => {
    const homes = ["germany", "france", "spain", "italy", "portugal", "netherlands"];
    let state = homes.reduce((s, id, i) => turn(s, 5 + i, [retook(5 + i, id)]), start);
    // Germany's is the oldest, but renewed: France's goes.
    state = turn(state, 12, [retook(12, "germany")]);
    state = turn(state, 13, [retook(13, "japan")]);
    const living = born(state).filter((t) => t.lost === null);
    expect(living).toHaveLength(settings.perRival);
    expect(born(state).find((t) => t.countryId === "france")?.lost?.reason).toBe("faded");
    expect(state.rivalTraditions.list.filter((t) => t.moment === "start" && t.lost)).toEqual([]);
    expect(new Set(born(state).map((t) => t.name)).size).toBe(7);
    expect(checkInvariants(state, world)).toEqual([]);
  });

  it("are told with their moment, and lost ones once: with a big league's collapse or alone", () => {
    const tell = (state: GameState) =>
      offerRivalNewsCards(
        {
          ...state,
          countries: state.countries.map((c) => ({
            ...c,
            fans: c.fans.map((f, i) => (i === 0 ? { ...f, casual: 50_000 } : f)),
          })),
        },
        world,
        state.landmarks.filter((l) => l.quarter === state.quarter),
        { ...state.events, pending: [] },
      ).pending;
    const [leads] = tell(turn(start, 8, [retook(8, "germany")]));
    // First place lost in a big market is a front page (GDD v1.55), and still names the tradition.
    expect(leads?.templateId).toBe("market-lost");
    expect(leads?.facts.rivalNews?.born?.moment).toBe("retook");
    const collapse = (tier: "professional" | "semi-pro") =>
      tell(
        turn(start, 8, [
          landmarks.rivalLeagueCollapsed(1, 8, "argentina", "soccer", tier, "amateur"),
        ]),
      );
    const big = collapse("professional");
    expect(big.map((e) => e.templateId)).toEqual(["rival-league-collapsed"]);
    expect(big[0]?.facts.rivalNews?.lost).toEqual([{ moment: "start", name: "the River Derby" }]);
    const small = collapse("semi-pro");
    expect(small.map((e) => e.templateId)).toEqual(["rival-tradition-lost"]);
    expect(small[0]?.facts.rivalNews?.lostTo).toBe("collapse");
    for (const event of [leads, big[0], small[0]])
      expect(JSON.stringify(eventRecordSchema.parse(event))).toBe(JSON.stringify(event));
  });

  it("change no fan number while the shelter is off, and only the player's pull when it is on", () => {
    const bare: GameState = { ...start, rivalTraditions: { nextId: 1, list: [] } };
    expect(runTurns(bare, world, 60).countries).toEqual(runTurns(start, world, 60).countries);

    expect(rivalTraditionShelter(start, world, "argentina")).toBeNull();
    const on = withConfig(world, (config) => {
      config.rivalTraditions.shelter = { perTradition: 0.1, max: 0.2 };
    });
    const index = countryIndex(world, "argentina");
    const country = start.countries[index];
    const population = world.countries[index]?.population ?? 1;
    if (!country) throw new Error("no Argentina");
    const shelter = rivalTraditionShelter(start, on, "argentina");
    const pulled = (playerHardcore: number, sheltered: boolean) =>
      poachingRates(
        {
          ...country,
          fans: country.fans.map((f, i) => (i === 0 ? { ...f, hardcore: playerHardcore } : f)),
        },
        start.sports,
        population,
        on.config,
        sheltered ? shelter : null,
      );
    expect(pulled(0, true)).toEqual(pulled(0, false));
    const [open, held] = [pulled(1e6, false), pulled(1e6, true)];
    const own = pulled(0, false)[soccer] ?? 0;
    expect((held[soccer] ?? 0) - own).toBeCloseTo(((open[soccer] ?? 0) - own) * 0.9, 10);
    expect(held[0]).toBe(open[0]);
  });

  it("are saved and shown, and an older save begins with the starting set", () => {
    const played = turn(start, 8, [retook(8, "germany")]);
    const saved = serializeSave(played);
    expect(serializeSave(deserializeSave(saved, world))).toBe(saved);
    const song = snapshot(played, world).rivalTraditions.at(-1);
    expect(song).toMatchObject({ countryId: "germany", moment: "retook", bornYear: 2027 });
    const { rivalTraditions: _, ...older } = JSON.parse(saved).state;
    const loaded = deserializeSave(
      JSON.stringify({ formatVersion: JSON.parse(saved).formatVersion, state: older }),
      world,
    );
    expect(born(loaded)).toEqual([]);
    expect(loaded.rivalTraditions.list).toHaveLength(start.rivalTraditions.list.length);
  });
});
