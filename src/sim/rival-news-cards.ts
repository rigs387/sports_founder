import { RIVAL_NEWS_CARDS, type RivalNewsCard } from "../content";
import { turnsFor } from "./calendar";
import type { EventState } from "./events-state";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// Rival news as toasts (GDD v1.47 topic 5): minor moments in the rival's voice, told from the
// year's rival news landmarks (`rival-news.ts`), no moment slot. A rival leading a country or
// breaking into one is told only in the player's markets (the card's minFans of the player's
// fans there); a sport passing another worldwide runs on the wire, told in the player's biggest
// market. At most `events.settings.rivalNews.perYear` a year: worldwide passes first, then new
// leaders, then break-ins, each biggest market first. A card's country cooldown keeps a close
// race in one country from coming back as news every year.

/** The landmark each rival news card tells. */
const TOLD: Record<RivalNewsCard, Landmark["kind"]> = {
  "sport-passed": "sportPassed",
  "rival-new-leader": "rivalLeads",
  "rival-breaks-in": "rivalBreaksIn",
};

const playerFans = (state: GameState, countryId: string): number => {
  const fans = state.countries.find((c) => c.countryId === countryId)?.fans[PLAYER_INDEX];
  return (fans?.casual ?? 0) + (fans?.hardcore ?? 0);
};

/** The player's biggest market, or null with no fans anywhere. Ties keep the content's order. */
function biggestMarket(state: GameState): string | null {
  let best: { countryId: string; fans: number } | null = null;
  for (const country of state.countries) {
    const fans = playerFans(state, country.countryId);
    if (fans > 0 && (best === null || fans > best.fans))
      best = { countryId: country.countryId, fans };
  }
  return best?.countryId ?? null;
}

interface Told {
  card: RivalNewsCard;
  landmark: Landmark;
  countryId: string;
  /** The sport the news is about, and the other sport it names (null for none). */
  sportId: string;
  otherId: string | null;
}

/** What one landmark would tell, before the cap; null when it is not news to this player. */
function told(landmark: Landmark, market: string | null): Told | null {
  switch (landmark.kind) {
    case "sportPassed":
      return market === null
        ? null
        : {
            card: "sport-passed",
            landmark,
            countryId: market,
            sportId: landmark.sportId,
            otherId: landmark.passedId,
          };
    case "rivalLeads":
      return {
        card: "rival-new-leader",
        landmark,
        countryId: landmark.countryId,
        sportId: landmark.sportId,
        otherId: landmark.fromId,
      };
    case "rivalBreaksIn":
      return {
        card: "rival-breaks-in",
        landmark,
        countryId: landmark.countryId,
        sportId: landmark.sportId,
        otherId: null,
      };
    default:
      return null;
  }
}

/** Offers the year's rival news toasts, inside the yearly cap. */
export function offerRivalNewsCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const { perYear } = world.events.settings.rivalNews;
  const cards = new Map(
    world.events.cards
      .filter((c) => c.trigger === "rivalNews")
      .map((c) => [c.id as RivalNewsCard, c] as const),
  );
  const market = biggestMarket(state);
  const order = RIVAL_NEWS_CARDS.map((id) => TOLD[id]);
  const candidates = recent
    .flatMap((landmark) => {
      const news = told(landmark, market);
      return news ? [news] : [];
    })
    .filter((news) => {
      const card = cards.get(news.card);
      if (!card || state.ppTier < card.minTier || state.quarter < card.minQuarter) return false;
      return playerFans(state, news.countryId) >= card.minFans;
    })
    .sort(
      (a, b) =>
        a.landmark.quarter - b.landmark.quarter ||
        order.indexOf(a.landmark.kind) - order.indexOf(b.landmark.kind) ||
        playerFans(state, b.countryId) - playerFans(state, a.countryId),
    );
  if (candidates.length === 0) return events;
  const pending = [...events.pending];
  const offered = { ...events.offered };
  let nextId = events.nextId;
  const perQuarter = new Map<number, number>();
  for (const news of candidates) {
    const card = cards.get(news.card);
    if (!card) continue;
    // The facts are read once a year, at the year's end: a year's news shares one quarter.
    const count = perQuarter.get(news.landmark.quarter) ?? 0;
    if (count >= perYear) continue;
    const key = card.scope === "campaign" ? card.id : `${card.id}/${news.countryId}`;
    // Cooldowns run between turns: one year's news may tell several passes at once.
    const last = events.offered[key];
    if (
      last !== undefined &&
      (card.cooldownQuarters === null ||
        state.turn - last < turnsFor(card.cooldownQuarters, state.ppTier, world.config))
    )
      continue;
    const country = state.countries.find((c) => c.countryId === news.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!country || !fans) continue;
    perQuarter.set(news.landmark.quarter, count + 1);
    offered[key] = state.turn;
    const rivalId = news.sportId === "player" ? news.otherId : news.sportId;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: country.countryId,
      turn: state.turn,
      quarter: news.landmark.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId,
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
        rivalNews: { sportId: news.sportId, otherId: news.otherId },
      },
      resolution: null,
    });
  }
  return { ...events, pending, offered, nextId };
}
