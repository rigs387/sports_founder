import { type EventEffect, type EventTemplate, STAR_STORY_CARDS, type StarCard } from "../content";
import type { EventRecord, EventState, StarFacts } from "./events-state";
import { backingPrice, backStarBlocker, clubSeasonScores, newBacking } from "./flagship";
import { allStarStories } from "./star-facts";
import { answerStarBlocker, answerStarStory, halfOffer, yearlyWage } from "./star-stories";
import { storyTellsStar } from "./story-turns";
import { canJoin, joinFlagship, signingOffer } from "./talent";
import {
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type Player,
  type StarStory,
  type World,
} from "./types";

// Flagship stars as cards (GDD v1.16). Every card is built from recorded facts: a season summary's
// new star, or a star landmark (final season announced, retirement, move, scoring record, a drop
// at full influence). The breakout moment takes no moment slot; the other moments use moment
// slots and the decisions count against the decision cap, offered after the season cards. Every
// decision's free default has no effect: an unanswered succession lets the star go. Running stories
// (GDD v1.59, src/sim/star-stories.ts) are told from their landmarks. Since GDD v1.35 a season can make several stars: the sport's first star is
// the headline breakout moment; every later one is a backable breakout, a decision that offers
// Back at the backing price (its free default backs no one) and takes no slot.

/** Career totals in the flagship league: scores, matches and seasons played. */
function careerTotals(player: Player) {
  return {
    scores: player.career.reduce((sum, line) => sum + line.scores, 0),
    matches: player.career.reduce((sum, line) => sum + line.matches, 0),
    seasons: player.career.length,
  };
}

/**
 * The successor a succession card names (GDD v1.16): the season's top-scoring leading player at
 * the star's league who is no star, unbacked, not in their own final season and younger than
 * mentorMaxAge next season.
 */
export function mentorCandidate(state: GameState, world: World, star: Player, season: number) {
  const { mentorMaxAge } = world.config.flagship.stars;
  const lines = state.flagship.players.flatMap((player) => {
    const line = player.career.find((l) => l.season === season);
    const eligible =
      player.id !== star.id &&
      player.retiredSeason === null &&
      !player.finalSeason &&
      player.starSince === null &&
      player.backing === null &&
      season + 1 - player.birthSeason < mentorMaxAge;
    return line && eligible ? [{ player, scores: line.scores }] : [];
  });
  lines.sort((a, b) => b.scores - a.scores || a.player.id - b.player.id);
  return lines[0]?.player ?? null;
}

type StarFactCard = { card: StarCard; facts: StarFacts; countryId: string };

/** The cards a star fact calls for, and the facts each records (none, or several breakouts). */
function starFacts(state: GameState, world: World, landmark: Landmark): StarFactCard[] {
  if (landmark.kind !== "seasonChampion") {
    const one = starFact(state, world, landmark);
    return one ? [one] : [];
  }
  const summary = state.flagship.seasons.find((s) => s.season === landmark.season);
  if (!summary) return [];
  const first = state.landmarks.find((l) => l.kind === "firstStar");
  // A standout abroad the player may sign for a club whose leader retired (GDD v1.37).
  const offer = signingOffer(state, world);
  const signing: StarFactCard[] = offer
    ? [
        {
          card: "signing",
          countryId: offer.standout.countryId,
          facts: {
            playerId: offer.standout.id,
            clubId: offer.opening.club.id,
            otherClubId: null,
            candidateId: null,
            season: summary.season,
            scores: 0,
            matches: 0,
            clubScores: 0,
            seasons: 0,
          },
        },
      ]
    : [];
  const breakouts = summary.newStarIds.flatMap((starId): StarFactCard[] => {
    const star = state.flagship.players.find((p) => p.id === starId);
    const line = star?.career.find((l) => l.season === landmark.season);
    if (!star || !line) return [];
    const career = careerTotals(star);
    return [
      {
        card: first?.kind === "firstStar" && first.playerId === star.id ? "breakout" : "backable",
        countryId: summary.countryId,
        // Key order follows the save schema (starFactsSchema).
        facts: {
          playerId: star.id,
          clubId: line.clubId,
          otherClubId: null,
          candidateId: null,
          season: summary.season,
          scores: line.scores,
          matches: line.matches,
          clubScores: clubSeasonScores(summary, line.clubId),
          seasons: career.seasons,
        },
      },
    ];
  });
  return [...breakouts, ...signing];
}

