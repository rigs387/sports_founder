// Rival news on screen (GDD v1.47 topic 5, build plan 2.38 step 5): the year's rival facts as
// landmarks, the capped toasts told from them, the "contesting" line and measured direction.
import { describe, expect, it } from "vitest";
import {
  countryDirections,
  createCampaign,
  type GameState,
  type Landmark,
  landmarks,
  offerRivalNewsCards,
  rivalNewsLandmarks,
  snapshot,
  standingsSnapshot,
  yearlySnapshot,
} from "../src/sim";
import { eventRecordSchema } from "../src/sim/events-state";
import { countryIndex, setupFor, world } from "./helpers";

// New Zealand: rugby leads, cricket second.
const COUNTRY = "new-zealand";
const index = countryIndex(world, COUNTRY);
const population = world.countries[index]?.population ?? 0;
const base = createCampaign(world, setupFor(1, "germany"));

const sportIndex = (state: GameState, id: string) => state.sports.findIndex((s) => s.id === id);

/** The countries with one sport's fans in one country set by `edit`. */
function edited(
  state: GameState,
  sportId: string,
  edit: (fans: { casual: number; hardcore: number }) => { casual: number; hardcore: number },
  at = index,
): GameState["countries"] {
  const s = sportIndex(state, sportId);
  return state.countries.map((country, c) =>
    c !== at
      ? country
      : {
          ...country,
          fans: country.fans.map((fans, i) => (i === s ? { ...fans, ...edit(fans) } : fans)),
        },
  );
}

/** The base state with one year recorded, as the countries stand. */
const recorded: GameState = { ...base, yearly: [yearlySnapshot(base, 2026)] };

describe("rival news facts (GDD v1.47 topic 5)", () => {
  it("has no news in the first year, with no record to compare with", () => {
    const countries = edited(base, "cricket", (f) => ({ ...f, hardcore: f.hardcore * 5 }));
    expect(rivalNewsLandmarks(base, countries, world, 4, 2026)).toEqual([]);
  });

  it("records a rival taking a country's first place from the old leader", () => {
    const countries = edited(recorded, "cricket", (f) => ({ ...f, hardcore: f.hardcore * 5 }));
    const found = rivalNewsLandmarks(recorded, countries, world, 8, 2027);
    expect(found).toContainEqual(
      landmarks.rivalLeads(recorded.turn, 8, COUNTRY, "cricket", "rugby"),
    );
    expect(found.filter((l) => l.kind === "rivalLeads")).toHaveLength(1);
  });

  it("records a break-in once, only where the rival began below the meaningful share", () => {
    const line = world.config.rivalAI.meaningfulHardcoreShare * population;
    const s = recorded.countries[index]?.fans.findIndex(
      (fans, i) => recorded.sports[i]?.kind === "rival" && fans.hardcore < line / 2,
    );
    const rival = recorded.sports[s ?? -1]?.id ?? "";
    expect(rival).not.toBe("");
    const countries = edited(recorded, rival, (f) => ({ ...f, hardcore: Math.ceil(line * 1.2) }));
    const breaks = (state: GameState) =>
      rivalNewsLandmarks(state, countries, world, 8, 2027).filter(
        (l) => l.kind === "rivalBreaksIn",
      );
    expect(breaks(recorded)).toEqual([landmarks.rivalBreaksIn(recorded.turn, 8, COUNTRY, rival)]);
    const told = {
      ...recorded,
      landmarks: [landmarks.rivalBreaksIn(1, 4, COUNTRY, rival)],
    };
    expect(breaks(told)).toEqual([]);
    // Rugby began far above the line: growing there is never a break-in.
    const rugby = edited(recorded, "rugby", (f) => ({ ...f, hardcore: f.hardcore * 2 }));
    expect(
      rivalNewsLandmarks(recorded, rugby, world, 8, 2027).filter((l) => l.kind === "rivalBreaksIn"),
    ).toEqual([]);
  });

  it("records a sport passing another worldwide", () => {
    const world0 = standingsSnapshot(recorded, world).sports.filter((s) => s.sportId !== "player");
    const [upper, lower] = world0.slice(-2);
    if (!upper || !lower) throw new Error("Need two rivals");
    // Lift the lower sport everywhere well past the upper one.
    const s = sportIndex(recorded, lower.sportId);
    const factor = (upper.fandomScore / Math.max(1, lower.fandomScore)) * 1.5;
    const countries = recorded.countries.map((country) => ({
      ...country,
      fans: country.fans.map((fans, i) =>
        i === s
          ? {
              ...fans,
              casual: Math.round(fans.casual * factor),
              hardcore: Math.round(fans.hardcore * factor),
            }
          : fans,
      ),
    }));
    const passes = rivalNewsLandmarks(recorded, countries, world, 8, 2027).filter(
      (l) => l.kind === "sportPassed" && l.sportId === lower.sportId,
    );
    expect(passes).toContainEqual(
      landmarks.sportPassed(recorded.turn, 8, lower.sportId, upper.sportId, 2027),
    );
    const marks = standingsSnapshot({ ...recorded, landmarks: passes }, world).passes;
    expect(marks).toEqual([{ year: 2027, sportId: lower.sportId, passedId: upper.sportId }]);
  });
});

