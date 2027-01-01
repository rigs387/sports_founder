import type { EventEffect, ReversalAnswerKind, StarAnswer, TraditionAnswer } from "../content";
import {
  type Action,
  type AxisId,
  activeClubs,
  answerPrice,
  answerShare,
  applyAction,
  backlashTotal,
  checkAction,
  type EventRecord,
  eventBlocker,
  eventChoiceCost,
  eventChoicePayer,
  fandomScore,
  fansOf,
  type GameState,
  keepingCost,
  moneyQuarters,
  optionNetDelta,
  ownersLoss,
  PLAYER_INDEX,
  priceIncome,
  purseCash,
  ratedClub,
  reversalTerms,
  spendEffects,
  spendLevel,
  type World,
  yearlyWage,
} from "../sim";

// How bots answer event decisions (tech plan 2.1). Without this every bot took the free default,
// so no campaign ever tested whether a paid choice is worth its PP. Each bot weighs a choice's
// effects by what it cares about and pays when the value beats the price. Like the rest of
// policy.ts, these weights shape bot behavior only; they are not game balance.
//
// A choice's value is the sum of its effects, each measured as a relative change to a fan bucket
// or to the league, so different effect types can be compared (star effects: see effectValue):
//   conversion/spread  (factor − 1) × years it lasts
//   fanShift           fans moved ÷ the bucket they join (casual or hardcore)
//   hardcoreDemotion   − share of the player's hardcore lost
//   rivalSetback       rival hardcore removed ÷ the player's hardcore there
//   leagueHealth       rungs climbed
//   clubRating         rating steps closed between the champion and the mean of the rest of
//                      the field (flagship season cards: competitive balance)
//   derbyStoke         a share of a derby's shelter against hardcore turnover (GDD v1.22)
//   pp                 PP gained, at the bot's PP price
// The price is cost × ppPrice ÷ the price level (price income ÷ the floor, GDD v1.34), because PP
// income grows with the sport as fast as prices do.
// "How much?" choices (GDD v1.44) are valued at their spend level: effects scaled and a cheap
// choice's catch counted (spendEffects), the price × the level's cost multiplier. So each bot's
// weights pick its level: the more it values the effect against money, the more it spends, and a
// purse near its reserve falls back to a cheaper level.

/** How far PP prices have risen from the floor (GDD v1.34): PP is worth less as prices climb. */
function priceLevel(state: GameState, world: World): number {
  return priceIncome(state, world) / world.config.ppPrices.minIncomePerQuarter;
}

export interface EventWeights {
  casual: number;
  hardcore: number;
  proximity: number;
  language: number;
  media: number;
  league: number;
  rival: number;
  /** Competitive balance in the flagship league, per rating step closed. */
  balance: number;
  /** Value of one PP at the price floor (GDD v1.34). */
  ppPrice: number;
}

export const EVENT_WEIGHTS = {
  /** Values every gain alike and PP cheaply: the naive bot takes almost any upside. */
  greedy: {
    casual: 1,
    hardcore: 1,
    proximity: 1,
    language: 1,
    media: 1,
    league: 1,
    rival: 1,
    balance: 1,
    ppPrice: 0.005,
  },
  builder: {
    casual: 1,
    hardcore: 1,
    proximity: 1,
    language: 1,
    media: 1,
    league: 1,
    rival: 1,
    balance: 1,
    ppPrice: 0.01,
  },
  turtle: {
    casual: 0.5,
    hardcore: 2,
    proximity: 0.5,
    language: 0.3,
    media: 0.3,
    league: 3,
    rival: 1,
    balance: 1.5,
    ppPrice: 0.015,
  },
  media: {
    casual: 1.5,
    hardcore: 0.5,
    proximity: 0.5,
    language: 1.5,
    media: 2,
    league: 0.5,
    rival: 0.5,
    balance: 0.5,
    ppPrice: 0.01,
  },
} satisfies Record<string, EventWeights>;

/**
 * What changing `axis` to `option` is worth to a bot that amends (GDD v1.20): the fit gain in
 * every market, weighted by its Fandom Score there, less the share of hardcore fans the backlash
 * would turn casual. The builder's own amendments and partners' proposals (GDD v1.41) both use it.
 */
