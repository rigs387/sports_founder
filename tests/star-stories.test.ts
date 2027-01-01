import { describe, expect, it } from "vitest";
import { STAR_OUTCOMES } from "../src/content";
import en from "../src/renderer/src/i18n/locales/en.json";
import {
  answerStarBlocker,
  answerStarStory,
  applyAction,
  backingEffects,
  checkInvariants,
  createCampaign,
  deserializeSave,
  endTurn,
  eventSnapshots,
  type GameState,
  newBacking,
  offseasonOpen,
  PLAYER_INDEX,
  type Player,
  playerLeaves,
  rivalryLift,
  type StarStory,
  seatStars,
  serializeSave,
  type World,
} from "../src/sim";
import { countryIndex, seatFunded, setupFor, withConfig, world } from "./helpers";

// What stars are worth, their contracts and running stories (GDD v1.59, build plan 2.51).

/** Every score to the leading player, so every club's leader is a standout. */
const content = withConfig(world, (config) => {
  config.flagship.players.credit = { base: 1, perSkill: 0, pivot: 50, min: 1, max: 1 };
  config.flagship.players.finalSeason.base = 0;
});
const brazil = countryIndex(content, "brazil");

function toSeason(state: GameState, seasons: number, at: World = content): GameState {
  let current = state;
  while (current.flagship.seasons.length < seasons) {
    current = endTurn(current, at);
    expect(checkInvariants(current, at)).toEqual([]);
  }
  return current;
}

/** Brazil in the offseason after its first season. */
const first = (() => {
  let state = toSeason(createCampaign(content, setupFor(11, "brazil")), 1);
  while (!offseasonOpen(state)) state = endTurn(state, content);
  return seatFunded(state, 1e6);
})();
const two = seatStars(first.flagship).slice(0, 2);
const [star, other] = two as [Player, Player];

const change = (state: GameState, id: number, edit: Partial<Player>): GameState => ({
  ...state,
  flagship: {
    ...state.flagship,
    players: state.flagship.players.map((p) => (p.id === id ? { ...p, ...edit } : p)),
  },
});
const backed = change(first, star.id, { backing: newBacking(1, 100, 1, 1) });
const casual = (state: GameState) => state.countries[brazil]?.fans[PLAYER_INDEX]?.casual ?? 0;
const playerOf = (state: GameState, id: number) =>
  state.flagship.players.find((p) => p.id === id) as Player;

/** The state with a story asking now. */
function asking(state: GameState, story: Partial<StarStory>): GameState {
  const full: StarStory = {
    id: 1,
    kind: "rivalry",
    playerId: star.id,
    otherId: other.id,
    clubId: star.clubId,
    season: 1,
    stage: 1,
    answer: null,
    dueSeason: null,
    outcome: null,
    from: 20,
    to: 10,
    ask: 1,
    toId: null,
    toClubId: null,
    moved: 0,
    ...story,
  };
  return { ...state, starStories: { ...state.starStories, nextId: 2, running: [full] } };
}

describe("what a star is worth", () => {
  it("counts the fans a backed star wins as what the country gains by backing them", () => {
    const years = 2;
    const withStar = toSeason(backed, 1 + years);
    const without = toSeason(first, 1 + years);
    const won = playerOf(withStar, star.id).backing?.fans.seat ?? 0;
    const gained = casual(withStar) - casual(without);
    expect(won).toBeGreaterThan(0);
    expect(won / gained).toBeGreaterThan(0.6);
    expect(won / gained).toBeLessThan(1.6);
    expect(playerOf(withStar, star.id).backing?.income).toBeGreaterThan(0);
  });

  it("matters where the star was born, and nowhere else", () => {
    const abroad = change(backed, star.id, { countryId: "argentina" });
    const { homes } = backingEffects(abroad.flagship, content);
    expect(homes.get("argentina")).toBeGreaterThan(1);
    expect(homes.get("chile")).toBeUndefined();
  });

  it("takes half of the fans they won along when they leave, and none with honors", () => {
    const backing = { ...newBacking(1, 100, 1, 1), fans: { seat: 2000, home: 0 } };
    const known = change(backed, star.id, { backing });
    const gone = playerLeaves(known, content, star.id, null);
    expect(casual(known) - casual(gone)).toBe(2000 * content.config.flagship.stars.leaveShare);
    const honored = change(known, star.id, { backing: { ...backing, honors: true } });
    expect(casual(playerLeaves(honored, content, star.id, null))).toBe(casual(honored));
  });
});

