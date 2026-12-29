import type { EventRecord, EventState } from "./events-state";
import { answerSaves, fansOf } from "./reversals";
import { type GameState, type Landmark, PLAYER_INDEX, type Reversal, type World } from "./types";

// A reversal's cards (GDD v1.49, tech plan 2.40 step 3), told from its landmarks; none takes a
// slot. The start and the turning point are decisions: the cause's own card (`start`), then the
// same card at late prices if it was let run (`late`), or keep going or pull out (`holding`). The
// spread and the end are news. A card gives the fans at risk as a range, never the exact number.

type Told = NonNullable<EventRecord["facts"]["reversal"]>;

/** The player's fans at risk over the reversal's life, low to high. */
function atRisk(
  world: World,
  reversal: Reversal,
  region: number,
  chapter: "start" | "turning",
): { low: number; high: number } {
  const { low, high } = world.config.reversals.risk[chapter];
  const left = 1 - answerSaves(reversal.answer, world.config);
  return { low: Math.round(region * low * left), high: Math.round(region * high * left) };
}

const NEWS = { low: 0, high: 0, answer: null };

/** Offers the cards the recent landmarks call for, oldest fact first. */
export function offerReversalCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  const offer = (
    tells: string,
    countryId: string,
    quarter: number,
    sportId: string | null,
    told: Told,
  ) => {
    const card = world.events.cards.find((c) => c.reversal === tells);
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans) return;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId,
      turn: state.turn,
      quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: sportId,
        season: null,
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        legacy: null,
        stoppage: null,
        reversal: told,
      },
      resolution: null,
    });
  };
  const running = (id: number) => state.reversals.running.find((r) => r.id === id);
  const spreadTold = new Set<number>();
  // Key order in the facts follows the save schema, so a loaded state re-serializes identically.
  for (const landmark of recent) {
    if (landmark.kind === "reversalStarted") {
      const reversal = running(landmark.reversalId);
      if (!reversal) continue;
      offer(reversal.causeId, reversal.countryId, landmark.quarter, reversal.sportId, {
        reversalId: reversal.id,
        causeId: reversal.causeId,
        reached: [],
        outcome: null,
        chapter: "start",
        ...atRisk(world, reversal, landmark.atStake, "start"),
        answer: null,
      });
    } else if (landmark.kind === "reversalTurned") {
      const reversal = running(landmark.reversalId);
      if (!reversal) continue;
      const reached = reversal.reached.map((r) => r.countryId);
      const region = state.countries
        .filter((c) => c.countryId === reversal.countryId || reached.includes(c.countryId))
        .reduce((sum, country) => sum + fansOf(country, PLAYER_INDEX), 0);
      const { answer, causeId, countryId, sportId } = reversal;
      offer(answer ? "holding" : causeId, countryId, landmark.quarter, sportId, {
        reversalId: reversal.id,
        causeId: reversal.causeId,
        reached,
        outcome: null,
        chapter: answer ? "holding" : "late",
        ...atRisk(world, reversal, region, "turning"),
        answer: answer?.kind ?? null,
      });
    } else if (landmark.kind === "reversalSpread") {
      // One toast a reversal a turn, naming every country it reached.
      const reversal = running(landmark.reversalId);
      if (!reversal || spreadTold.has(reversal.id)) continue;
      spreadTold.add(reversal.id);
      const reached = recent.flatMap((l) =>
        l.kind === "reversalSpread" && l.reversalId === reversal.id ? [l.countryId] : [],
      );
      offer("spread", reversal.countryId, landmark.quarter, reversal.sportId, {
        reversalId: reversal.id,
        causeId: reversal.causeId,
        reached,
        outcome: null,
        chapter: "spread",
        ...NEWS,
      });
    } else if (landmark.kind === "reversalEnded") {
      offer("ended", landmark.countryId, landmark.quarter, landmark.sportId, {
        reversalId: landmark.reversalId,
        causeId: landmark.causeId,
        reached: [],
        outcome: landmark.outcome ?? "none",
        chapter: "ended",
        ...NEWS,
      });
    }
  }
  return { ...events, pending, nextId };
}
