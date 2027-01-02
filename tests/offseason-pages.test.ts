import { describe, expect, it } from "vitest";
import en from "../src/renderer/src/i18n/locales/en.json";
import { NOTE_IDS, noteOpens } from "../src/renderer/src/notes/notes";
import { needAnswer, offseasonMatters, PAGES, pageOf } from "../src/renderer/src/offseason/matters";
import { runBot } from "../src/runner/policy";
import { applyAction, createCampaign, endTurn, type GameState, snapshot } from "../src/sim";
import { setupFor, world } from "./helpers";

const lines = en.offseason.lines as Record<string, Record<string, string>>;
const has = (id: string, line: string) =>
  lines[id] !== undefined &&
  Object.keys(lines[id]).some((key) => key.replace(/_(one|other)$/, "") === line);

/** Plays the builder from Finland, looking at every turn. */
function play(turns: number, look: (state: GameState) => boolean): GameState {
  let state = createCampaign(world, setupFor(18, "finland"));
  for (let turn = 0; turn < turns; turn += 1) {
    if (look(state)) return state;
    state = endTurn(runBot("builder", state, world).state, world);
  }
  return state;
}

describe("the offseason's pages (GDD v1.64)", () => {
  // One campaign, looked at for every test: about seventeen years.
  const missing = new Set<string>();
  const opened = new Map<string, number>();
  let talks: GameState | null = null;
  play(72, (state) => {
    const view = snapshot(state, world);
    for (const matter of offseasonMatters(view))
      if (!has(matter.id, matter.line)) missing.add(`${matter.id}.${matter.line}`);
    for (const id of NOTE_IDS)
      if (!opened.has(id) && noteOpens(id, view)) opened.set(id, state.turn);
    if (view.agreement.talksOpen) talks ??= state;
    return false;
  });

  it("gives every matter one page and every line its words", () => {
    const all = PAGES.flatMap((page) => page.matters);
    expect(new Set(all).size).toBe(all.length);
    for (const page of PAGES) for (const id of page.matters) expect(pageOf(id)).toBe(page.id);
    expect([...missing]).toEqual([]);
  });

  it("waits for the players' agreement until it is settled, and never outside the offseason", () => {
    expect(needAnswer(snapshot(createCampaign(world, setupFor(18, "finland")), world))).toEqual([]);
    if (!talks) throw new Error("The players' talks never opened.");
    const view = snapshot(talks, world);
    expect(needAnswer(view)).toContain("agreement");
    if (!view.agreement.ask) throw new Error("The union asks for nothing.");
    const signed = applyAction(talks, world, {
      type: "proposeAgreement",
      terms: view.agreement.ask,
    });
    expect(needAnswer(snapshot(signed, world))).not.toContain("agreement");
    expect(signed.agreement.stoppageSeason).toBe(null);
  });

  it("opens the notes one by one, each with its words", () => {
    const words = en.notes as unknown as Record<
      string,
      { title: string; body: string; line: string }
    >;
    for (const id of NOTE_IDS) {
      expect(words[id]?.title && words[id]?.line, id).toBeTruthy();
      expect(words[id]?.body.split(" ").length, id).toBeLessThan(60);
    }
    expect(
      [...opened]
        .filter(([, turn]) => turn <= 1)
        .map(([id]) => id)
        .sort(),
    ).toEqual(["focus", "growth"]);
    expect(opened.get("agreement")).toBeGreaterThan(opened.get("stars") ?? 999);
  });
});
