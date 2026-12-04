import { describe, expect, it } from "vitest";
import { eventsFileSchema } from "../src/content";
import {
  applyAction,
  backingEffects,
  backingPrice,
  checkAction,
  createCampaign,
  deserializeSave,
  type EventRecord,
  endTurn,
  eventBlocker,
  eventChoiceCost,
  eventSnapshots,
  type GameState,
  serializeSave,
  spendEffects,
  type World,
} from "../src/sim";
import { seatFunded, setupFor, withConfig, world } from "./helpers";

// "How much?" cards (GDD v1.44, tech plan 2.35 step 4): one choice at three spend levels, each
// multiplying the choice's price and what its effects do, from config.

const spend = world.events.settings.spend;
const cardOf = (id: string) => {
  const card = world.events.cards.find((c) => c.id === id);
  if (!card) throw new Error(`no card ${id}`);
  return card;
};
const choiceOf = (cardId: string, choiceId: string) => {
  const choice = cardOf(cardId).choices.find((c) => c.id === choiceId);
  if (!choice) throw new Error(`no choice ${choiceId}`);
  return choice;
};
const drive = cardOf("director-community");
/** A community drive's facts in Brazil, paid by the federation fund. */
const driveEvent = {
  countryId: "brazil",
  facts: { director: { ask: "community-drive", directorId: 1 } },
} as unknown as EventRecord;
/** The drive's hardcore conversion boost at a level. */
const boost = (choiceId: string) => {
  const effect = spendEffects(world, choiceOf("director-community", choiceId)).find(
    (e) => e.type === "conversion" && e.target === "hardcore",
  );
  return effect?.type === "conversion" ? effect.factor - 1 : 0;
};

/** Every score to the leading player, so every club's leader is a star; no moves. */
const allStars = withConfig(world, (config) => {
  config.flagship.players.credit = { base: 1, perSkill: 0, pivot: 50, min: 1, max: 1 };
  config.flagship.stars.moveChance = 0;
});
let season: GameState | null = null;
/** A campaign one flagship season in, with a backable star's card waiting. */
function afterSeason(): GameState {
  if (season) return season;
  let state = createCampaign(allStars, setupFor(11, "brazil"));
  while (state.flagship.seasons.length < 1) state = endTurn(state, allStars);
  season = state;
  return state;
}
const backableCard = (state: GameState) => {
  const card = state.events.pending.find((e) => e.templateId === "star-backable");
  if (!card) throw new Error("no backable star card");
  return card;
};

