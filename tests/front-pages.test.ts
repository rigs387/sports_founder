import { describe, expect, it } from "vitest";
import geometry from "../assets/map/world.json";
import { crestOf } from "../src/renderer/src/crests/crest";
import { artOf, closeUp } from "../src/renderer/src/news/art";
import { bigMoments, newsSize, unread } from "../src/renderer/src/news/news";
import {
  createCampaign,
  type EventRecord,
  type EventSnapshot,
  eventSnapshots,
  type GameState,
  type Landmark,
  landmarks,
  snapshot,
} from "../src/sim";
import { offerMilestoneCards } from "../src/sim/milestone-cards";
import { offerRivalNewsCards } from "../src/sim/rival-news-cards";
import { clubIds, fresh, withSeason } from "./culture-helpers";
import { setupFor, world } from "./helpers";

// The sport's news site (GDD v1.55, build plan 2.47): what earns a front page, how big the news is and
// which picture it gets. The screen itself is in the smoke test.

const story = (id: number, weight: EventSnapshot["weight"], templateId = `card-${id}`) =>
  ({ id, quarter: id, turn: 1, weight, templateId, kind: "moment" }) as unknown as EventSnapshot;

describe("how big the news is", () => {
  it("a headline is a front page, one ordinary story a card that holds nothing up", () => {
    expect(newsSize([])).toBeNull();
    expect(newsSize([story(1, "minor")])).toBeNull();
    const one = [story(1, "big"), story(2, "minor")];
    expect([newsSize(one), unread(one)]).toEqual(["card", 0]);
    const two = [story(1, "big"), story(2, "big")];
    expect([newsSize(two), unread(two)]).toEqual(["page", 2]);
    const champion = [story(1, "big", "season-champion")];
    expect([newsSize(champion), unread(champion)]).toEqual(["page", 1]);
    const front = [story(1, "headline")];
    expect([newsSize(front), unread(front)]).toEqual(["front", 1]);
  });

  it("the biggest front page leads, whatever came first", () => {
    const events = [
      story(1, "headline"),
      story(2, "headline", "market-lost"),
      story(3, "headline", "sport-won"),
      story(4, "big"),
    ];
    expect(bigMoments(events).map(({ id }) => id)).toEqual([3, 2, 1, 4]);
  });
});