/** The card that asks a story's question. */
function askedBy(story: StarStory): StarCard {
  if (story.kind === "rivalry") return story.stage === 2 ? "rivalryBoils" : "rivalry";
  return story.kind === "record" ? "recordChase" : story.kind;
}

/** The card a star landmark other than a season's end calls for, and its facts; null if none. */
function starFact(state: GameState, world: World, landmark: Landmark): StarFactCard | null {
  const players = state.flagship.players;
  const find = (id: number) => players.find((player) => player.id === id);
  // Key order follows the save schema (starFactsSchema), so saves re-serialize byte-identically.
  const base = (player: Player, clubId: number, season: number): StarFacts => {
    const career = careerTotals(player);
    return {
      playerId: player.id,
      clubId,
      otherClubId: null,
      candidateId: null,
      season,
      scores: career.scores,
      matches: career.matches,
      clubScores: 0,
      seasons: career.seasons,
    };
  };
  switch (landmark.kind) {
    case "starFinalSeason": {
      const star = find(landmark.playerId);
      if (!star) return null;
      // A star already teaching a successor (GDD v1.59) has settled it.
      const asks = landmark.backed && star.backing?.mentee == null;
      const candidate = asks ? mentorCandidate(state, world, star, landmark.season) : null;
      return {
        card: asks ? "succession" : "finalSeason",
        countryId: landmark.countryId,
        facts: {
          ...base(star, landmark.clubId, landmark.season),
          candidateId: candidate?.id ?? null,
        },
      };
    }
    case "starRetired": {
      const star = find(landmark.playerId);
      // A record chase tells its own ending (GDD v1.59).
      const told = allStarStories(state).some(
        (s) => s.kind === "record" && s.playerId === landmark.playerId && s.answer !== "retire",
      );
      if (!star || told) return null;
      return {
        card: "retired",
        countryId: landmark.countryId,
        facts: base(star, landmark.clubId, landmark.season),
      };
    }
    case "starMoved": {
      const star = find(landmark.playerId);
      // A backed star's move is their contract story's ending (GDD v1.59).
      if (!star || landmark.backed) return null;
      return {
        card: "moved",
        countryId: landmark.countryId,
        facts: { ...base(star, landmark.to, landmark.season), otherClubId: landmark.from },
      };
    }
    case "starLeft": {
      const star = find(landmark.playerId);
      if (!star) return null;
      const facts = base(star, landmark.clubId, landmark.season);
      return {
        card: "left",
        countryId: landmark.countryId,
        facts: { ...facts, toId: landmark.toId },
      };
    }
    case "starStory": {
      const story = allStarStories(state).find((s) => s.id === landmark.storyId);
      const star = find(story?.playerId ?? 0);
      if (!story || !star) return null;
      const season = state.flagship.season - 1;
      const other = find(story.otherId ?? 0);
      const wage = yearlyWage(state, world, star.contract?.pay ?? 1);
      return {
        card: landmark.outcome !== null ? "storyEnd" : askedBy(story),
        countryId: landmark.countryId,
        facts: {
          // A star who changed clubs left the one the story began at.
          ...base(star, landmark.outcome === "club" ? story.clubId : star.clubId, season),
          otherClubId: story.toClubId ?? other?.clubId ?? null,
          candidateId: story.otherId,
          story: {
            storyId: story.id,
            kind: story.kind,
            outcome: landmark.outcome,
            from: story.from,
            to: story.to,
            wage,
            ask: yearlyWage(state, world, story.ask),
            half: yearlyWage(state, world, halfOffer(star, story.ask)),
            moved: story.moved,
          },
          ...(story.toId && { toId: story.toId }),
        },
      };
    }
    case "scoringRecord": {
      const star = find(landmark.playerId);
      if (!star) return null;
      return {
        card: "record",
        countryId: landmark.countryId,
        facts: { ...base(star, star.clubId, landmark.season), scores: landmark.scores },
      };
    }
    case "talentJoined": {
      // A signed player's arrival was the player's own choice: no news of it.
      const star = find(landmark.playerId);
      if (!star || landmark.signed) return null;
      return {
        card: "arrived",
        countryId: landmark.countryId,
        facts: base(star, landmark.clubId, landmark.season),
      };
    }
    case "starDropped": {
      const star = find(landmark.playerId);
      if (!star) return null;
      return {
        card: "dropped",
        countryId: landmark.countryId,
        facts: base(star, star.clubId, landmark.season),
      };
    }
    default:
      return null;
  }
}

