import type { EventChoice, EventEffect, EventTemplate, MomentWeight } from "../content";
import { offerStoppageCards } from "./agreement";
import { offerBudgetCards } from "./budget-cards";
import { turnsFor } from "./calendar";
import { offerCountermoveCards } from "./countermove-cards";
import { offerDealCards } from "./deal-cards";
import { askBlocker, grantAsk } from "./directors";
import { offerEliteCards } from "./elite-cards";
import type { EventRecord, EventState } from "./events-state";
import { offerFanCards } from "./fan-cards";
import { marketPrice, type Payer, pay, purseCash, seatPrice } from "./federation";
import { activeClubs, backingPrice, moveClubRatings, starSeasons } from "./flagship";
import { founderOffer, recordFounderMove } from "./founder";
import { offerForkCards, offerLevelCards, takeForkSide } from "./growth-cards";
import { offerAwardCards, offerHallCards } from "./hall-cards";
import { classHeadline, classPP } from "./hall-of-fame";
import { eventFamily, lateReward, lateRewardsOn, rewardRecord } from "./late-rewards";
import { offerLegacyCards } from "./legacy";
import { offerMilestoneCards } from "./milestone-cards";
import { acceptProposal, proposalBlocker, proposalFacts } from "./proposals";
import { offerRaceCards } from "./race";
import { moveClub, relocationBlocker } from "./relocation";
import {
  answerBlocker,
  answerPrice,
  answerReversal,
  moneyQuarters,
  pullOut,
  type ReversalAnswerBlocker,
  reversalTerms,
  toldReversal,
} from "./reversal-answers";
import { offerReversalCards } from "./reversal-cards";
import { offerRivalChampionshipCards } from "./rival-championship-cards";
import { offerRivalNewsCards } from "./rival-news-cards";
import { seasonFacts, seasonStories } from "./season-stories";
import {
  applyStarEffect,
  breakoutPP,
  offerStarCards,
  starEffectBlocker,
  takesNoSlot,
} from "./star-cards";
import { keepBlocker, keepClose, keepPrice, offerStoryCards } from "./story-turns";
import { offerSwingCards } from "./swing-cards";
import { chaseSwing } from "./swings";
import { investCardPP } from "./tracks";
import { birthPP, offerTraditionCards } from "./tradition-cards";
import { answerTraditionStory, traditionAnswerBlocker } from "./tradition-stories";
import { type GameState, HEALTH_LEVELS, type Landmark, PLAYER_INDEX, type World } from "./types";
import { offerVenueCards } from "./venue-cards";
import { youthBlocker } from "./youth";

/** A director's name, serving or not. */
function directorName(state: GameState, directorId: number): string {
  return (
    [...state.directors.serving, ...state.directors.past].find((d) => d.id === directorId)?.name ??
    ""
  );
}

/** A director's scandal as a card tells it (GDD v1.40): the director by name, the fans lost. */
function scandalFacts(
  state: GameState,
  fact: Extract<Landmark, { kind: "directorScandal" }>,
): { name: string; demoted: number } {
  const director = [...state.directors.serving, ...state.directors.past].find(
    (d) => d.id === fact.directorId,
  );
  return { name: director?.name ?? "", demoted: fact.demoted };
}

/** A deal partner's rule proposal (GDD v1.41): its card, told from the landmark, takes no slot. */
function offerProposalCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    if (landmark.kind !== "ruleProposed") continue;
    const card = world.events.cards.find((c) => c.trigger === "ruleProposed");
    const country = state.countries.find((c) => c.countryId === landmark.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans) continue;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: country.countryId,
      turn: state.turn,
      quarter: landmark.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: null,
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
        proposal: proposalFacts(state, world, landmark),
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}

/** A league director's ask (GDD v1.41): its card, told from the landmark, takes no slot. */
function offerDirectorAskCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    if (landmark.kind !== "directorAsk") continue;
    const card = world.events.cards.find((c) => c.ask === landmark.ask);
    const country = state.countries.find((c) => c.countryId === landmark.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans) continue;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: country.countryId,
      turn: state.turn,
      quarter: landmark.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: null,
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
        director: {
          name: directorName(state, landmark.directorId),
          directorId: landmark.directorId,
          ask: landmark.ask,
          ...(landmark.standoutId !== null ? { standoutId: landmark.standoutId } : {}),
        },
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}

export function eventFactors(
  state: Pick<GameState, "events" | "quarter">,
  world: World,
  countryId: string,
) {
  const factors = { casual: 1, hardcore: 1, proximity: 1, language: 1, media: 1 };
  if (state.events.modifiers.length === 0) return factors;
  for (const modifier of state.events.modifiers)
    if (modifier.countryId === countryId && modifier.endQuarter > state.quarter)
      factors[modifier.effect.target] *= modifier.effect.factor;
  const { minFactor, maxFactor } = world.events.settings;
  for (const key of Object.keys(factors) as (keyof typeof factors)[])
    factors[key] = Math.max(minFactor, Math.min(maxFactor, factors[key]));
  return factors;
}

/** The club a card's rating effects are about: the champion, or a race or founder card's own. */
export const ratedClub = (event: Pick<EventRecord, "facts">, choiceId: string | null) =>
  event.facts.season?.championId ??
  event.facts.race?.clubId ??
  founderOffer(event, choiceId)?.clubId ??
  null;

const keyFor = (card: EventTemplate, countryId: string) =>
  card.scope === "campaign" ? card.id : `${card.id}/${countryId}`;

/**
 * The flagship season as cards (GDD v1.15), offered before every other card. Each season that ended
 * since the last offer brings its champion moment and at most one story card: the first story it
 * qualifies for, in priority order, that is off cooldown (counted in seasons). A pressure card's
 * arrival effects land now and are never cancelled.
 */