describe("spend levels", () => {
  it("scale the price by the level's cost multiplier", () => {
    const state = afterSeason();
    const cost = (id: string) => eventChoiceCost(state, world, drive, driveEvent, id);
    expect(cost("grant")).toBeGreaterThan(0);
    expect(cost("grant-cheap")).toBeCloseTo(cost("grant") * spend.cheap.cost);
    expect(cost("grant-lavish")).toBeCloseTo(cost("grant") * spend.lavish.cost);
    const card = backableCard(state);
    const choices = eventSnapshots(state, allStars).find((e) => e.id === card.id)?.choices ?? [];
    const price = backingPrice(state, allStars);
    expect(choices.find((c) => c.id === "back")?.cost).toBeCloseTo(price);
    expect(choices.find((c) => c.id === "back-cheap")?.cost).toBeCloseTo(price * spend.cheap.cost);
    expect(choices.find((c) => c.id === "back-lavish")?.cost).toBeCloseTo(
      price * spend.lavish.cost,
    );
  });

  it("scale the effects by the level's effect multiplier, and cheap adds its catch", () => {
    expect(boost("grant")).toBeCloseTo(0.25);
    expect(boost("grant-cheap")).toBeCloseTo(0.25 * spend.cheap.effect);
    expect(boost("grant-lavish")).toBeCloseTo(0.25 * spend.lavish.effect);
    const cheap = spendEffects(world, choiceOf("director-community", "grant-cheap"));
    expect(cheap).toContainEqual({
      type: "conversion",
      target: "casual",
      factor: 0.9,
      quarters: 4,
    });
    expect(spendEffects(world, choiceOf("star-backable", "back-lavish"))).toContainEqual({
      type: "starBack",
      weight: spend.lavish.effect,
    });
  });

  it("give less effect per dollar at lavish than at standard", () => {
    const state = afterSeason();
    const perDollar = (id: string) =>
      boost(id) / eventChoiceCost(state, world, drive, driveEvent, id);
    expect(perDollar("grant-lavish")).toBeLessThan(perDollar("grant"));
  });

  it("back a star at the level's weight, which scales what its influence does", () => {
    const state = seatFunded(afterSeason());
    const card = backableCard(state);
    const backed = applyAction(state, allStars, {
      type: "chooseEvent",
      eventId: card.id,
      choiceId: "back-lavish",
    });
    const star = backed.flagship.players.find((p) => p.id === card.facts.star?.playerId);
    expect(star?.backing?.weight).toBe(spend.lavish.effect);
    // At full influence, the lavish backing's pull is the level's multiple of a standard one's.
    const at = (weight: number) =>
      backingEffects(
        {
          ...backed.flagship,
          players: backed.flagship.players.map((p) =>
            p.id === star?.id && p.backing
              ? { ...p, backing: { ...p.backing, influence: 1, weight } }
              : p,
          ),
        },
        allStars,
      ).mediaReach - 1;
    expect(at(spend.lavish.effect)).toBeCloseTo(at(1) * spend.lavish.effect);
  });

  it("refuse a level the payer cannot afford, and say which purse", () => {
    const state = afterSeason();
    const card = backableCard(state);
    // Enough seat cash for the standard backing, not for the lavish one.
    const cash = backingPrice(state, allStars) * 1.5;
    const short = seatFunded(state, cash);
    expect(eventBlocker(short, allStars, card.id, "back")).toBeNull();
    expect(eventBlocker(short, allStars, card.id, "back-lavish")).toBe("money");
    const lavish = { type: "chooseEvent", eventId: card.id, choiceId: "back-lavish" } as const;
    expect(checkAction(short, allStars, lavish)).not.toBeNull();
    expect(eventSnapshots(short, allStars).find((e) => e.id === card.id)?.payer).toBe("seat");
  });

  it("leave the free default free and without effect", () => {
    const state = seatFunded(afterSeason());
    const card = backableCard(state);
    const passed = applyAction(state, allStars, {
      type: "chooseEvent",
      eventId: card.id,
      choiceId: "not-now",
    });
    const record = passed.events.history.find((e) => e.id === card.id);
    expect(record?.resolution?.cost).toBe(0);
    expect(
      passed.flagship.players.find((p) => p.id === card.facts.star?.playerId)?.backing,
    ).toBeNull();
    expect(eventChoiceCost(state, world, drive, driveEvent, "decline")).toBe(0);
  });

  it("load an older save's backings at full weight", () => {
    const state = seatFunded(afterSeason());
    const card = backableCard(state);
    const backed = applyAction(state, allStars, {
      type: "chooseEvent",
      eventId: card.id,
      choiceId: "back",
    });
    const text = serializeSave(backed)
      .replace(/"formatVersion":\d+/, '"formatVersion":35')
      .replaceAll(/"influence":0,"weight":1,/g, '"influence":0,');
    expect(text).not.toContain('"influence":0,"weight"');
    const loaded = deserializeSave(text, allStars);
    const star = loaded.flagship.players.find((p) => p.id === card.facts.star?.playerId);
    expect(star?.backing?.weight).toBe(1);
  });
});

describe("spend content validation", () => {
  /** The events file with the community drive's choices edited. */
  const parseWith = (
    edit: (choices: World["events"]["cards"][number]["choices"]) => void,
    settings: Partial<typeof spend> = {},
  ) => {
    const events = structuredClone(world.events);
    const card = events.cards.find((c) => c.id === "director-community");
    if (!card) throw new Error("no drive card");
    edit(card.choices);
    events.settings.spend = { ...events.settings.spend, ...settings };
    return eventsFileSchema.safeParse(events);
  };

  it("accepts the shipped set-up", () => {
    expect(parseWith(() => {}).success).toBe(true);
  });

  it("rejects a cheap choice without a catch, or a catch that is a gain", () => {
    expect(
      parseWith((choices) => {
        const cheap = choices.find((c) => c.spend === "cheap");
        if (cheap) cheap.catch = [];
      }).success,
    ).toBe(false);
    expect(
      parseWith((choices) => {
        const cheap = choices.find((c) => c.spend === "cheap");
        if (cheap)
          cheap.catch = [{ type: "conversion", target: "casual", factor: 1.1, quarters: 4 }];
      }).success,
    ).toBe(false);
  });

  it("rejects a missing level, or levels whose effects differ", () => {
    expect(
      parseWith(
        (choices) =>
          void choices.splice(
            choices.findIndex((c) => c.spend === "lavish"),
            1,
          ),
      ).success,
    ).toBe(false);
    expect(
      parseWith((choices) => {
        const lavish = choices.find((c) => c.spend === "lavish");
        if (lavish) lavish.quarters = 3;
      }).success,
    ).toBe(false);
  });

  it("rejects a lavish level that gives as much effect per dollar as standard", () => {
    expect(parseWith(() => {}, { lavish: { cost: 2, effect: 2 } }).success).toBe(false);
    expect(parseWith(() => {}, { cheap: { cost: 1, effect: 0.5 } }).success).toBe(false);
  });
});