describe("contracts", () => {
  /** The season after which the contract's last season starts: the card is pending. */
  const asked = toSeason(
    change(backed, star.id, { contract: { until: 3, pay: 1 }, birthSeason: -24 }),
    2,
  );
  const card = eventSnapshots(asked, content).find((e) => e.templateId === "star-contract");

  it("asks a season ahead, and paying signs four more at the price named", () => {
    const story = asked.starStories.running.find((s) => s.kind === "contract");
    expect(card?.choices.map((c) => c.id)).toEqual(["pay", "half", "let-go"]);
    expect(story?.ask).toBeGreaterThan(1);
    const paid = applyAction(asked, content, {
      type: "chooseEvent",
      eventId: card?.id ?? 0,
      choiceId: "pay",
    });
    expect(playerOf(paid, star.id).contract).toEqual({
      until: 3 + content.config.flagship.contracts.seasons,
      pay: story?.ask,
    });
  });

  it("lets them go by default: when it ends they leave, join a stronger club or sign again", () => {
    const over = toSeason(asked, 3);
    const story = [...over.starStories.finished, ...over.starStories.running].find(
      (s) => s.kind === "contract" && s.playerId === star.id,
    );
    expect(story?.answer).toBe("let-go");
    expect(["gone", "club", "stayed"]).toContain(story?.outcome);
    expect(over.events.pending.some((e) => e.templateId === "star-story")).toBe(true);
  });

  it("saves and loads a campaign with a story running", () => {
    const text = serializeSave(asked);
    expect(serializeSave(deserializeSave(text, content))).toBe(text);
  });
});

describe("running stories", () => {
  it("a rivalry wins more casual fans once sold; a poster needs both stars backed", () => {
    const state = asking(backed, {});
    expect(answerStarBlocker(state, 1, "poster")).toBe("bothBacked");
    expect(rivalryLift(state, content)).toBe(1);
    const sold = answerStarStory(state, content, 1, "sell");
    expect(rivalryLift(sold, content)).toBe(content.config.flagship.starStories.rivalry.sold);
    const later = toSeason(sold, 3);
    const story = later.starStories.running[0] ?? later.starStories.finished[0];
    expect(story?.stage === 2 || story?.outcome === "faded").toBe(true);
  });

  it("a farewell retires the star and keeps their fans; the record stands", () => {
    const backing = { ...newBacking(1, 100, 1, 1), fans: { seat: 2000, home: 0 } };
    const state = asking(change(backed, star.id, { backing, finalSeason: true }), {
      kind: "record",
    });
    const over = answerStarStory(state, content, 1, "farewell");
    expect(playerOf(over, star.id).retiredSeason).not.toBeNull();
    expect(casual(over)).toBe(casual(state));
    expect(over.starStories.finished[0]?.outcome).toBe("farewell");
  });

  it("a star in decline can teach a young player, or lose the backing", () => {
    const state = asking(change(backed, other.id, { starSince: null }), { kind: "decline" });
    expect(answerStarBlocker(state, 1, "teach")).toBeNull();
    const taught = answerStarStory(state, content, 1, "teach");
    expect(playerOf(taught, star.id).backing?.mentee).toBe(other.id);
    expect(playerOf(answerStarStory(state, content, 1, "stop"), star.id).backing).toBeNull();
  });

  it("has words for every ending it tells", () => {
    const untold = ["paid", "stopped", "made"];
    const words = Object.keys(en.events.cards["star-story"]);
    for (const outcome of STAR_OUTCOMES.filter((o) => !untold.includes(o)))
      for (const part of ["title", "body"])
        expect(words.some((key) => key.startsWith(`${part}_${outcome}`))).toBe(true);
  });
});