/** Whether a card is offered without taking a slot (the season's champion and a star's breakout). */
export function takesNoSlot(card: EventTemplate | undefined): boolean {
  // Deal news never waits for a slot: a breach must reach the player (GDD v1.28).
  // Nor does a Hall of Fame class (GDD v1.31), nor a minor first marked noSlot (GDD v1.34).
  return (
    card?.noSlot === true ||
    card?.story === "champion" ||
    card?.star === "breakout" ||
    card?.star === "backable" ||
    // A player arriving from abroad changes where the league airs (GDD v1.37).
    card?.star === "arrived" ||
    // A tradition's news and questions are few (GDD v1.60).
    card?.trigger === "tradition" ||
    // So does a running story: it waits for its answer (GDD v1.59).
    (card?.star != null && (card.star in STAR_STORY_CARDS || card.star === "storyEnd")) ||
    card?.star === "left" ||
    card?.deal != null ||
    card?.trigger === "hall" ||
    card?.trigger === "award" ||
    card?.trigger === "countermove" ||
    card?.trigger === "championship" ||
    card?.trigger === "legacy" ||
    card?.trigger === "stoppage" ||
    // A growth fork (GDD v1.44) holds its track until answered: it never waits for a slot.
    card?.trigger === "growthFork" ||
    // A reversal's chapters come once (GDD v1.49).
    card?.trigger === "reversal" ||
    card?.trigger === "lifeStory" ||
    card?.trigger === "regularLeft" ||
    // The torch passes once a generation (GDD v1.61).
    card?.trigger === "familyHandoff" ||
    // So do a rival sport's boom and slump (GDD v1.57).
    card?.trigger === "swing" ||
    card?.trigger === "growthLevel" ||
    // Opening day is the season's own news (GDD v1.54).
    card?.race === "opening"
  );
}

/**
 * Offers the star cards the recent landmarks call for, within the moment and decision caps
 * (`room` counts what is left of each); the breakout moment takes no slot.
 */