export function amendmentValue(
  state: GameState,
  world: World,
  axis: AxisId,
  option: string,
): number {
  const { casualWeight } = world.config.fandomScore;
  const current = state.genome[axis];
  let total = 0;
  let gain = 0;
  let hardcore = 0;
  state.countries.forEach((country, index) => {
    const fans = country.fans[PLAYER_INDEX];
    if (!fans) return;
    hardcore += fans.hardcore;
    const weight = fandomScore(fans.casual, fans.hardcore, casualWeight);
    if (weight <= 0) return;
    total += weight;
    gain +=
      weight *
      (optionNetDelta(world, axis, option, index) - optionNetDelta(world, axis, current, index));
  });
  if (total <= 0 || hardcore <= 0) return Number.NEGATIVE_INFINITY;
  return gain / total - backlashTotal(state, world, axis, option) / hardcore;
}

/** What a slot's focus is worth, as a share of the fans where it stands, over an answer's term. */
const FOCUS_WORTH = 0.1;
/** What emptying the whole fund is worth, as a share of the player's fans. */
const FUND_WORTH = 0.03;
/** What a fully influential star's season away costs, as a share of the seat's fans. */
const STAR_WORTH = 0.05;

/**
 * An answer to a reversal (GDD v1.49): the fans it should save, less what it costs, both as shares
 * of the player's fans in the world. The card's own range is all a bot knows of what is at risk.
 */
function reversalValue(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts" | "countryId">,
  answer: ReversalAnswerKind,
  weights: EventWeights,
): number {
  const told = event.facts.reversal;
  const terms = reversalTerms(state, world, event);
  if (!told || !terms) return Number.NEGATIVE_INFINITY;
  const fansAt = (id: string | null) =>
    fansOf(
      state.countries.find((c) => c.countryId === id),
      PLAYER_INDEX,
    );
  const all = Math.max(
    1,
    state.countries.reduce((sum, c) => sum + fansOf(c, PLAYER_INDEX), 0),
  );
  // At an answered turning point the card's range is what the answer leaves.
  const share = answerShare(world, answer, terms.late);
  const left = told.chapter === "holding" ? Math.max(1 - share, 0.01) : 1;
  const saved = ((told.low + told.high) / 2 / left) * share;
  const cost = () => {
    switch (answer) {
      case "focus":
        // The slot earns where it goes and no longer where it was.
        return (
          fansAt(terms.focusLeaves) * FOCUS_WORTH * (terms.focusYears / 4) -
          (state.focus.includes(event.countryId) ? 0 : fansAt(event.countryId) * FOCUS_WORTH)
        );
      case "flagship": {
        const seat = state.countries.find((c) => c.countryId === state.flagship.countryId);
        const hardcore = seat?.fans[PLAYER_INDEX]?.hardcore ?? 0;
        return hardcore * terms.hardcoreLoss * terms.openings * weights.hardcore;
      }
      case "rule":
        return (terms.rule?.demoted ?? 0) * weights.hardcore;
      case "players":
        return terms.starIds.reduce((sum, id) => {
          const star = state.flagship.players.find((p) => p.id === id);
          return (
            sum + (star?.backing?.influence ?? 0) * STAR_WORTH * fansAt(state.flagship.countryId)
          );
        }, 0);
      case "money": {
        const price = answerPrice(state, world, moneyQuarters(world, told.causeId), terms.late);
        return (price / Math.max(1, purseCash(state, "fund"))) * FUND_WORTH * all;
      }
    }
  };
  return (saved * weights.casual - cost()) / all;
}

/** What an answer to a tradition's question is worth (GDD v1.60), read from what the card says. */
function traditionAnswerValue(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts"> | null,
  answer: TraditionAnswer,
  weights: EventWeights,
): number {
  const { derby, chant, shelter, turnoverCut, stories } = world.config.culture;
  const told = state.culture.traditions.find((t) => t.id === event?.facts.tradition?.traditionId);
  const abroad = Math.max(0, (told?.followers.length ?? 1) - 1);
  switch (answer) {
    case "weekend":
      return (
        (stories.derby.lift - 1) * derby.casual * weights.casual +
        ((stories.derby.lift - 1) * derby.income - stories.derby.weekend) * weights.league
      );
    case "help":
      return 2 * derby.casual * weights.casual + derby.income * weights.league;
    case "invite":
      return (stories.curse.watched - 1) * weights.casual;
    case "sell-curse":
      return 2 * (stories.curse.sold - 1) * weights.casual - 0.1 * weights.hardcore;
    case "around":
      return 6 * shelter.venue * turnoverCut * weights.hardcore;
    case "wait":
      return -0.1 * weights.league;
    case "sell-chant":
      return (
        stories.chant.seasons * (stories.chant.heard - 1) * weights.casual +
        stories.chant.sell * weights.league -
        4 * chant.hardcore * weights.hardcore
      );
    case "keep-chant":
      return (1 + abroad) * chant.hardcore * weights.hardcore;
    default:
      return 0;
  }
}

