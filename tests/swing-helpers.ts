import type { GameState, World } from "../src/sim";
import { offerSwingCards } from "../src/sim/swing-cards";
import { grudge } from "../src/sim/swings";

/** Puts the decision of the running slump's height on the board. */
export function offerSwing(state: GameState, world: World): { state: GameState; eventId: number } {
  const start = state.landmarks.find((l) => l.kind === "swing");
  if (start?.kind !== "swing") throw new Error("no boom or slump is running");
  const height = { ...start, facts: { ...start.facts, chapter: "height" as const } };
  const events = offerSwingCards(state, world, [height], state.events);
  const eventId = events.pending.find((e) => e.templateId === "swing-chance")?.id;
  if (eventId === undefined) throw new Error("no chance was offered");
  return { state: { ...state, events }, eventId };
}

export const grudgeOf = (state: GameState, world: World): number =>
  grudge(state, world, "france", "soccer").intensity;