export function offerStarCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
  room: { moment: number; decision: number },
): EventState {
  const pending = [...events.pending];
  const modifiers = [...events.modifiers];
  const seasonOffered = { ...events.seasonOffered };
  let nextId = events.nextId;
  const left = { ...room };
  for (const landmark of recent)
    for (const fact of starFacts(state, world, landmark)) {
      const card = world.events.cards.find((c) => c.star === fact.card);
      if (!card || state.ppTier < card.minTier) continue;
      // A late bloomer's story asks in place of the backing card (GDD v1.49).
      if (fact.card === "backable" && storyTellsStar(state, fact.facts.playerId)) continue;
      if (fact.card === "signing") {
        // Offered at most once in cardEverySeasons (GDD v1.37).
        const last = seasonOffered[card.id];
        const { cardEverySeasons } = world.config.standouts.talentPull;
        if (last !== undefined && fact.facts.season - last < cardEverySeasons) continue;
        if (left.decision <= 0) continue;
        seasonOffered[card.id] = fact.facts.season;
      }
      if (!takesNoSlot(card)) {
        if (left[card.kind] <= 0) continue;
        left[card.kind] -= 1;
      }
      const country = state.countries.find((c) => c.countryId === fact.countryId);
      const fans = country?.fans[PLAYER_INDEX];
      if (!country || !fans) continue;
      const id = nextId++;
      pending.push({
        id,
        templateId: card.id,
        countryId: country.countryId,
        turn: state.turn,
        // When the star's fact happened (GDD v1.24).
        quarter: landmark.quarter,
        facts: {
          casual: fans.casual,
          hardcore: fans.hardcore,
          leagueTier: country.league?.tier ?? null,
          health: country.league?.health ?? null,
          rivalId: null,
          season: null,
          star: fact.facts,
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
    }
  return { ...events, pending, modifiers, seasonOffered, nextId };
}

/** The breakout moment's PP by league tier. */
export function breakoutPP(world: World, event: Pick<EventRecord, "facts">): number {
  return world.config.flagship.stars.breakoutPP[event.facts.leagueTier ?? "amateur"];
}

/**
 * Why a star effect cannot be chosen now ("slots" when every backing slot is taken), or null if it
 * can.
 */
export function starEffectBlocker(
  state: GameState,
  world: World,
  event: EventRecord,
  effect: EventEffect,
): "star" | "slots" | "bothBacked" | "noPupil" | null {
  const facts = event.facts.star;
  if (!facts) return effect.type.startsWith("star") ? "star" : null;
  const find = (id: number | null) => state.flagship.players.find((p) => p.id === id);
  const star = find(facts.playerId);
  const playing = (player: Player | undefined): player is Player =>
    player !== undefined && player.retiredSeason === null;
  switch (effect.type) {
    case "starHonors":
      // Only while the star is still backed and playing their final season.
      return playing(star) && star.finalSeason && star.backing !== null ? null : "star";
    case "starMentor": {
      const candidate = find(facts.candidateId);
      if (!playing(star) || !star.finalSeason || star.backing === null) return "star";
      return playing(candidate) &&
        !candidate.finalSeason &&
        candidate.backing === null &&
        candidate.starSince === null
        ? null
        : "star";
    }
    case "starBack": {
      // The backing rules (GDD v1.16); the price is the choice's cost (eventChoiceCost).
      const blocker = backStarBlocker(state, world, facts.playerId);
      if (blocker === "slots") return "slots";
      return blocker === null || blocker === "money" ? null : "star";
    }
    case "starSign":
      // The standout must still be abroad and the club's place still open (GDD v1.37).
      return canJoin(state, facts.playerId, facts.clubId) ? null : "star";
    case "starStory":
      return answerStarBlocker(state, facts.story?.storyId ?? 0, effect.answer);
    default:
      return null;
  }
}

/** Applies a star effect (checked by starEffectBlocker). */
export function applyStarEffect(
  state: GameState,
  world: World,
  event: EventRecord,
  effect: EventEffect,
): GameState {
  const facts = event.facts.star;
  if (!facts) throw new Error("Star effect without star facts");
  if (effect.type === "starSign")
    return joinFlagship(state, world, facts.playerId, facts.clubId, true);
  if (effect.type === "starStory")
    return answerStarStory(state, world, facts.story?.storyId ?? 0, effect.answer);
  const players = state.flagship.players.map((player) => ({ ...player }));
  const star = players.find((p) => p.id === facts.playerId);
  if (!star) throw new Error("Star effect names an unknown player");
  if (effect.type === "starBack") {
    // Paid as the choice's cost; influence starts at 0, as on the offseason screen, and works at
    // the spend level's weight (GDD v1.44).
    const weight = effect.weight ?? 1;
    const levels = Object.values(world.events.settings.spend);
    const cost = levels.find((level) => level.effect === weight)?.cost ?? 1;
    star.backing = newBacking(state.flagship.season, backingPrice(state, world) * cost, weight);
  } else if (effect.type === "starHonors" && star.backing) {
    star.backing = { ...star.backing, honors: true };
  } else if (effect.type === "starMentor" && star.backing) {
    star.backing = { ...star.backing, mentee: facts.candidateId };
  }
  return { ...state, flagship: { ...state.flagship, players } };
}