/** What an answer to a star's story is worth (GDD v1.59), read from what the card says. */
function starAnswerValue(
  state: GameState,
  world: World,
  starId: number | null,
  event: Pick<EventRecord, "facts" | "countryId"> | null,
  answer: StarAnswer,
  weights: EventWeights,
): number {
  const { backing, starStories, contracts } = world.config.flagship;
  const star = state.flagship.players.find((p) => p.id === starId);
  const told = event?.facts.star;
  const pull = backing.casualConversion * weights.casual + backing.mediaReach * weights.media;
  const influence = (star?.backing?.influence ?? 0) * (star?.backing?.weight ?? 1);
  switch (answer) {
    case "sell":
      return (starStories.rivalry.sold - 1) * starStories.rivalry.later * weights.casual;
    case "poster":
      return (starStories.rivalry.poster - 1) * 2 * starStories.rivalry.later * weights.casual;
    case "pay":
    case "half": {
      // Only a league abroad takes the star's pull away; a club at home only weakens the season.
      const kept = told?.toId ? influence * contracts.seasons * pull : 0.1 * weights.balance;
      const seat = state.countries.find((c) => c.countryId === state.flagship.countryId);
      const raise = answer === "pay" ? (told?.story?.ask ?? 0) : (told?.story?.half ?? 0);
      const extra =
        contracts.seasons * (raise - yearlyWage(state, world, star?.contract?.pay ?? 1));
      const price = (extra / Math.max(1, seat?.league?.cash ?? 0)) * weights.league;
      return (answer === "pay" ? kept : contracts.halfAccept * kept) - price;
    }
    case "more":
      return 0.1 * weights.casual;
    case "farewell":
      return influence * 0.5 * pull;
    case "teach":
      return world.config.flagship.stars.mentorShare * influence * pull;
    default:
      return 0;
  }
}