describe("the campaign's turning points", () => {
  const offer = (state: GameState, recent: Landmark[]) =>
    offerMilestoneCards(state, world, recent, state.events);
  const ids = (events: GameState["events"]) => events.pending.map((e) => e.templateId);

  it("tells first place, losing it and the win, each at home, the first time only for good news", () => {
    const state = createCampaign(world, setupFor(5, "brazil"));
    const taken = offer(state, [landmarks.rankOneTaken(8, 8)]);
    expect(ids(taken).at(-1)).toBe("sport-first");
    expect(taken.pending.at(-1)?.countryId).toBe("brazil");
    const again = offer({ ...state, events: taken }, [landmarks.rankOneTaken(99, 99)]);
    expect(again.pending).toHaveLength(taken.pending.length);
    const lost = offer(state, [landmarks.rankOneLost(9, 9, "soccer")]);
    expect(lost.pending.at(-1)).toMatchObject({
      templateId: "sport-dethroned",
      facts: { rivalId: "soccer" },
    });
    expect(ids(offer(state, [landmarks.won(20, 20, 8)])).at(-1)).toBe("sport-won");
  });

  it("losing it again soon is an ordinary story, and both say what did it", () => {
    const base = createCampaign(world, setupFor(5, "brazil"));
    const quarter = (q: number, rivalId: string) => ({
      quarter: q,
      rivalId,
      causes: [
        {
          id: "championship" as const,
          casual: 9e6,
          hardcore: 9e6,
          countries: ["brazil", "france"],
        },
        {
          id: "reclaim" as const,
          casual: 0,
          hardcore: 2e7,
          countries: [q === 8 ? "spain" : "italy"],
        },
        { id: "boom" as const, casual: 1, hardcore: 1, countries: ["italy"] },
      ],
    });
    const state = {
      ...base,
      topFight: [quarter(7, "cricket"), quarter(8, "soccer"), quarter(9, "soccer")],
    };
    const lost = offer(state, [landmarks.rankOneLost(9, 9, "soccer")]);
    const page = lost.pending.at(-1);
    expect(page?.templateId).toBe("sport-dethroned");
    // The biggest first, the year's quarters added up, a tiny one left out; another rival's never counts.
    expect(page?.facts.topLoss?.causes).toEqual([
      { id: "reclaim", fans: 4e7, countries: 2 },
      { id: "championship", fans: 3.6e7, countries: 2 },
    ]);
    const again = offer({ ...state, events: lost }, [landmarks.rankOneLost(9, 9, "soccer")]);
    expect(again.pending.at(-1)).toMatchObject({
      templateId: "sport-dethroned-again",
      facts: { rivalId: "soccer", topLoss: page?.facts.topLoss },
    });
    const quiet = offer({ ...state, topFight: [] }, [landmarks.rankOneLost(9, 9, "soccer")]);
    expect(quiet.pending.at(-1)?.facts.topLoss?.causes).toEqual([]);
  });

  it("warns once while the seat's league is close to collapse", () => {
    const state = createCampaign(world, setupFor(5, "brazil"));
    expect(ids(offer(state, []))).not.toContain("flagship-brink");
    const failing: GameState = {
      ...state,
      countries: state.countries.map((c) =>
        c.countryId === "brazil" && c.league
          ? { ...c, league: { ...c.league, health: "near-collapse" } }
          : c,
      ),
    };
    const warned = offer(failing, []);
    expect(ids(warned).at(-1)).toBe("flagship-brink");
    expect(offer({ ...failing, events: warned }, []).pending).toHaveLength(warned.pending.length);
  });

  it("a big market lost is a front page outside the yearly limit, a small one is small news", () => {
    const base = createCampaign(world, setupFor(5, "brazil"));
    const told = ["netherlands", "wales"];
    const state: GameState = {
      ...base,
      quarter: 8,
      turn: 8,
      ppTier: 4,
      countries: base.countries.map((c) =>
        told.includes(c.countryId)
          ? {
              ...c,
              fans: c.fans.map((f, i) => (i === 0 ? { ...f, casual: 90_000, hardcore: 9_000 } : f)),
            }
          : c,
      ),
    };
    const recent = told.map((id) => landmarks.rivalLeads(8, 8, id, "soccer", "player"));
    const events = offerRivalNewsCards(state, world, recent, { ...state.events, pending: [] });
    const cards = new Map(events.pending.map((e) => [e.countryId, e.templateId]));
    expect(cards.get("netherlands")).toBe("market-lost");
    expect(cards.get("wales")).toBe("rival-new-leader");
    const lost = eventSnapshots({ ...state, events }, world).find(
      (e) => e.templateId === "market-lost",
    );
    expect(lost?.weight).toBe("headline");
    expect(lost && artOf(lost, snapshot(state, world))).toEqual({
      kind: "map",
      countryId: "netherlands",
      fromId: "player",
      toId: "soccer",
    });
  });
});

const shapes = geometry.shapes as unknown as Parameters<typeof closeUp>[0];
const markets = geometry.markets as unknown as Record<string, { center: [number, number] }>;

describe("the picture", () => {
  it("shows a title race as two crests and its score, a long run as a history", () => {
    const base = fresh();
    const [a = 0, b = 0] = clubIds(base);
    const first = withSeason(base, a, b);
    const event = (streak: number, season: number) =>
      ({
        templateId: "season-champion",
        countryId: base.flagship.countryId,
        facts: {
          season: {
            season,
            format: "european",
            championId: a,
            runnerUpId: b,
            streak,
            pointsGap: 2,
          },
        },
      }) as unknown as EventRecord;
    const shown = snapshot(first, world);
    const season = shown.flagship.frontPage?.season ?? 0;
    const art = artOf(event(1, season), shown);
    expect(art).toMatchObject({ kind: "score", sides: [{ clubId: a }, { clubId: b }] });
    if (art.kind === "score") expect(art.score).toEqual(shown.flagship.frontPage?.points);
    expect(artOf(event(3, season), shown)).toMatchObject({
      kind: "history",
      seasons: [{ season, won: true }],
    });
    expect(artOf({ ...event(1, season), templateId: "season-lost" }, shown).kind).toBe("stamp");
  });

  it("has a close-up of every market, its own land inside it", () => {
    for (const { id } of world.countries) {
      const box = closeUp(shapes, id, markets[id]?.center);
      expect(box, id).not.toBeNull();
      expect(box?.[2], id).toBeGreaterThan(0);
    }
  });

  it("gives the first 20 clubs of a league crests of their own", () => {
    const crests = Array.from({ length: 20 }, (_, i) =>
      crestOf({ id: i + 1, place: "Lohja", nickname: "Wolves" }),
    );
    expect(new Set(crests.map(({ colors, shape }) => `${colors[0]} ${shape}`)).size).toBe(20);
    expect(crests[0]?.initials).toBe("LW");
  });
});