function offerSeasonCards(
  state: GameState,
  world: World,
  recent: GameState["landmarks"],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  const seasonOffered = { ...events.seasonOffered };
  const modifiers = [...events.modifiers];
  let nextId = events.nextId;
  const seasons = state.flagship.seasons;
  for (const landmark of recent) {
    if (landmark.kind !== "seasonChampion") continue;
    const index = seasons.findIndex((summary) => summary.season === landmark.season);
    const summary = seasons[index];
    const country = state.countries.find((c) => c.countryId === summary?.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!summary || !country || !fans) continue;
    const facts = seasonFacts(seasons, index, state.flagship.players);
    const offer = (card: EventTemplate) => {
      const id = nextId++;
      pending.push({
        id,
        templateId: card.id,
        countryId: country.countryId,
        turn: state.turn,
        // When the season ended, so the turn's replay can show the card there (GDD v1.24).
        quarter: landmark.quarter,
        facts: {
          casual: fans.casual,
          hardcore: fans.hardcore,
          leagueTier: country.league?.tier ?? null,
          health: country.league?.health ?? null,
          rivalId: null,
          season: facts,
          star: null,
          tradition: null,
          deal: null,
          venue: null,
          hall: null,
          countermove: null,
          championship: null,
          legacy: null,
          stoppage: null,
        },
        resolution: null,
      });
      for (const effect of card.arrivalEffects)
        modifiers.push({
          eventId: id,
          countryId: country.countryId,
          effect,
          endQuarter: state.quarter + effect.quarters,
        });
    };
    const champion = world.events.cards.find((card) => card.story === "champion");
    if (champion && state.ppTier >= champion.minTier) offer(champion);
    for (const story of seasonStories(seasons, index, world)) {
      const card = world.events.cards.find((c) => c.story === story);
      if (!card || state.ppTier < card.minTier) continue;
      // Unlike turn cooldowns, no cooldown means the story may come back every season.
      const last = seasonOffered[card.id];
      if (
        last !== undefined &&
        card.cooldownSeasons !== null &&
        summary.season - last < card.cooldownSeasons
      )
        continue;
      offer(card);
      seasonOffered[card.id] = summary.season;
      break;
    }
  }
  return { ...events, pending, seasonOffered, modifiers, nextId };
}