function effectValue(
  state: GameState,
  world: World,
  countryId: string,
  rivalId: string | null,
  championId: number | null,
  starId: number | null,
  effect: EventEffect,
  weights: EventWeights,
  proposal: { axis: string; to: string } | null = null,
  event: Pick<EventRecord, "facts" | "countryId"> | null = null,
): number {
  const index = world.countries.findIndex((country) => country.id === countryId);
  const country = state.countries[index];
  const fans = country?.fans[PLAYER_INDEX];
  const population = world.countries[index]?.population ?? 0;
  if (!country || !fans) return 0;
  switch (effect.type) {
    case "reversalAnswer":
      return event ? reversalValue(state, world, event, effect.answer, weights) : 0;
    // The same answer once more, valued like the first (GDD v1.49).
    case "reversalRenew": {
      const kind = event?.facts.reversal?.answer;
      return event && kind ? reversalValue(state, world, event, kind, weights) : 0;
    }
    case "conversion":
    case "spread":
      return (effect.factor - 1) * (effect.quarters / 4) * weights[effect.target];
    case "fanShift":
      return effect.target === "uninterestedToCasual"
        ? ((population - fans.casual - fans.hardcore) * effect.share * weights.casual) /
            Math.max(1, fans.casual)
        : (fans.casual * effect.share * weights.hardcore) / Math.max(1, fans.hardcore);
    case "hardcoreDemotion":
      return -effect.share * weights.hardcore;
    case "rivalSetback": {
      const rival = country.fans.find((f) => f.sportId === rivalId);
      return ((rival?.hardcore ?? 0) * effect.share * weights.rival) / Math.max(1, fans.hardcore);
    }
    case "leagueHealth":
      return effect.steps * weights.league;
    case "pp":
      return (effect.amount * weights.ppPrice) / priceLevel(state, world);
    // Late rewards by kind (GDD v1.39), valued like the effects they resemble.
    case "leagueCash": {
      const league = state.countries.find((c) => c.countryId === effect.countryId)?.league;
      return league ? (effect.amount / Math.max(1, league.cash)) * weights.league : 0;
    }
    case "traditionWeight":
      return effect.strength * weights.hardcore;
    // Star cards (GDD v1.16). Honors and mentoring keep some of a backed star's influence working
    // after they retire; keeping a star holds their strength at their old club for league cash.
    case "starHonors":
    case "starMentor": {
      const { casualConversion, mediaReach } = world.config.flagship.backing;
      const { afterglowSeasons, mentorShare } = world.config.flagship.stars;
      const star = state.flagship.players.find((p) => p.id === starId);
      const seasons =
        effect.type === "starHonors"
          ? afterglowSeasons / 2
          : mentorShare * world.config.flagship.backing.influenceSeasons;
      return (
        (star?.backing?.influence ?? 0) *
        seasons *
        (casualConversion * weights.casual + mediaReach * weights.media)
      );
    }
    // Someone's story (GDD v1.49): a late bloomer is a star to back; the others are weighed as the
    // surge they could bring there against what keeping them takes from a league.
    case "keepClose": {
      const kind = event?.facts.story?.kind;
      const { returnQuarters, endQuarters, heir, fan } = world.config.lifeStories;
      if (kind === "late-bloomer") {
        const { casualConversion, mediaReach, influenceSeasons } = world.config.flagship.backing;
        return influenceSeasons * (casualConversion * weights.casual + mediaReach * weights.media);
      }
      // A fan's request: casual fans won faster, or the rival's pushes made stronger.
      if (kind === "fan")
        return (fan.casualConversion - 1 + (fan.strengthen - 1) / 10) * weights.casual;
      const { low, high } = world.config.reversals.risk.start;
      const surge = ((low + high) / 2) * weights.casual;
      if (kind === "heir") return surge - heir.openingDayGate * weights.league;
      const years = (returnQuarters.min + endQuarters.min) / 4;
      const { league } = country;
      if (!league) return 0;
      const paid = 4 * years * keepingCost(state, world, index, league.tier);
      return surge - (paid / Math.max(1, league.cash)) * weights.league;
    }
    case "starBack": {
      // Backing from a breakout card (GDD v1.35): a star at full influence, held for the
      // seasons influence takes to grow.
      // Its weight is the spend level's (GDD v1.44).
      const { casualConversion, mediaReach, influenceSeasons } = world.config.flagship.backing;
      return (
        (effect.weight ?? 1) *
        influenceSeasons *
        (casualConversion * weights.casual + mediaReach * weights.media)
      );
    }
    case "ruleProposal":
      // A partner's proposal (GDD v1.41), valued as the builder values its own amendments.
      return proposal
        ? amendmentValue(state, world, proposal.axis as AxisId, proposal.to) * weights.hardcore
        : 0;
    // A fork side (GDD v1.44): bots answer growth-fork cards by their own rules (policy.ts).
    case "growthSide":
      return 0;
    case "clubMove": {
      // A club relocation (GDD v1.41): a stronger failing club and the owners' losses avoided,
      // against the hardcore fans it costs at the seat.
      const { ratingLift, hardcoreLoss } = world.config.flagship.relocation;
      const cash = Math.max(1, country.league?.cash ?? 0);
      return (
        (ratingLift / world.config.flagship.stories.ratingStep) * weights.balance +
        (ownersLoss(state, world) / cash) * weights.league -
        hardcoreLoss * weights.hardcore
      );
    }
    case "directorAsk":
      // A director's ask (GDD v1.41): bots read it as goodwill worth half a league rung, since
      // declining uses up the director's patience.
      return 0.5 * weights.league;
    case "starSign": {
      // A player from abroad (GDD v1.37): the broadcast's link into their home market grows
      // while they play, for the seasons a backing takes to grow.
      const { influenceSeasons } = world.config.flagship.backing;
      return influenceSeasons * world.config.standouts.follow.link * weights.media;
    }
    case "traditionStory":
      return traditionAnswerValue(state, world, event, effect.answer, weights);
    case "starStory":
      return starAnswerValue(state, world, starId, event, effect.answer, weights);
    case "derbyStoke": {
      // A share of a derby (GDD v1.22): one meeting of those it needs, at its starting strength,
      // as the hardcore turnover it would spare at full weight.
      const { derby, startStrength, turnoverCut, weightCap } = world.config.culture;
      return (startStrength / weightCap / derby.meetings) * turnoverCut * weights.hardcore;
    }
    // A bet on the chase (GDD v1.54): a runaway leader is caught about one time in five.
    case "chaseBet": {
      const expected = 0.2 * (effect.win - 1) + 0.8 * (effect.lose - 1);
      return expected * (effect.quarters / 4) * weights.casual;
    }
    case "clubRating": {
      const clubs = activeClubs(state.flagship);
      const champion = clubs.find((club) => club.id === championId);
      const field = clubs.filter((club) => club.id !== championId);
      if (!champion || field.length === 0) return 0;
      const gap = champion.rating - field.reduce((sum, c) => sum + c.rating, 0) / field.length;
      const step = world.config.flagship.stories.ratingStep;
      const moved = effect.target === "champion" ? effect.steps * step : -effect.steps * step;
      return ((Math.abs(gap) - Math.abs(gap + moved)) / step) * weights.balance;
    }
  }
}