describe("rival news toasts (GDD v1.47 topic 5.1)", () => {
  /** The base state with the player holding `fans` casual fans in each listed country. */
  function withPlayer(countryIds: string[], fans = 50_000): GameState {
    return {
      ...base,
      countries: base.countries.map((country) =>
        countryIds.includes(country.countryId)
          ? { ...country, fans: country.fans.map((f, i) => (i === 0 ? { ...f, casual: fans } : f)) }
          : country,
      ),
    };
  }
  const offer = (state: GameState, recent: Landmark[]) =>
    offerRivalNewsCards(state, world, recent, state.events).pending.map((event) => [
      event.templateId,
      event.countryId,
      event.facts.rivalNews,
    ]);

  it("tells news only in the player's markets, in the rival's voice", () => {
    const state = withPlayer([COUNTRY]);
    const news = [
      landmarks.rivalLeads(1, 8, COUNTRY, "cricket", "rugby"),
      landmarks.rivalLeads(1, 8, "japan", "soccer", "baseball"),
    ];
    const pending = offerRivalNewsCards(state, world, news, state.events).pending;
    expect(pending).toHaveLength(1);
    expect(pending[0]?.templateId).toBe("rival-new-leader");
    expect(pending[0]?.facts.rivalId).toBe("cricket");
    expect(pending[0]?.facts.rivalNews).toEqual({ sportId: "cricket", otherId: "rugby" });
  });

  it("writes a news record that a loaded save re-serializes byte for byte", () => {
    const state = withPlayer([COUNTRY]);
    const news = [landmarks.rivalLeads(1, 8, COUNTRY, "cricket", "rugby")];
    const record = offerRivalNewsCards(state, world, news, state.events).pending[0];
    expect(record).toBeDefined();
    expect(JSON.stringify(eventRecordSchema.parse(record))).toBe(JSON.stringify(record));
  });

  it("caps a year's news, passes first, and keeps a flipping race to its cooldown", () => {
    const state = withPlayer([COUNTRY, "australia", "england"]);
    const news = [
      landmarks.rivalLeads(1, 8, COUNTRY, "cricket", "rugby"),
      landmarks.rivalBreaksIn(1, 8, "england", "basketball"),
      landmarks.rivalLeads(1, 8, "australia", "rugby", "cricket"),
      landmarks.sportPassed(1, 8, "player", "rugby", 2027),
    ];
    const told = offer(state, news);
    expect(told).toHaveLength(world.events.settings.rivalNews.perYear);
    expect(told[0]?.[0]).toBe("sport-passed");
    expect(told[0]?.[2]).toEqual({ sportId: "player", otherId: "rugby" });
    // The new-leader card told in New Zealand last turn is not told there again within its cooldown.
    const cooled = {
      ...state,
      turn: 5,
      events: { ...state.events, offered: { [`rival-new-leader/${COUNTRY}`]: 4 } },
    };
    expect(offer(cooled, [landmarks.rivalLeads(5, 24, COUNTRY, "rugby", "cricket")])).toEqual([]);
  });
});

describe("contesting and direction on the country card (GDD v1.47 topics 5.2, 5.3)", () => {
  it("lists a rival's escalated fronts against other rivals", () => {
    const state: GameState = {
      ...base,
      countries: base.countries.map((country, c) =>
        c !== index
          ? country
          : {
              ...country,
              contests: [
                {
                  sportId: "rugby",
                  targetId: "cricket",
                  level: "defending",
                  pressure: 0.3,
                  quartersAtLevel: 2,
                  calmQuarters: 0,
                },
                {
                  sportId: "rugby",
                  targetId: "soccer",
                  level: "none",
                  pressure: 0.05,
                  quartersAtLevel: 0,
                  calmQuarters: 0,
                },
              ],
            },
      ),
    };
    const card = snapshot(state, world).countries[index];
    expect(card?.rivals.find((r) => r.sportId === "rugby")?.contesting).toEqual(["cricket"]);
    expect(card?.rivals.find((r) => r.sportId === "cricket")?.contesting).toEqual([]);
  });

  it("measures direction over the window from the yearly records", () => {
    const { directionYears, steadyShare } = world.config.standings;
    const years = Array.from({ length: directionYears }, (_, i) => yearlySnapshot(base, 2026 + i));
    expect(countryDirections({ ...base, yearly: years }, world, index)).toEqual({});
    const now = edited(base, "cricket", (f) => ({
      casual: Math.round(f.casual * 1.5),
      hardcore: Math.round(f.hardcore * 1.5),
    }));
    const rugbyDown = edited({ ...base, countries: now }, "rugby", (f) => ({
      casual: Math.round(f.casual * 0.8),
      hardcore: Math.round(f.hardcore * 0.8),
    }));
    const state = {
      ...base,
      yearly: [...years, yearlySnapshot({ countries: rugbyDown }, 2026 + directionYears)],
    };
    const directions = countryDirections(state, world, index);
    expect(directions.cricket?.direction).toBe("rising");
    expect(directions.rugby?.direction).toBe("falling");
    expect(directions.soccer?.direction).toBe("steady");
    expect(Math.abs(directions.soccer?.change ?? 1)).toBeLessThanOrEqual(steadyShare);
    const sports = standingsSnapshot({ ...state, countries: rugbyDown }, world).sports;
    expect(sports.find((s) => s.sportId === "soccer")?.direction).toBe("steady");
  });
});