/** Priority then audience then content order: no wall clock or extra random stream. */
export function offerEvents(state: GameState, world: World, elapsedQuarters: number): GameState {
  if (state.outcome) return state;
  const settings = world.events.settings;
  const recent = state.landmarks.slice(state.events.landmarkCursor);
  // A Hall of Fame class (GDD v1.31) follows the champion card and takes no slot.
  const seasonEvents = offerAwardCards(
    state,
    world,
    recent,
    offerHallCards(
      state,
      world,
      recent,
      // The season under way, and a bet on its chase settled (GDD v1.54).
      offerSeasonCards(state, world, recent, offerRaceCards(state, world, recent, state.events)),
    ),
  );
  const ranked = state.countries
    .map((country, index) => ({ country, index }))
    .sort((a, b) => {
      const aFans = a.country.fans[PLAYER_INDEX];
      const bFans = b.country.fans[PLAYER_INDEX];
      return (
        (bFans?.casual ?? 0) +
          (bFans?.hardcore ?? 0) -
          ((aFans?.casual ?? 0) + (aFans?.hardcore ?? 0)) || a.index - b.index
      );
    });
  const activeMarkets = ranked.filter(({ country }) => {
    const fans = country.fans[PLAYER_INDEX];
    return (fans?.casual ?? 0) + (fans?.hardcore ?? 0) >= settings.activeFans;
  }).length;
  const caps = {
    moment: Math.min(
      settings.maxMoments,
      Math.floor(
        settings.baseMoments +
          settings.momentsPerQuarter * elapsedQuarters +
          activeMarkets / settings.marketsPerExtraMoment,
      ),
    ),
    decision: settings.maxDecisions,
  };
  // Star cards (GDD v1.16) follow the season cards, inside the caps.
  const used = (kind: "moment" | "decision", list: typeof seasonEvents.pending) =>
    list.filter((event) => {
      const card = world.events.cards.find((c) => c.id === event.templateId);
      return card?.kind === kind && !takesNoSlot(card);
    }).length;
  const starEvents = offerStarCards(state, world, recent, seasonEvents, {
    moment: caps.moment - used("moment", seasonEvents.pending),
    decision: caps.decision - used("decision", seasonEvents.pending),
  });
  // Traditions' news and questions (GDD v1.22, v1.60) take no slot.
  const traditionEvents = offerTraditionCards(state, world, recent, starEvents);
  // Deal news (GDD v1.28) and venue news (GDD v1.30) take no slot.
  // A rival's countermove at the seat (GDD v1.34) takes no slot either.
  // A World Championship's stories are told as its final is played (`playAndTell`, GDD v1.58).
  // A legacy goal met (GDD v1.38) is told last, and takes none.
  // A season lost to a stoppage (GDD v1.39) takes none either.
  // A league director's ask (GDD v1.41), one an offseason, takes none either.
  // Nor does a deal partner's rule proposal (GDD v1.41).
  // A growth track waiting on a fork (GDD v1.44) offers its card, again each turn until answered;
  // a level investment opened is a toast. Neither takes a slot.
  const dealEvents = offerForkCards(
    state,
    world,
    offerLevelCards(
      state,
      world,
      recent,
      offerProposalCards(
        state,
        world,
        recent,
        offerDirectorAskCards(
          state,
          world,
          recent,
          offerStoppageCards(
            state,
            world,
            recent,
            offerLegacyCards(
              state,
              world,
              recent,
              offerCountermoveCards(
                state,
                world,
                recent,
                offerVenueCards(
                  state,
                  world,
                  recent,
                  offerDealCards(state, world, recent, traditionEvents),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  // Rivals' world championships (GDD v1.45 topic 4): a full one in a moment slot, a half one in
  // none, each told in the player's biggest market where that sport has fans.
  const tournamentEvents = offerRivalChampionshipCards(
    state,
    world,
    recent,
    dealEvents,
    caps.moment - used("moment", dealEvents.pending),
  );
  // Rival news (GDD v1.47 topic 5): minor toasts, no slot, capped a year. The campaign's turning
  // points (GDD v1.55) take none either.
  // A reversal's chapters (GDD v1.49) take no slot either.
  // Nor does a personal story's, told before the reversal it may start.
  // A rival sport's boom or slump (GDD v1.57) takes none.
  const newsEvents = offerReversalCards(
    state,
    world,
    recent,
    offerStoryCards(
      state,
      world,
      recent,
      offerBudgetCards(
        state,
        world,
        recent,
        offerRivalNewsCards(
          state,
          world,
          recent,
          offerEliteCards(
            state,
            world,
            recent,
            offerSwingCards(
              state,
              world,
              recent,
              offerMilestoneCards(
                state,
                world,
                recent,
                offerFanCards(state, world, recent, tournamentEvents),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  const pending = [...newsEvents.pending];
  const raceAsks = pending.some(
    (event) =>
      event.facts.race &&
      world.events.cards.find((c) => c.id === event.templateId)?.kind === "decision",
  );
  const offered = { ...newsEvents.offered };
  let nextId = newsEvents.nextId;
  for (const card of [...world.events.cards].sort((a, b) => b.priority - a.priority)) {
    if (
      card.trigger === "seasonEnd" ||
      card.trigger === "star" ||
      card.trigger === "tradition" ||
      card.trigger === "deal" ||
      card.trigger === "venue" ||
      card.trigger === "hall" ||
      card.trigger === "award" ||
      card.trigger === "countermove" ||
      card.trigger === "championship" ||
      card.trigger === "legacy" ||
      card.trigger === "stoppage" ||
      card.trigger === "milestone" ||
      card.trigger === "directorAsk" ||
      card.trigger === "ruleProposed" ||
      card.trigger === "growthFork" ||
      card.trigger === "growthLevel" ||
      card.trigger === "rivalTournament" ||
      card.trigger === "rivalNews" ||
      card.trigger === "reversal" ||
      card.trigger === "swing" ||
      card.trigger === "lifeStory" ||
      card.trigger === "regularLeft" ||
      card.trigger === "elite" ||
      card.trigger === "supportCut" ||
      card.trigger === "championshipCalledOff" ||
      card.trigger === "race" ||
      card.trigger === "founder" ||
      card.trigger === "founderReturn"
    )
      continue;
    // The title race's quarter asks one thing (GDD v1.54); what can wait, waits a turn.
    if (
      raceAsks &&
      card.kind === "decision" &&
      ["audience", "leaguePressure"].includes(card.trigger)
    )
      continue;
    if (state.quarter < card.minQuarter || state.ppTier < card.minTier) continue;
    for (const { country, index } of ranked) {
      // The champion and breakout moments never take a moment slot; a season story counts as a
      // decision.
      if (
        !takesNoSlot(card) &&
        pending.filter((event) => {
          const other = world.events.cards.find((c) => c.id === event.templateId);
          return other?.kind === card.kind && !takesNoSlot(other);
        }).length >= caps[card.kind]
      )
        break;
      if (card.anchorOnly && country.countryId !== state.anchorCountryId) continue;
      const key = keyFor(card, country.countryId);
      const last = offered[key];
      if (
        last !== undefined &&
        (card.cooldownQuarters === null ||
          state.turn - last < turnsFor(card.cooldownQuarters, state.ppTier, world.config))
      )
        continue;
      const fans = country.fans[PLAYER_INDEX];
      if (!fans || fans.casual + fans.hardcore < card.minFans || fans.hardcore < card.minHardcore)
        continue;
      // A first told decades late is no news (GDD v1.34): past its share, the moment has passed.
      const population = world.countries[index]?.population ?? 0;
      if (card.staleShare !== null && fans.casual + fans.hardcore > card.staleShare * population) {
        offered[key] = state.turn;
        continue;
      }
      if (card.health.length && (!country.league || !card.health.includes(country.league.health)))
        continue;
      const fact = recent.find((landmark) =>
        card.trigger === "rivalReclaim"
          ? landmark.kind === "rivalCountermove" &&
            landmark.move === "reclaim" &&
            landmark.countryId === country.countryId
          : landmark.kind === card.trigger &&
            "countryId" in landmark &&
            landmark.countryId === country.countryId,
      );
      if (card.trigger !== "audience" && card.trigger !== "leaguePressure" && !fact) continue;
      if (
        ["leaguePressure", "leagueFormed", "leaguePromoted"].includes(card.trigger) &&
        !country.league
      )
        continue;
      pending.push({
        id: nextId++,
        templateId: card.id,
        countryId: country.countryId,
        turn: state.turn,
        // The quarter of the fact behind the card; audience and pressure cards are judged at the
        // turn's end (GDD v1.24).
        quarter: fact?.quarter ?? state.quarter,
        facts: {
          casual: fans.casual,
          hardcore: fans.hardcore,
          leagueTier: country.league?.tier ?? null,
          health: country.league?.health ?? null,
          rivalId: fact && "sportId" in fact ? fact.sportId : null,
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
          ...(fact?.kind === "directorScandal" ? { director: scandalFacts(state, fact) } : {}),
          ...(fact?.kind === "directorResigned"
            ? {
                director: {
                  name: directorName(state, fact.directorId),
                  directorId: fact.directorId,
                },
              }
            : {}),
        },
        resolution: null,
      });
      offered[key] = state.turn;
    }
  }
  return {
    ...state,
    events: {
      ...traditionEvents,
      pending,
      offered,
      nextId,
      landmarkCursor: state.landmarks.length,
    },
  };
}

/**
 * A card's effects for one answer. Card PP does not grow with the sport (GDD v1.32: measured, any
 * scaling that made late rewards matter ended the #1 contest); from the late tiers a card's PP is
 * paid by its kind instead (GDD v1.39, `late-rewards.ts`), and no PP line is left.
 */
export function eventEffects(
  state: GameState,
  world: World,
  card: EventTemplate,
  event: Pick<EventRecord, "facts" | "countryId">,
  choiceId: string | null,
): EventEffect[] {
  const effects = ppEffects(state, world, card, event, choiceId);
  if (!lateRewardsOn(state, world)) return effects;
  const paid = effects.some((effect) => effect.type === "pp" && effect.amount > 0);
  const reward = paid ? lateReward(state, world, event) : null;
  return [...(reward ? [reward] : []), ...effects.filter((effect) => effect.type !== "pp")];
}

/** A choice's spend level multipliers (GDD v1.44); a plain choice is spent as written. */
export function spendLevel(
  world: World,
  choice: Pick<EventChoice, "spend">,
): { cost: number; effect: number } {
  return choice.spend === null ? { cost: 1, effect: 1 } : world.events.settings.spend[choice.spend];
}

/** An effect at `multiple` of its written strength (GDD v1.44); unscaled types pass through. */
function scaleEffect(effect: EventEffect, multiple: number): EventEffect {
  if (multiple === 1) return effect;
  switch (effect.type) {
    case "conversion":
    case "spread":
      return { ...effect, factor: 1 + (effect.factor - 1) * multiple };
    case "fanShift":
      return { ...effect, share: Math.min(1, effect.share * multiple) };
    case "starBack":
      return { ...effect, weight: multiple };
    default:
      return effect;
  }
}

/**
 * A choice's effects at its spend level, then a cheap choice's catch as written (GDD v1.44). Pure
 * content: bots value choices with it.
 */
export function spendEffects(
  world: World,
  choice: Pick<EventChoice, "spend" | "effects" | "catch">,
): EventEffect[] {
  const { effect } = spendLevel(world, choice);
  return [...choice.effects.map((e) => scaleEffect(e, effect)), ...choice.catch];
}

/**
 * A chosen choice's effects (GDD v1.44). A granted community drive sets up the next youth level
 * free where the league can start one (GDD v1.42): the level stands in for a standard drive's year
 * of conversion, so only what a lavish drive adds above standard is kept.
 */
function choiceEffects(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts" | "countryId">,
  choice: EventChoice,
): EventEffect[] {
  const drive =
    event.facts.director?.ask === "community-drive" &&
    choice.effects.some((effect) => effect.type === "directorAsk") &&
    youthBlocker(state, world, event.countryId, true) === null;
  if (!drive) return spendEffects(world, choice);
  const above = spendLevel(world, choice).effect - 1;
  return [
    ...choice.effects.flatMap((effect) =>
      effect.type !== "conversion" ? [effect] : above > 0 ? [scaleEffect(effect, above)] : [],
    ),
    ...choice.catch,
  ];
}

/**
 * A card's effects with its PP. The champion moment's PP follows the league tier (config), raised
 * by the famous grounds of the league's country (GDD v1.22).
 */
function ppEffects(
  state: GameState,
  world: World,
  card: EventTemplate,
  event: Pick<EventRecord, "facts" | "countryId">,
  choiceId: string | null,
): EventEffect[] {
  // A backable breakout (GDD v1.35) pays the breakout's PP whatever the answer, as does a late
  // bloomer's story, which asks in its place (GDD v1.49).
  const chosen = card.choices.find((choice) => choice.id === choiceId);
  if (card.star === "backable" || card.lifeStory === "late-bloomer")
    return [
      { type: "pp", amount: breakoutPP(world, event) },
      ...(chosen ? choiceEffects(state, world, event, chosen) : card.effects),
    ];
  if (choiceId !== null) return chosen ? choiceEffects(state, world, event, chosen) : [];
  if (card.star === "breakout")
    return [{ type: "pp", amount: breakoutPP(world, event) }, ...card.effects];
  if (card.tradition === "born")
    return [{ type: "pp", amount: birthPP(state, world, event) }, ...card.effects];
  if (card.trigger === "hall")
    return [{ type: "pp", amount: classPP(state, world, event) }, ...card.effects];
  if (card.story !== "champion") return card.effects;
  const base = world.config.flagship.stories.championPP[event.facts.leagueTier ?? "amateur"];
  return [{ type: "pp", amount: base }, ...card.effects];
}
/**
 * Who pays for a card's choices (GDD v1.44): the seat league for its season, star and business
 * cards, the federation fund for every other.
 */
export function eventChoicePayer(event: Pick<EventRecord, "facts">): Payer {
  const family = eventFamily(event);
  // A tradition's questions are the seat league's business (GDD v1.60).
  if (event.facts.tradition) return "seat";
  return family === "season" || family === "star" || family === "business" ? "seat" : "fund";
}

/**
 * A choice's money price (GDD v1.44 item 12): the seat league pays quarters of its running cost;
 * the fund pays quarters of the card's country's Amateur running cost.
 */
export function eventChoiceCost(
  state: GameState,
  world: World,
  card: EventTemplate,
  event: Pick<EventRecord, "facts" | "countryId">,
  choiceId: string | null,
): number {
  const choice = card.choices.find((entry) => entry.id === choiceId);
  if (!choice) return 0;
  // A "How much?" choice's price scales by its spend level (GDD v1.44).
  const scale = spendLevel(world, choice).cost;
  // Backing from a breakout card costs what backing costs anywhere (GDD v1.35).
  if (choice.effects.some((effect) => effect.type === "starBack"))
    return backingPrice(state, world) * scale;
  // Someone's story (GDD v1.49): a late bloomer's posters are a backing.
  if (choice.effects.some((effect) => effect.type === "keepClose"))
    return keepPrice(state, world, event);
  // Keeping a money answer going (GDD v1.49) costs its first price again.
  if (choice.effects.some((effect) => effect.type === "reversalRenew"))
    return event.facts.reversal?.answer === "money"
      ? answerPrice(state, world, moneyQuarters(world, event.facts.reversal.causeId), false)
      : 0;
  // Building around the famous ground (GDD v1.60): a share of the new level's price on top.
  if (choice.effects.some((e) => e.type === "traditionStory" && e.answer === "around"))
    return world.config.culture.stories.ground.around * (event.facts.tradition?.story?.cash ?? 0);
  if (choice.quarters <= 0) return 0;
  // A reversal's money answer (GDD v1.49) is priced by the fund's income, more at the turning point.
  const reversal = event.facts.reversal;
  if (reversal) return answerPrice(state, world, choice.quarters, reversal.chapter === "late");
  if (eventChoicePayer(event) === "seat") return seatPrice(state, world, choice.quarters * scale);
  const index = world.countries.findIndex((country) => country.id === event.countryId);
  return marketPrice(state, world, index, choice.quarters * scale);
}
export type EventBlocker =
  | "missing"
  | "choice"
  /** The payer cannot afford the choice (GDD v1.44). */
  | "money"
  | "league"
  | "rival"
  | "flagship"
  | "star"
  /** A rivals' poster needs both stars backed; no one is there to be taught (GDD v1.59). */
  | "bothBacked"
  | "noPupil"
  /** The tradition is gone, or its question answered (GDD v1.60). */
  | "tradition"
  | "slots"
  | "ended"
  /** A director's ask whose director is gone or whose facts no longer hold (GDD v1.41). */
  | "director"
  /** A partner's proposal when the year's amendment is made or the rule moved (GDD v1.41). */
  | "rules"
  /** Why a reversal cannot be answered this way now (GDD v1.49). */
  | ReversalAnswerBlocker;
export function eventBlocker(
  state: GameState,
  world: World,
  eventId: number,
  choiceId: string | null,
): EventBlocker | null {
  if (state.outcome) return "ended";
  const event = state.events.pending.find((entry) => entry.id === eventId);
  const card = world.events.cards.find((entry) => entry.id === event?.templateId);
  if (!event || !card) return "missing";
  if (card.kind === "moment" ? choiceId !== null : !card.choices.some((c) => c.id === choiceId))
    return "choice";
  // The founder's card offers only what is true now (GDD v1.54).
  if (event.facts.founder && choiceId !== card.defaultChoice && card.kind === "decision")
    if (founderOffer(event, choiceId) === null) return "choice";
  if (
    purseCash(state, eventChoicePayer(event)) < eventChoiceCost(state, world, card, event, choiceId)
  )
    return "money";
  const country = state.countries.find((c) => c.countryId === event.countryId);
  for (const effect of eventEffects(state, world, card, event, choiceId)) {
    if (effect.type === "leagueHealth" && !country?.league) return "league";
    // The champion must still play in the commissioner's league (the seat may have gone home).
    if (
      effect.type === "clubRating" &&
      !activeClubs(state.flagship).some((club) => club.id === ratedClub(event, choiceId))
    )
      return "flagship";
    if (
      effect.type === "rivalSetback" &&
      !state.rivals.some((r) => r.sportId === event.facts.rivalId)
    )
      return "rival";
    const star = starEffectBlocker(state, world, event, effect);
    if (star !== null) return star;
    if (effect.type === "traditionStory") {
      const storyId = event.facts.tradition?.story?.storyId ?? 0;
      const why = traditionAnswerBlocker(state, storyId, effect.answer);
      if (why !== null) return why;
    }
    if (effect.type === "ruleProposal" && proposalBlocker(state, world, event) !== null)
      return "rules";
    if (effect.type === "directorAsk" && askBlocker(state, world, event) !== null)
      return "director";
    if (effect.type === "clubMove" && relocationBlocker(state, event) !== null) return "flagship";
    if (effect.type === "reversalAnswer") {
      const late = event.facts.reversal?.chapter === "late";
      const why = answerBlocker(state, world, toldReversal(state, event), effect.answer, late);
      if (why !== null) return why;
    }
    if (effect.type === "keepClose") {
      const why = keepBlocker(state, world, event);
      if (why !== null) return why;
    }
    if (effect.type === "reversalRenew") {
      const kind = event.facts.reversal?.answer ?? "money";
      const why = answerBlocker(state, world, toldReversal(state, event), kind, false, true);
      if (why !== null) return why;
    }
  }
  return null;
}

function applyEffects(
  state: GameState,
  world: World,
  event: EventRecord,
  chosen: EventEffect[],
  clubId: number | null,
): GameState {
  let next = state;
  const effects = chosen;
  const index = world.countries.findIndex((country) => country.id === event.countryId);
  const population = world.countries[index]?.population;
  if (population === undefined) throw new Error("Unknown event market");
  for (const effect of effects) {
    // Card PP is invested in the card's own track (GDD v1.44).
    if (effect.type === "pp") {
      next = investCardPP(next, world, eventFamily(event), effect.amount);
      continue;
    }
    // A fork side taken on the growth-fork card (GDD v1.44).
    if (effect.type === "growthSide") {
      next = takeForkSide(next, world, event, effect.side);
      continue;
    }
    if (
      effect.type === "starHonors" ||
      effect.type === "starMentor" ||
      effect.type === "starStory" ||
      effect.type === "starBack" ||
      effect.type === "starSign"
    ) {
      next = applyStarEffect(next, world, event, effect);
      continue;
    }
    if (effect.type === "traditionStory") {
      const storyId = event.facts.tradition?.story?.storyId ?? 0;
      next = answerTraditionStory(next, world, storyId, effect.answer);
      continue;
    }
    if (effect.type === "ruleProposal") {
      next = acceptProposal(next, world, event);
      continue;
    }
    if (effect.type === "directorAsk") {
      next = grantAsk(next, world, event);
      continue;
    }
    if (effect.type === "clubMove") {
      next = moveClub(next, world, event);
      continue;
    }
    if (effect.type === "keepClose") {
      next = keepClose(next, world, event);
      continue;
    }
    if (effect.type === "reversalAnswer" || effect.type === "reversalRenew") {
      const told = event.facts.reversal;
      if (!told) throw new Error("Reversal answer without a reversal");
      const kind = effect.type === "reversalAnswer" ? effect.answer : told.answer;
      if (kind) next = answerReversal(next, world, told.reversalId, kind, told.chapter === "late");
      continue;
    }
    if (effect.type === "leagueCash") {
      // Not profit (GDD v1.39): the payout takes only a quarter's operating profit, so it stays.
      const at = next.countries.findIndex((c) => c.countryId === effect.countryId);
      const held = next.countries[at];
      if (!held?.league) continue;
      const countries = [...next.countries];
      countries[at] = {
        ...held,
        league: { ...held.league, cash: held.league.cash + effect.amount },
      };
      next = { ...next, countries };
      continue;
    }
    if (effect.type === "traditionWeight") {
      const traditions = next.culture.traditions.map((t) =>
        t.id === effect.traditionId
          ? { ...t, strength: Math.min(1, t.strength + effect.strength) }
          : t,
      );
      next = { ...next, culture: { ...next.culture, traditions } };
      continue;
    }
    if (effect.type === "derbyStoke") {
      // One extra meeting toward a derby between the season's top two (GDD v1.22).
      const season = event.facts.season;
      if (!season) throw new Error("Derby stoke without a season");
      const clubIds = [season.championId, season.runnerUpId].sort((a, b) => a - b);
      next = {
        ...next,
        culture: {
          ...next.culture,
          stokes: [...next.culture.stokes, { clubIds, season: season.season }],
        },
      };
      continue;
    }
    if (effect.type === "clubRating") {
      if (clubId === null) throw new Error("Club rating effect without a club");
      next = {
        ...next,
        flagship: moveClubRatings(next.flagship, world, clubId, effect.target, effect.steps),
      };
      continue;
    }
    // A bet on the chase waits for the season's final table (race.ts).
    if (effect.type === "chaseBet") continue;
    if (effect.type === "conversion" || effect.type === "spread") {
      next = {
        ...next,
        events: {
          ...next.events,
          modifiers: [
            ...next.events.modifiers,
            {
              eventId: event.id,
              countryId: event.countryId,
              effect,
              endQuarter: next.quarter + effect.quarters,
            },
          ],
        },
      };
      continue;
    }
    const current = next.countries[index];
    if (!current) throw new Error("Missing event market");
    let country = { ...current, fans: current.fans.map((fans) => ({ ...fans })) };
    const player = country.fans[PLAYER_INDEX];
    if (!player) throw new Error("Missing player fan bucket");
    if (effect.type === "leagueHealth" && country.league) {
      // HEALTH_LEVELS run from strongest to weakest.
      const rung = HEALTH_LEVELS.indexOf(country.league.health);
      const health =
        HEALTH_LEVELS[Math.max(0, Math.min(HEALTH_LEVELS.length - 1, rung - effect.steps))];
      if (health) country = { ...country, league: { ...country.league, health } };
    } else if (effect.type === "hardcoreDemotion" || effect.type === "rivalSetback") {
      const fans =
        effect.type === "hardcoreDemotion"
          ? player
          : country.fans.find((f) => f.sportId === event.facts.rivalId);
      if (fans) {
        const moved = Math.floor(fans.hardcore * effect.share);
        fans.hardcore -= moved;
        fans.casual += moved;
      }
    } else if (effect.type === "fanShift") {
      if (effect.target === "uninterestedToCasual")
        player.casual += Math.floor((population - player.casual - player.hardcore) * effect.share);
      else {
        const free = Math.max(0, population - country.fans.reduce((sum, f) => sum + f.hardcore, 0));
        const moved = Math.min(free, Math.floor(player.casual * effect.share));
        player.casual -= moved;
        player.hardcore += moved;
      }
    }
    const countries = [...next.countries];
    countries[index] = country;
    next = { ...next, countries };
  }
  return next;
}

/** Called only after action validation, or for a content-validated no-cost default. */
export function resolveEvent(
  state: GameState,
  world: World,
  eventId: number,
  choiceId: string | null,
  automatic = false,
): GameState {
  const event = state.events.pending.find((e) => e.id === eventId);
  const card = world.events.cards.find((c) => c.id === event?.templateId);
  if (!event || !card) throw new Error("Missing event");
  const cost = eventChoiceCost(state, world, card, event, choiceId);
  const effects = eventEffects(state, world, card, event, choiceId);
  const ppGained = effects.reduce(
    (sum, effect) => sum + (effect.type === "pp" ? effect.amount : 0),
    0,
  );
  // The founder's move lands in its own country and goes on record (GDD v1.54).
  const move = card.trigger === "founder" ? founderOffer(event, choiceId) : null;
  const paid = applyEffects(
    pay(state, eventChoicePayer(event), cost),
    world,
    move ? { ...event, countryId: move.countryId } : event,
    effects,
    ratedClub(event, choiceId),
  );
  // Letting an answer to a reversal go (GDD v1.49) is the free default, so it is no effect.
  const letGo = event.facts.reversal?.chapter === "holding" && choiceId === card.defaultChoice;
  const told = move ? recordFounderMove(paid, world, move) : paid;
  const answered = letGo ? pullOut(told, event) : told;
  // Going after a slump makes an enemy (GDD v1.57).
  const { swing } = event.facts;
  const next =
    swing && card.kind === "decision" && choiceId !== card.defaultChoice
      ? chaseSwing(answered, swing.swingId, event.countryId)
      : answered;
  const settled: EventRecord = {
    ...event,
    resolution: {
      choiceId,
      automatic,
      turn: state.turn,
      quarter: state.quarter,
      cost,
      ppGained,
      reward: rewardRecord(state, effects),
    },
  };
  return {
    ...next,
    events: {
      ...next.events,
      pending: next.events.pending.filter((e) => e.id !== eventId),
      history: [...next.events.history, settled].slice(-world.events.settings.historyLimit),
    },
  };
}

/** Uncollected rewards are never lost. Unresolved decisions take their advertised neutral option. */
export function settleEvents(state: GameState, world: World): GameState {
  let next = state;
  for (const event of state.events.pending) {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (!card) throw new Error("Missing event template");
    next = resolveEvent(next, world, event.id, card.defaultChoice, true);
  }
  return next;
}

/**
 * A moment's weight on the world map (GDD v1.26, v1.32): the card's own, raised to a headline for
 * a season's champion at a headline tier when the season tells a rare story, the breakout of the
 * sport's first star, its first Hall of Fame class and its first tradition (GDD v1.55: only the
 * first of each). Decisions have none.
 */
function momentWeight(
  state: GameState,
  world: World,
  card: EventTemplate,
  event: EventRecord,
): MomentWeight | null {
  if (card.weight !== "big") return card.weight;
  if (card.trigger === "hall") return classHeadline(state, event) ? "headline" : "big";
  // The flagship's Elite place or a big market's, lost (GDD v1.56).
  if (card.id === "elite-lost") {
    const people = world.countries.find((c) => c.id === event.countryId)?.population ?? 0;
    const big = people >= world.events.settings.rivalNews.bigMarketPopulation;
    return event.facts.elite?.seat || big ? "headline" : "big";
  }
  const told = event.facts.tradition;
  if (card.tradition === "born" && told)
    return state.culture.traditions[0]?.id === told.traditionId ? "headline" : "big";
  // A season at a headline tier is front-page news only when it tells a rare story (GDD v1.32).
  const season = event.facts.season;
  const tier = event.facts.leagueTier;
  const { flagshipHeadlineTiers, headlineStories } = world.events.settings;
  if (season && tier && flagshipHeadlineTiers.includes(tier)) {
    const seasons = state.flagship.seasons;
    const index = seasons.findIndex((s) => s.season === season.season);
    if (index >= 0 && seasonStories(seasons, index, world).some((s) => headlineStories.includes(s)))
      return "headline";
  }
  const first = state.landmarks.find((landmark) => landmark.kind === "firstStar");
  if (
    card.star === "breakout" &&
    first?.kind === "firstStar" &&
    first.playerId === event.facts.star?.playerId
  )
    return "headline";
  return "big";
}

const cardOf = (world: World, event: EventRecord) =>
  world.events.cards.find((c) => c.id === event.templateId);
const isMinor = (card: EventTemplate | undefined) =>
  card?.kind === "moment" && card.weight === "minor";
const inOrder = (events: readonly EventRecord[]) =>
  [...events].sort((a, b) => a.quarter - b.quarter || a.id - b.id).map((event) => event.id);

/** Every moment waiting to be collected, in the order they happened (GDD v1.51). */
export const momentIds = (state: GameState, world: World): number[] =>
  inOrder(state.events.pending.filter((event) => cardOf(world, event)?.kind === "moment"));

/** Minor moments waiting to be collected, in the order they happened (GDD v1.32). */
export const minorMomentIds = (state: GameState, world: World): number[] =>
  inOrder(state.events.pending.filter((event) => isMinor(cardOf(world, event))));

/**
 * This turn's small stories no mark on the map tells, for the news page's "In brief" (GDD v1.51).
 * Their rewards are banked, so they are read from the record.
 */
export function briefIds(state: GameState, world: World): number[] {
  const told = new Set(state.recap.last?.marks.map((mark) => mark.eventId));
  return inOrder(
    state.events.history.filter(
      (event) => event.turn === state.turn && !told.has(event.id) && isMinor(cardOf(world, event)),
    ),
  );
}

function storySeasons(state: GameState, event: Pick<EventRecord, "facts">) {
  const star = event.facts.star;
  if (!star?.story || star.story.outcome !== null) return [];
  // A contract's other star only set the price.
  const ids = star.story.kind === "rivalry" ? [star.playerId, star.candidateId] : [star.playerId];
  return ids.flatMap((id) => {
    const player = state.flagship.players.find((p) => p.id === id);
    return player
      ? [
          {
            playerId: player.id,
            clubId: player.clubId,
            seasons: starSeasons(state.flagship, player),
          },
        ]
      : [];
  });
}

export function eventSnapshots(state: GameState, world: World) {
  return state.events.pending.map((event) => {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (!card) throw new Error("Missing event template");
    return {
      ...event,
      kind: card.kind,
      weight: momentWeight(state, world, card, event),
      family: eventFamily(event),
      /** Who pays for its choices (GDD v1.44). */
      payer: eventChoicePayer(event),
      tone: card.tone,
      story: card.story,
      star: card.star,
      effects: eventEffects(state, world, card, event, null),
      arrivalEffects: card.arrivalEffects,
      defaultChoice: card.defaultChoice,
      /** What each answer to a reversal would commit now (GDD v1.49). */
      reversalTerms: reversalTerms(state, world, event),
      /** The seasons of the stars a running story is about (GDD v1.59), while it asks. */
      starSeasons: storySeasons(state, event),
      choices: card.choices
        .map((choice, rank) => ({
          ...choice,
          /** The league an orphaned seat's choice sends it to (GDD v1.40). */
          countryId: event.facts.seat?.candidates[rank] ?? null,
          cost: eventChoiceCost(state, world, card, event, choice.id),
          /** Its effects at its spend level (GDD v1.44); a cheap choice's catch stays apart. */
          effects: spendEffects(world, { ...choice, catch: [] }),
          blocker: eventBlocker(state, world, event.id, choice.id),
        }))
        // An orphaned seat's card offers only as many leagues as qualify.
        .filter((choice) => !event.facts.seat || choice.countryId !== null)
        // The founder's card shows the ways that are true now (GDD v1.54).
        .filter(
          (choice) =>
            card.trigger !== "founder" ||
            choice.id === card.defaultChoice ||
            founderOffer(event, choice.id) !== null,
        ),
    };
  });
}
export type EventSnapshot = ReturnType<typeof eventSnapshots>[number];

export function eventProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const countries = new Set(world.countries.map((c) => c.id));
  if (state.events.landmarkCursor > state.landmarks.length)
    problems.push("Event fact cursor is in the future");
  const seen = new Set<number>();
  for (const event of [...state.events.pending, ...state.events.history]) {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (!card || !countries.has(event.countryId)) {
      problems.push("Unknown event content or market");
      continue;
    }
    if (seen.has(event.id) || event.id >= state.events.nextId)
      problems.push("Invalid event sequence");
    seen.add(event.id);
    if (event.turn > state.turn || event.quarter > state.quarter)
      problems.push("Event occurs in the future");
    if (event.facts.rivalId && !state.rivals.some((r) => r.sportId === event.facts.rivalId))
      problems.push("Unknown event rival");
    const season = event.facts.season;
    // Season cards and the first award (GDD v1.33) tell a recorded season.
    if ((card.story !== null || card.trigger === "award") !== (season !== null))
      problems.push("Season facts on the wrong card");
    if ((card.trigger === "swing") !== (event.facts.swing !== undefined))
      problems.push("Boom or slump facts on the wrong card");
    if ((card.trigger === "regularLeft") !== (event.facts.farewell !== undefined))
      problems.push("A goodbye on the wrong card");
    if ((card.race !== null) !== (event.facts.race !== undefined))
      problems.push("Race facts on the wrong card");
    if (["founder", "founderReturn"].includes(card.trigger) !== (event.facts.founder !== undefined))
      problems.push("Founder facts on the wrong card");
    const star = event.facts.star;
    if ((card.star !== null) !== (star !== null)) problems.push("Star facts on the wrong card");
    const told = event.facts.tradition;
    if ((card.tradition !== null) !== (told !== null))
      problems.push("Tradition facts on the wrong card");
    if (told && told.traditionId >= state.culture.nextId)
      problems.push("Event names an unknown tradition");
    if (
      star &&
      (star.playerId >= state.flagship.nextPlayerId ||
        (star.candidateId ?? 0) >= state.flagship.nextPlayerId ||
        star.clubId >= state.flagship.nextClubId ||
        (star.otherClubId ?? 0) >= state.flagship.nextClubId ||
        star.season >= state.flagship.season)
    )
      problems.push("Event names an unknown flagship player, club or season");
    if (
      season &&
      (season.season >= state.flagship.season ||
        season.championId >= state.flagship.nextClubId ||
        season.runnerUpId >= state.flagship.nextClubId)
    )
      problems.push("Event names an unknown flagship season or club");
    if (
      event.resolution &&
      (event.resolution.turn < event.turn ||
        event.resolution.turn > state.turn ||
        event.resolution.quarter < event.quarter ||
        event.resolution.quarter > state.quarter)
    )
      problems.push("Invalid event resolution date");
    const choiceId = event.resolution?.choiceId;
    if (
      event.resolution &&
      (card.kind === "moment" ? choiceId !== null : !card.choices.some((c) => c.id === choiceId))
    )
      problems.push("Unknown resolved choice");
  }
  if (
    state.events.pending.some((e) => e.resolution) ||
    state.events.history.some((e) => !e.resolution)
  )
    problems.push("Invalid event queue membership");
  for (const [key, turn] of Object.entries(state.events.offered)) {
    const [templateId, countryId] = key.split("/");
    const card = world.events.cards.find((c) => c.id === templateId);
    if (
      !card ||
      (card.scope === "country"
        ? !countryId || !countries.has(countryId)
        : countryId !== undefined) ||
      turn > state.turn
    )
      problems.push("Invalid event cooldown");
  }
  for (const [templateId, season] of Object.entries(state.events.seasonOffered)) {
    const card = world.events.cards.find((c) => c.id === templateId);
    // Season cards, and the signing card's own season cooldown (GDD v1.37).
    if (
      !card ||
      (card.story === null && card.star !== "signing" && card.race === null) ||
      // A race card is offered while its season is played (GDD v1.54).
      season > state.flagship.season - (card.race === null ? 1 : 0)
    )
      problems.push("Invalid season card cooldown");
  }
  for (const modifier of state.events.modifiers)
    if (
      !countries.has(modifier.countryId) ||
      modifier.endQuarter <= state.quarter ||
      modifier.eventId >= state.events.nextId
    )
      problems.push("Invalid active event modifier");
  return problems;
}