/** Net value of a choice to a bot: its effects minus its price. */
export function choiceValue(
  state: GameState,
  world: World,
  eventId: number,
  choiceId: string,
  weights: EventWeights,
): number {
  const event = state.events.pending.find((e) => e.id === eventId);
  const card = world.events.cards.find((c) => c.id === event?.templateId);
  const choice = card?.choices.find((c) => c.id === choiceId);
  if (!event || !card || !choice) return Number.NEGATIVE_INFINITY;
  const gains = spendEffects(world, choice).reduce(
    (sum, effect) =>
      sum +
      effectValue(
        state,
        world,
        event.countryId,
        event.facts.rivalId,
        ratedClub(event, choiceId),
        event.facts.star?.playerId ?? null,
        effect,
        weights,
        event.facts.proposal ?? null,
        event,
      ),
    0,
  );
  // A reversal's money answer is weighed against the fund it leaves (reversalValue).
  if (event.facts.reversal) return gains;
  // Valued as before money prices (GDD v1.44): the choice's quarters at the lowest PP income, so
  // bots weigh a choice the same whatever pays.
  const backs = choice.effects.some(
    (effect) =>
      effect.type === "starBack" ||
      (effect.type === "keepClose" && event.facts.story?.kind === "late-bloomer"),
  );
  const quarters = backs ? world.config.flagship.backing.priceQuarters : choice.quarters;
  const price =
    quarters *
    spendLevel(world, choice).cost *
    world.config.ppPrices.minIncomePerQuarter *
    weights.ppPrice;
  return gains - price;
}

/** Money each purse keeps back when a bot answers cards (GDD v1.44). */
export interface Reserves {
  fund: number;
  seat: number;
}

/**
 * Answers every pending decision with its best-valued legal choice that leaves its payer's reserve, or
 * leaves it for the default when nothing beats the default. Moments are left for End Turn to
 * collect, as before.
 */
export function chooseEvents(
  state: GameState,
  world: World,
  weights: EventWeights,
  reserves: Reserves,
  /** Whether the bot amends rules: one that never does turns every proposal down (GDD v1.41). */
  amend = false,
): { state: GameState; actions: Action[] } {
  let current = state;
  const actions: Action[] = [];
  for (const event of state.events.pending) {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (card?.kind !== "decision" || card.trigger === "growthFork") continue;
    let best: { choiceId: string; value: number } | null = null;
    for (const choice of card.choices) {
      if (eventBlocker(current, world, event.id, choice.id) !== null) continue;
      if (
        !amend &&
        choice.effects.some(
          (effect) =>
            effect.type === "ruleProposal" ||
            (effect.type === "reversalAnswer" && effect.answer === "rule") ||
            (effect.type === "reversalRenew" && event.facts.reversal?.answer === "rule"),
        )
      )
        continue;
      const cost = eventChoiceCost(current, world, card, event, choice.id);
      const payer = eventChoicePayer(event);
      if (cost > 0 && purseCash(current, payer) - cost < reserves[payer]) continue;
      const value = choiceValue(current, world, event.id, choice.id, weights);
      const isDefault = choice.id === card.defaultChoice;
      if (best === null || value > best.value || (value === best.value && isDefault)) {
        best = { choiceId: choice.id, value };
      }
    }
    if (best === null || best.choiceId === card.defaultChoice) continue;
    const action: Action = { type: "chooseEvent", eventId: event.id, choiceId: best.choiceId };
    if (checkAction(current, world, action) !== null) continue;
    current = applyAction(current, world, action);
    actions.push(action);
  }
  return { state: current, actions };
}
