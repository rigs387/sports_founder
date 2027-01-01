import { useTranslation } from "react-i18next";
import type { EventEffect, ReversalAnswerKind, TraditionAsk } from "../../../content";
import type {
  EventRecord,
  EventSnapshot,
  ReversalTerms,
  TraditionFacts,
  TraditionSnapshot,
} from "../../../sim";
import { useAwardWords } from "../awards/words";
import { cursedSeasons, useTraditionWords } from "../culture/traditions";
import { useDealPartnerName } from "../deals/partners";
import { useOrdinal } from "../elite/EliteStatus";
import { Effects } from "../growth/GrowthScreen";
import { PLAIN_TERMS, useTermVars } from "../identity/terms";
import { mapSettings } from "../map/model";
import { TOGETHER } from "../news/news";
import { variantOf } from "../press/outlet";
import { finalScore } from "../rival-stars/final-words";
import { useRivalStarWords } from "../rival-stars/words";
import { useRivalTraditionWords } from "../rival-traditions/words";
import { useGameStore } from "../state/game-store";
import { useStoryWords } from "../stories/words";

// The words of event cards, shared by the board (the journal) and the pop-up event window
// (GDD v1.25): titles, bodies and effect lines, all built from the facts recorded on the card.

/** Names and numbers a star effect's line needs (GDD v1.16). */
interface StarValues {
  candidate?: string;
  /** What an answer to a star's story does, in its card's words (GDD v1.59). */
  answer?: string;
  /** The fork a growth-fork card offers (GDD v1.44). */
  fork?: string | null;
  /** The personal story a card asks about (GDD v1.49). */
  storyId?: number;
  /** The club a race or founder card's rating effect is about (GDD v1.54). */
  club?: string;
  /** The reversal's country and what each answer would commit now (GDD v1.49). */
  reversal?: {
    countryId: string;
    terms: ReversalTerms | null;
    /** The answer in force at an answered turning point. */
    answer: ReversalAnswerKind | null;
  };
}

/** What an answer to a reversal commits, what it costs, and what it saves (GDD v1.49). */
function AnswerLines({
  kind,
  countryId,
  terms,
}: {
  kind: ReversalAnswerKind;
  countryId: string;
  terms: ReversalTerms;
}) {
  const { t, i18n } = useTranslation();
  const { snapshot, names } = useGameStore();
  if (!snapshot) return null;
  const place = (id: string) => names?.countries[id] ?? id;
  const country = place(countryId);
  const { rule } = terms;
  const lines: string[] = [];
  const catches: string[] = [];
  if (kind === "focus") {
    const key = terms.focusLeaves
      ? "focusMoved"
      : snapshot.focus.includes(countryId)
        ? "focusKept"
        : "focusEmpty";
    const from = place(terms.focusLeaves ?? "");
    lines.push(t(`events.reversal.${key}`, { country, from, years: terms.focusYears }));
  } else if (kind === "flagship") {
    const count = terms.openings;
    lines.push(t("events.reversal.flagship", { count, country }));
    catches.push(
      t("events.reversal.flagshipCatch", {
        count,
        gate: terms.gateCut,
        hardcore: terms.hardcoreLoss,
        seat: place(snapshot.flagship.countryId),
      }),
    );
  } else if (kind === "players" && terms.starIds.length > 0) {
    const count = terms.starIds.length;
    const players = new Intl.ListFormat(i18n.language).format(
      terms.starIds.map((id) => snapshot.flagship.players.find((p) => p.id === id)?.name ?? ""),
    );
    lines.push(t("events.reversal.players", { count, players, country }));
    catches.push(t("events.reversal.playersCatch", { count }));
  } else if (kind === "rule" && rule) {
    lines.push(
      t("events.reversal.rule", {
        rule: t(`genome.axes.${rule.axis}`),
        from: t(`genome.options.${rule.axis}.${rule.from}`),
        to: t(`genome.options.${rule.axis}.${rule.to}`),
      }),
    );
    catches.push(t("events.reversal.ruleCatch", { demoted: rule.demoted }));
  }
  const saves = kind === "money" ? "money" : "attention";
  lines.push(t(`events.reversal.saves.${saves}${terms.late ? "Late" : ""}`));
  return (
    <>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
      {catches.map((line) => (
        <li key={line} className="event-tradeoff">
          {line}
        </li>
      ))}
    </>
  );
}

export function Effect({ effect, star = {} }: { effect: EventEffect; star?: StarValues }) {
  const { t } = useTranslation();
  const { snapshot, names } = useGameStore();
  const termVars = useTermVars(snapshot?.identity.terms ?? PLAIN_TERMS);
  const traditionWords = useTraditionWords(snapshot);
  const storyWords = useStoryWords(snapshot);
  if (effect.type === "traditionStory") return <li>{star.answer}</li>;
  if (effect.type === "starStory") return <li>{star.answer}</li>;
  if (effect.type === "starHonors" || effect.type === "starMentor") {
    const stars = snapshot?.flagship.starRules;
    return (
      <li>
        {t(`events.effects.${effect.type}`, {
          ...termVars({ seasons: stars?.afterglowSeasons ?? 0 }),
          seasons: stars?.afterglowSeasons ?? 0,
          share: stars?.mentorShare ?? 0,
          candidate: star.candidate ?? "",
        })}
      </li>
    );
  }
  if (effect.type === "conversion" || effect.type === "spread")
    return (
      <li className={effect.factor < 1 ? "event-tradeoff" : undefined}>
        {t(`events.effects.${effect.type}`, {
          target: t(`events.targets.${effect.target}`),
          value: effect.factor - 1,
          quarters: effect.quarters,
        })}
      </li>
    );
  if (effect.type === "pp") return <li>{t("events.effects.pp", { amount: effect.amount })}</li>;
  // Late rewards by kind (GDD v1.39): what the card pays in place of PP.
  if (effect.type === "leagueCash")
    return (
      <li data-effect="leagueCash">
        {effect.countryId === snapshot?.flagship.countryId
          ? t("events.effects.leagueCash", { cash: effect.amount })
          : t("events.effects.leagueCashAt", {
              cash: effect.amount,
              country: names?.countries[effect.countryId] ?? effect.countryId,
            })}
      </li>
    );
  if (effect.type === "traditionWeight") {
    const tradition = snapshot?.culture.traditions.find((entry) => entry.id === effect.traditionId);
    return (
      <li data-effect="traditionWeight">
        {t("events.effects.traditionWeight", {
          tradition: tradition ? traditionWords.name(tradition) : "",
          value: effect.strength,
        })}
      </li>
    );
  }
  if (effect.type === "leagueHealth")
    return <li>{t(effect.steps > 0 ? "events.effects.healthUp" : "events.effects.healthDown")}</li>;
  // A bet on the chase (GDD v1.54): what the final table will bring.
  if (effect.type === "chaseBet")
    return (
      <li>
        {t("events.effects.chaseBet", {
          win: effect.win - 1,
          lose: effect.lose - 1,
          quarters: effect.quarters,
        })}
      </li>
    );
  if (effect.type === "clubRating" && star.club)
    return <li>{t("events.effects.clubRatingOf", { count: effect.steps, club: star.club })}</li>;
  if (effect.type === "clubRating")
    return <li>{t(`events.effects.clubRating_${effect.target}`, { count: effect.steps })}</li>;
  if (effect.type === "derbyStoke") return <li>{t("events.effects.derbyStoke")}</li>;
  // A backing bought at a spend level (GDD v1.44) says what its influence does against standard.
  if (effect.type === "starBack")
    return (
      <li>
        {effect.weight === undefined || effect.weight === 1
          ? t("events.effects.starBack")
          : t("events.effects.starBackWeighted", { weight: effect.weight })}
      </li>
    );
  if (effect.type === "starSign") return <li>{t("events.effects.starSign")}</li>;
  if (effect.type === "directorAsk") return <li>{t("events.effects.directorAsk")}</li>;
  if (effect.type === "ruleProposal") return <li>{t("events.effects.ruleProposal")}</li>;
  if (effect.type === "clubMove") return <li>{t("events.effects.clubMove")}</li>;
  if (effect.type === "reversalAnswer")
    return star.reversal?.terms ? (
      <AnswerLines
        kind={effect.answer}
        countryId={star.reversal.countryId}
        terms={star.reversal.terms}
      />
    ) : (
      <li>{t("events.effects.reversalAnswer")}</li>
    );
  // Someone kept close (GDD v1.49).
  if (effect.type === "keepClose") {
    const story = snapshot?.lifeStories.find((s) => s.id === star.storyId);
    return <li>{story ? storyWords.keep(story) : t("events.effects.keepClose")}</li>;
  }
  // The answer given, once more (GDD v1.49).
  if (effect.type === "reversalRenew")
    return star.reversal?.terms && star.reversal.answer ? (
      <AnswerLines
        kind={star.reversal.answer}
        countryId={star.reversal.countryId}
        terms={star.reversal.terms}
      />
    ) : (
      <li>{t("events.effects.reversalRenew")}</li>
    );
  // A fork side (GDD v1.44): the level it opens for good, and what that level does.
  if (effect.type === "growthSide") {
    const side = snapshot?.growthNodes.filter((node) => node.forkId === star.fork)[effect.side];
    return (
      <li data-effect="growthSide">
        {t("events.effects.growthSide", { node: side ? t(`growth.nodes.${side.nodeId}`) : "" })}
        {side && <Effects effects={side.effects} />}
      </li>
    );
  }
  return (
    <li className={effect.type === "hardcoreDemotion" ? "event-tradeoff" : undefined}>
      {t(`events.effects.${effect.type === "fanShift" ? effect.target : effect.type}`, {
        share: effect.share,
      })}
    </li>
  );
}

/** A table won by this many points or fewer is told by its margin. */
const CLOSE_TITLE = 3;

/** Titles, bodies and named facts for event cards, read from the current snapshot. */
export function useEventText() {
  const { t, i18n } = useTranslation();
  const { snapshot, names } = useGameStore();
  const termVars = useTermVars(snapshot?.identity.terms ?? PLAIN_TERMS);
  const words = useTraditionWords(snapshot);
  const storyWords = useStoryWords(snapshot);
  const starWords = useRivalStarWords();
  const rivalTraditionWords = useRivalTraditionWords();
  const awards = useAwardWords(snapshot);
  const ordinal = useOrdinal();
  const dealPartnerName = useDealPartnerName(names, snapshot?.identity.sportName ?? "");
  if (!snapshot) return null;
  const country = (id: string) => names?.countries[id] ?? id;
  const club = (id: number | undefined) => {
    const found = snapshot.flagship.clubs.find((c) => c.id === id);
    return found ? t("flagship.club", { place: found.place, nickname: found.nickname }) : "";
  };
  // A flagship player, or a standout still in their home league (GDD v1.37).
  const player = (id: number | null | undefined) =>
    snapshot.flagship.players.find((p) => p.id === id)?.name ??
    snapshot.countries.flatMap((c) => c.standouts).find((p) => p.playerId === id)?.name ??
    "";
  // The Hall of Fame's class card (GDD v1.31) names the class's year and size, builders
  // included (GDD v1.40).
  const classBuilders = (season: number) =>
    snapshot.hallOfFame.builders.filter((builder) => builder.season === season);
  const hallText = (event: EventRecord) => {
    const hall = event.facts.hall;
    if (!hall) return {};
    const first = snapshot.hallOfFame.inductees.find((i) => hall.inducteeIds.includes(i.id));
    const builders = classBuilders(hall.season);
    return {
      year: first?.year ?? builders[0]?.year ?? 0,
      count: hall.inducteeIds.length + builders.length,
    };
  };
  // A season lost to a stoppage (GDD v1.39) names the season and the union's term.
  const stoppageText = (event: EventRecord) => {
    const stoppage = event.facts.stoppage;
    if (!stoppage) return hallText(event);
    return {
      season: stoppage.season,
      seasons: stoppage.term,
      country: country(event.countryId),
    };
  };
  // A rival's countermove at the seat (GDD v1.34) names the move, its end and the TV cut.
  // A legacy goal met (GDD v1.38): the card's words are the goal's own.
  const legacyText = (event: EventRecord) => {
    const told = event.facts.legacy;
    if (!told) return stoppageText(event);
    const goal = snapshot.legacy.goals.find((entry) => entry.goalId === told.goalId);
    return {
      sport: snapshot.identity.sportName,
      rival: names?.sports[snapshot.legacy.heartlandSportId] ?? "",
      count: goal?.need ?? 0,
      context: told.goalId,
    };
  };
  // A World Championship story (GDD v1.37) names the tournament, its host and the opponent.
  const championshipText = (event: EventRecord) => {
    const cup = event.facts.championship;
    if (event.templateId === "championship-called-off")
      return { name: snapshot.worldChampionship.founded?.name ?? "" };
    if (!cup) return legacyText(event);
    const lostFinal = !cup.champion && cup.roundsWon === cup.rounds - 1;
    const hero = snapshot.flagship.players.find((p) => p.id === cup.starId);
    return {
      player: hero?.name ?? "",
      club: club(hero?.clubId),
      name: snapshot.worldChampionship.founded?.name ?? "",
      host: country(cup.hostId),
      opponent: country(cup.opponentId ?? ""),
      round: cup.roundsWon + 1,
      rounds: cup.rounds,
      year: cup.year,
      context: cup.champion
        ? cup.hostId === event.countryId
          ? "host"
          : undefined
        : lostFinal
          ? "final"
          : cup.inGroups
            ? "groups"
            : undefined,
    };
  };
  const countermoveText = (event: EventRecord) => {
    const move = event.facts.countermove;
    if (!move) return championshipText(event);
    return {
      year: move.endYear,
      cut: snapshot.flagship.deals.tvLockout?.cut ?? 0.5,
      context: move.move,
    };
  };
  // Venue cards (GDD v1.30) name the level, and for a record crowd its size and ground.
  const venueText = (event: EventRecord) => {
    const venue = event.facts.venue;
    if (!venue) return countermoveText(event);
    const ground = snapshot.flagship.clubs.find((c) => c.id === venue.clubId)?.ground ?? "";
    return {
      level: venue.level,
      crowd: venue.matchCrowd ?? venue.crowd ?? 0,
      ground,
      club: club(venue.clubId ?? undefined),
      // A youth level closed (GDD v1.52): `level` is what is left.
      ...(venue.youthLost && { lost: venue.level + 1, context: venue.youthLost }),
    };
  };
  // A relocation ask (GDD v1.41) names the club, both towns and the bad seasons.
  // The founding family's torch (GDD v1.40): the head stepping down and the heir.
  // A growth fork (GDD v1.44) names its track and its two sides.
  const forkSides = (event: EventRecord) =>
    snapshot.growthNodes.filter(
      (node) => node.forkId !== null && node.forkId === event.facts.growth?.forkId,
    );
  const growthText = (event: EventRecord) => {
    const sides = forkSides(event);
    const track = sides[0]?.category;
    return {
      track: track ? t(`growth.categories.${track}`) : "",
      first: sides[0] ? t(`growth.nodes.${sides[0].nodeId}`) : "",
      second: sides[1] ? t(`growth.nodes.${sides[1].nodeId}`) : "",
    };
  };
  const familyText = (event: EventRecord) => {
    const level = event.facts.growth?.nodeId;
    if (level) return { node: t(`growth.nodes.${level}`) };
    if (event.facts.growth) return growthText(event);
    const left = event.facts.farewell;
    if (left)
      return {
        ...left,
        job: t(`stands.jobs.${left.job}`),
        tie: t(`events.farewellTies.${left.tie}`, { name: left.name, next: left.next }),
      };
    if (event.templateId !== "family-handoff") return venueText(event);
    const at = snapshot.family.findIndex((head) => head.tookOver === event.quarter);
    return { from: snapshot.family[at - 1]?.name ?? "", to: snapshot.family[at]?.name ?? "" };
  };
  const relocationText = (event: EventRecord) => {
    const told = event.facts.relocation;
    if (!told) return familyText(event);
    const found = snapshot.flagship.clubs.find((c) => c.id === told.clubId);
    return {
      club: found ? t("flagship.club", { place: told.from, nickname: found.nickname }) : "",
      from: told.from,
      to: told.to,
      seasons: told.seasons,
    };
  };
  // The orphaned seat (GDD v1.40) names the league it goes to if left alone.
  const seatText = (event: EventRecord) => {
    const seat = event.facts.seat;
    if (!seat) return relocationText(event);
    return { first: country(seat.candidates[0] ?? "") };
  };
  // A deal partner's rule proposal (GDD v1.41) names the partner, the change and its backlash.
  const proposalText = (event: EventRecord) => {
    const told = event.facts.proposal;
    if (!told) return seatText(event);
    return {
      partner: dealPartnerName(told.partnerId),
      slot: t(`deals.slots.${told.slot}`),
      rule: t(`genome.axes.${told.axis}`),
      from: t(`genome.options.${told.axis}.${told.from}`),
      to: t(`genome.options.${told.axis}.${told.to}`),
      demoted: told.demoted,
    };
  };
  // Deal cards (GDD v1.28) name the partner, the slot and what a breach cost.
  const dealText = (event: EventRecord) => {
    const deal = event.facts.deal;
    if (!deal) return proposalText(event);
    return {
      partner: dealPartnerName(deal.partnerId),
      slot: t(`deals.slots.${deal.slot}`),
      penalty: deal.penalty,
      seasons: snapshot.flagship.deals.breach.shunSeasons,
      // A walk is told by its clause; a breach by its demand and whether a penalty was paid.
      context:
        event.templateId === "deal-walked"
          ? (deal.demand ?? undefined)
          : deal.demand
            ? `${deal.demand}${deal.penalty > 0 ? "" : "Free"}`
            : undefined,
    };
  };
  // Tradition cards (GDD v1.22) name the tradition and the facts that made it.
  const traditionText = (event: EventRecord) => {
    const told = event.facts.tradition;
    if (!told) return dealText(event);
    const tradition = snapshot.culture.traditions.find((item) => item.id === told?.traditionId);
    if (!told || !tradition) return {};
    // Every birth card, including the minor national name and the curse (GDD v1.35).
    const born = event.templateId.endsWith("-born");
    // The first chant is the anthem (GDD v1.31).
    const anthem =
      tradition.type === "chant" &&
      snapshot.culture.traditions.find((t) => t.type === "chant")?.id === tradition.id;
    return {
      ...termVars({
        seasons: born
          ? snapshot.culture.derby.seasons
          : tradition.type === "redemption"
            ? cursedSeasons(tradition)
            : tradition.seasons.length,
      }),
      name: words.name(tradition),
      // Where it starts a sentence: many names begin with "the".
      Name: words.name(tradition).replace(/^./u, (first) => first.toLocaleUpperCase(i18n.language)),
      club: club(tradition.clubIds[0]),
      clubA: club(tradition.clubIds[0]),
      clubB: club(tradition.clubIds[1]),
      ground: snapshot.flagship.clubs.find((c) => c.id === tradition.clubIds[0])?.ground ?? "",
      player: player(tradition.playerId),
      country: country(tradition.countryId),
      count: tradition.seasons.length,
      cursed: cursedSeasons(tradition),
      span: snapshot.culture.derby.seasons,
      ...storyOf(tradition, told),
      // A chant's first follower abroad is the card's own country.
      abroad: country(event.countryId),
      context: born
        ? anthem
          ? "anthem"
          : tradition.type
        : event.templateId === "tradition-returned"
          ? tradition.type
          : event.templateId === "tradition-lost"
            ? `${tradition.type}_${tradition.lost?.reason ?? "faded"}`
            : told.story
              ? (told.story.outcome ?? askedOf(tradition, told.story.ask))
              : undefined,
    };
  };
  const titlesOf = (clubIds: readonly number[]) =>
    snapshot.flagship.titleHistory.filter((s) => clubIds.includes(s.championId)).length;
  /** Which words open a question: a derby of one town, a champion's long wait (GDD v1.60). */
  const askedOf = (tradition: TraditionSnapshot, ask: TraditionAsk) => {
    const [a, b] = tradition.clubIds.map(
      (id) => snapshot.flagship.clubs.find((c) => c.id === id)?.place,
    );
    if (ask === "derby" && a === b && titlesOf(tradition.clubIds) > 1) return "town";
    return ask === "curse" && tradition.seasons.length === 1 ? "drought" : undefined;
  };
  /** A tradition's story (GDD v1.60): its clubs' titles, and what was asked, paid and won. */
  const storyOf = (tradition: TraditionSnapshot, told: TraditionFacts) => {
    const { storyRules } = snapshot.culture;
    const story = told.story;
    const [a, b] = tradition.clubIds;
    return {
      town: snapshot.flagship.clubs.find((c) => c.id === a)?.place ?? "",
      titles: titlesOf(tradition.clubIds),
      titlesA: t("traditionStories.titles", { count: titlesOf([a ?? 0]) }),
      titlesB: t("traditionStories.titles", { count: titlesOf([b ?? 0]) }),
      meetings: tradition.seasons.length,
      waited: snapshot.flagship.season - 1 - (tradition.seasons[0] ?? 0),
      singers: tradition.followers.length - 1,
      about: club(story?.clubId || a),
      place: story && story.place > 0 ? ordinal(story.place) : "",
      amount: story?.cash ?? 0,
      extra: storyRules.ground.around * (story?.cash ?? 0),
      moved: Math.round(story?.moved ?? 0),
      weekend: storyRules.derby.weekend,
      lift: storyRules.derby.lift,
      apart: 1 - storyRules.derby.apart,
      watched: storyRules.curse.watched - 1,
      stayAway: storyRules.curse.stayAway,
      sold: storyRules.curse.sold - 1,
      soldCost: storyRules.curse.soldCost,
      soldReward: storyRules.curse.soldReward,
      invitedReward: storyRules.curse.invitedReward,
      heard: storyRules.chant.heard - 1,
      adSeasons: storyRules.chant.seasons,
      adSeasonsNoun: String(termVars({ seasons: storyRules.chant.seasons }).seasonsNoun ?? ""),
      songCountries: storyRules.chant.countries,
      songSeasons: storyRules.chant.songSeasons,
      louder: storyRules.chant.song - 1,
    };
  };
  /** A running story about a star (GDD v1.59): its numbers, and which words tell this chapter. */
  const starStoryText = (event: EventRecord) => {
    const story = event.facts.star?.story;
    if (!story) return {};
    const rules = snapshot.flagship.starRules;
    const gap = Math.max(0, story.to - story.from);
    const suitor = event.facts.star?.toId
      ? "abroad"
      : event.facts.star?.otherClubId
        ? "club"
        : undefined;
    return {
      ...termVars({ score: story.kind === "record" ? gap : story.to }),
      other: player(event.facts.star?.candidateId ?? undefined),
      from: story.from,
      to: story.to,
      count: gap,
      wage: story.wage,
      ask: story.ask,
      half: story.half,
      moved: story.moved,
      terms: rules.contractSeasons,
      leaves: rules.leaveShare,
      lift: rules.stories.rivalry.sold - 1,
      shared: rules.stories.rivalry.poster - 1,
      boiling: rules.stories.rivalry.boiling - 1,
      ugly: rules.stories.rivalry.ugly,
      loss: rules.stories.decline.loss,
      pull: rules.mentorShare,
      later: rules.stories.rivalry.later,
      context:
        story.outcome ??
        (story.kind === "contract"
          ? suitor
          : story.kind === "record" && gap === 0
            ? "level"
            : undefined),
    };
  };
  // Star cards (GDD v1.16) name the player and clubs from the record.
  const starText = (event: EventRecord) => {
    const star = event.facts.star;
    if (!star) return traditionText(event);
    return {
      player: player(star.playerId),
      // The card's country: a player from abroad's home (GDD v1.37).
      country: country(event.countryId),
      club: club(star.clubId),
      otherClub: club(star.otherClubId ?? undefined),
      candidate: player(star.candidateId),
      season: star.season,
      count: star.scores,
      matches: star.matches,
      seasons: star.seasons,
      share: star.clubScores > 0 ? star.scores / star.clubScores : 0,
      // The backable breakout names the open backing slots (GDD v1.35).
      free: Math.max(0, snapshot.flagship.backing.slots - snapshot.flagship.backing.used),
      slots: snapshot.flagship.backing.slots,
      place: country(star.toId ?? ""),
      context: star.candidateId === null ? undefined : "mentor",
      ...starStoryText(event),
    };
  };
  // Season cards (GDD v1.15) name the real clubs from the record; their text varies by format.
  const seasonText = (event: EventRecord) => {
    const season = event.facts.season;
    if (!season) return starText(event);
    const winner = snapshot.flagship.players.find((p) => p.id === season.playerOfSeasonId);
    return {
      champion: club(season.championId),
      runnerUp: club(season.runnerUpId),
      // The season's Player of the Season (GDD v1.33).
      player: winner?.name ?? "",
      club: club(winner?.clubId),
      season: season.season,
      streak: season.streak,
      count: season.pointsGap,
      context:
        season.finalMargin === null
          ? "european"
          : season.finalMargin === 0
            ? "deciders"
            : "american",
    };
  };
  // The sport's own nouns (GDD v1.18), in the number the card's counts call for.
  const textVars = (event: EventRecord) => {
    const values: Record<string, unknown> = seasonText(event);
    const number = (key: string) =>
      typeof values[key] === "number" ? (values[key] as number) : undefined;
    return {
      ...termVars({ score: number("count"), match: number("matches"), seasons: number("seasons") }),
      ...awards,
      ...values,
    };
  };
  // A rival acts in its own voice (GDD v1.45 topic 5): "the soccer establishment", "the fight
  // promoters" (names.yaml voices). `Voice` opens a sentence.
  const voiceVars = (event: EventRecord) => {
    const voice = names?.voices[event.facts.rivalId ?? ""] ?? "";
    return { voice, Voice: voice.charAt(0).toLocaleUpperCase() + voice.slice(1) };
  };
  // Rival news (GDD v1.47 topic 5) names the sport it is about and the other it names; either
  // may be the player's. The context picks the wording: the player passing (player), the player
  // passed or losing first place (you), or no old leader (none).
  const newsVars = (event: EventRecord) => {
    const news = event.facts.rivalNews;
    if (!news) return {};
    const name = (id: string | null) =>
      id === null ? "" : id === "player" ? snapshot.identity.sportName : (names?.sports[id] ?? id);
    const context =
      news.sportId === "player"
        ? "player"
        : news.otherId === "player"
          ? "you"
          : news.otherId === null
            ? "none"
            : undefined;
    // A league's news (GDD v1.50) names its tier, and the one it fell to.
    const tiers = news.league && {
      tier: t(`league.tiers.${news.league.tier}`),
      toTier: t(`league.tiers.${news.league.to}`),
    };
    // A legend's retirement (GDD v1.50 topic 3) tells the career.
    const legend = news.legend && {
      star: news.legend.name,
      honors: starWords.career(news.legend.mvps, news.legend.awards),
    };
    // A tradition lost on its own (GDD v1.50 topic 4), and why.
    const lost = news.lostTo && {
      tradition: news.lost?.map(rivalTraditionWords.name)[0] ?? "",
      context: news.lostTo,
    };
    return {
      subject: name(news.sportId),
      other: name(news.otherId),
      context,
      ...tiers,
      ...legend,
      ...lost,
    };
  };
  // A rival's world championship has a winner and an MVP (GDD v1.50 topic 3), and a final (v1.52).
  const championVars = (event: EventRecord) => {
    const won = event.facts.rivalChampion;
    if (!won) return {};
    const sportId = event.facts.rivalId ?? "";
    return {
      champion: country(won.countryId),
      star: won.mvp,
      tournament: names?.tournaments[sportId] ?? "",
      context: "champion",
      ...(won.final && {
        runnerUp: country(won.final.runnerUpId),
        score: finalScore(t, sportId, won.final),
        sportName: t(`stories.sports.${sportId}`),
        context: won.final.home ? "home" : "final",
      }),
    };
  };
  // A reversal's cards (GDD v1.49) recall the story that began it, the answer given and the
  // countries it reached.
  const storyVars = (event: EventRecord) => ({
    sport: snapshot.identity.sportName,
    country: country(event.countryId),
    rival: names?.sports[event.facts.rivalId ?? ""] ?? "",
    rivalIn: event.facts.rivalId ? t(`stories.sports.${event.facts.rivalId}`) : "",
    tournament: names?.tournaments[event.facts.rivalId ?? ""] ?? "",
  });
  const reversalVars = (event: EventRecord) => {
    const told = event.facts.reversal;
    if (!told) return {};
    const cause = `events.cards.reversal-${told.causeId}`;
    const alone = told.chapter === "holding" && told.reached.length === 0;
    const star = told.star ? { star: told.star, context: "star" } : {};
    return {
      ...storyVars(event),
      story: t(`${cause}.title`, { ...storyVars(event), ...star }),
      answer: told.answer ? t(`${cause}.choices.${told.answer}`, storyVars(event)) : "",
      places: new Intl.ListFormat(i18n.language).format(told.reached.map(country)),
      ...star,
      ...(told.chapter !== "start" && {
        context: alone ? "alone" : (told.outcome ?? undefined),
      }),
    };
  };
  // The season's table on a race card (GDD v1.54): the leader, the second, the founding club.
  const raceVars = (event: EventRecord) => {
    const race = event.facts.race;
    if (!race) return {};
    const [first, second] = race.rows;
    const founding = race.rows.find((row) => row.clubId === race.foundingId);
    const opening = !founding
      ? "away"
      : founding.place === 1
        ? "own"
        : founding.won === 0
          ? "winless"
          : undefined;
    return {
      ...termVars({ match: race.rounds - race.round }),
      club: club(race.clubId),
      leader: club(first?.clubId),
      second: club(second?.clubId),
      top: club(race.bet?.topId),
      founding: club(race.foundingId ?? undefined),
      points: first?.points ?? 0,
      foundingPoints: founding?.points ?? 0,
      place: founding?.place ?? 0,
      count: race.gap,
      round: race.round,
      left: race.rounds - race.round,
      season: race.season,
      context: race.bet
        ? race.bet.won
          ? "won"
          : "lost"
        : race.kind === "opening"
          ? opening
          : race.kind === "close" && race.gap === 0
            ? "level"
            : undefined,
    };
  };
  // The founder's own card (GDD v1.54), or one of their moves coming back years later.
  const offerVars = (offer: NonNullable<EventRecord["facts"]["founder"]>["offers"][number]) => ({
    ...termVars({}),
    sport: snapshot.identity.sportName,
    club: club(offer.clubId ?? undefined),
    place: offer.place ?? "",
    country: country(offer.countryId),
    rival: names?.sports[offer.sportId ?? ""] ?? "",
  });
  /** An Elite place won, warned of or lost (GDD v1.56). */
  const eliteVars = (event: EventRecord) => {
    const told = event.facts.elite;
    if (!told) return {};
    const { places } = snapshot.elite;
    const gone = told.player;
    // Noticed while still high up: too far behind the strongest league, not pushed out by others.
    const weak = event.templateId.startsWith("elite-notice") && (told.rank ?? places + 1) <= places;
    const context = weak
      ? "weak"
      : event.templateId.startsWith("elite-notice")
        ? undefined
        : told.seat
          ? gone
            ? "seatLeft"
            : "seat"
          : gone
            ? "left"
            : undefined;
    return {
      places,
      rank: told.rank === null ? "" : ordinal(told.rank),
      player: gone?.name ?? "",
      to: gone ? country(gone.toId) : "",
      context,
    };
  };
  /** A rival sport's boom or slump (GDD v1.57): its cause, and how far it has moved since. */
  const swingVars = (event: EventRecord) => {
    const told = event.facts.swing;
    if (!told) return {};
    // Under 1% either way, or the wrong way, is not worth a number.
    const moved = told.boom ? told.change >= 0.01 : told.change <= -0.01;
    return {
      rivalIn: t(`stories.sports.${told.sportId}`),
      star: told.star ?? "",
      since: told.since,
      change: Math.abs(told.change),
      count: told.markets,
      places: new Intl.ListFormat(i18n.language).format(told.strongest.map(country)),
      context:
        told.chapter === "start"
          ? told.causeId
          : moved
            ? told.boom
              ? "boom"
              : "slump"
            : undefined,
    };
  };
  /** What came of it, once it is over, and what going after a slump means. */
  const swingLines = (event: EventRecord): string[] => {
    const told = event.facts.swing;
    if (!told) return [];
    const list = (ids: readonly string[]) =>
      new Intl.ListFormat(i18n.language).format(ids.map(country));
    const vars = { ...voiceVars(event), ...swingVars(event), rival: names?.sports[told.sportId] };
    const years = snapshot.swingGrudgeYears;
    if (event.templateId === "swing-chance")
      return [t("swings.grudge", { ...vars, country: country(event.countryId), count: years })];
    if (told.chapter !== "over") return [];
    return [
      ...(told.collapses > 0
        ? [t("swings.collapsed", { ...vars, count: told.collapses, places: list(told.collapsed) })]
        : []),
      ...(told.eliteLost.length > 0
        ? [t("swings.eliteLost", { places: list(told.eliteLost) })]
        : []),
      ...(told.eliteWon.length > 0 ? [t("swings.eliteWon", { places: list(told.eliteWon) })] : []),
      ...(told.chasedIn
        ? [
            t("swings.chased", {
              ...vars,
              country: country(told.chasedIn),
              until: told.since + snapshot.swingYears + years,
            }),
          ]
        : []),
    ];
  };
  const founderVars = (event: EventRecord) => {
    const told = event.facts.founder;
    if (!told) return {};
    const [first] = told.offers;
    return {
      founder: snapshot.family[0]?.name ?? "",
      ...(first && told.years > 0
        ? { ...offerVars(first), years: told.years, context: first.id }
        : {}),
    };
  };
  const founderOffer = (event: EventRecord, choiceId: string) =>
    event.facts.founder?.offers.find((offer) => offer.id === choiceId);
  /** Why the founder could spend the time this way (GDD v1.54); null for every other choice. */
  const choiceWhy = (event: EventRecord, choiceId: string): string | null => {
    const offer = founderOffer(event, choiceId);
    return offer ? t(`founder.why.${offer.id}`, offerVars(offer)) : null;
  };
  /** The club a race or founder choice's rating effect is about (GDD v1.54). */
  const ratedClub = (event: EventRecord, choiceId: string): string =>
    club(event.facts.race?.clubId ?? founderOffer(event, choiceId)?.clubId ?? undefined);
  /** The personal story a card tells (GDD v1.49), with its words. */
  const lifeStory = (event: EventRecord) =>
    snapshot.lifeStories.find((story) => story.id === event.facts.story?.storyId);
  // Headline variety (GDD v1.33): a card may carry title_v1, title_v2…; a stable hash of the event
  // picks one, so a card never changes on reload. A title for the card's context wins.
  const title = (event: EventRecord) => {
    const told = lifeStory(event);
    if (told && event.facts.story) return storyWords.title(told, event.facts.story.chapter);
    const vars = {
      country: country(event.countryId),
      sport: snapshot.identity.sportName,
      rival: names?.sports[event.facts.rivalId ?? ""] ?? "",
      ...voiceVars(event),
      ...textVars(event),
      ...newsVars(event),
      ...championVars(event),
      ...reversalVars(event),
      ...raceVars(event),
      ...founderVars(event),
      ...eliteVars(event),
      ...swingVars(event),
      // A title only says whether it is the flagship's.
      ...(event.facts.elite?.seat && { context: "seat" }),
    };
    if (event.facts.reversal?.chapter === "late") return t("events.reversal.lateTitle", vars);
    // A championship's headline tells its final, in the words for that kind of final.
    const final = event.facts.rivalChampion?.final;
    if (final) {
      const words = t(`finals.headlines.${final.kind}`, { ...vars, returnObjects: true });
      const list = Array.isArray(words) ? words : [];
      return list[variantOf(event.id, list.length)] ?? "";
    }
    const base = `events.cards.${event.templateId}`;
    // A champion's headline says what was special about the title (GDD v1.55).
    const season = event.facts.season;
    if (event.templateId === "season-champion" && season) {
      if (season.streak > 2) return t(`${base}.title`, { ...vars, context: "again" });
      const close = season.format === "european" && season.pointsGap <= CLOSE_TITLE;
      if (close && season.pointsGap === 0) return t(`${base}.title`, { ...vars, context: "level" });
      if (close) return t(`${base}.title`, { ...vars, context: "close", count: season.pointsGap });
    }
    const context = (vars as { context?: string }).context;
    if (context && i18n.exists(`${base}.title_${context}`)) return t(`${base}.title`, vars);
    let variants = 1;
    while (i18n.exists(`${base}.title_v${variants}`)) variants += 1;
    const pick = variantOf(event.id, variants);
    return t(pick === 0 ? `${base}.title` : `${base}.title_v${pick}`, vars);
  };
  const bodyKey = (event: EventRecord) => {
    const told = event.facts.reversal;
    if (told?.chapter !== "late") return `events.cards.${event.templateId}.body`;
    return told.reached.length > 0 ? "events.reversal.lateBody" : "events.reversal.lateBodyAlone";
  };
  const bodyVars = (event: EventRecord) => ({
    country: country(event.countryId),
    sport: snapshot.identity.sportName,
    fans: event.facts.casual + event.facts.hardcore,
    hardcore: event.facts.hardcore,
    rival: names?.sports[event.facts.rivalId ?? ""] ?? "",
    tournament: names?.tournaments[event.facts.rivalId ?? ""] ?? "",
    ...voiceVars(event),
    health: event.facts.health ? t(`league.healthLevels.${event.facts.health}`) : "",
    tier: event.facts.leagueTier ? t(`league.tiers.${event.facts.leagueTier}`) : "",
    // A league director's scandal (GDD v1.40).
    director: event.facts.director?.name ?? "",
    demoted: event.facts.director?.demoted ?? 0,
    player: player(event.facts.director?.standoutId),
    ...textVars(event),
    ...newsVars(event),
    ...championVars(event),
    ...reversalVars(event),
    ...raceVars(event),
    ...founderVars(event),
    ...eliteVars(event),
    ...swingVars(event),
  });
  const body = (event: EventRecord) => {
    const told = lifeStory(event);
    if (told && event.facts.story) return storyWords.body(told, event.facts.story.chapter);
    return t(bodyKey(event), bodyVars(event));
  };
  /** One line for the news page's "In brief" (GDD v1.51): the card's own, or a title that says it. */
  const brief = (event: EventRecord) => {
    const key = `events.cards.${event.templateId}.brief`;
    return i18n.exists(key) ? t(key, bodyVars(event)) : title(event);
  };
  /**
   * Cards of one kind as one story (GDD v1.52): how many, and who or where, the biggest countries
   * first. One card alone keeps its own words.
   */
  const together = (events: readonly [EventRecord, ...EventRecord[]]) => {
    const [first] = events;
    const kind = TOGETHER[first.templateId];
    if (!kind || events.length === 1) return null;
    const people = (event: EventRecord) =>
      snapshot.countries.find((c) => c.countryId === event.countryId)?.population ?? 0;
    const inOrder =
      kind.by === "country" ? [...events].sort((a, b) => people(b) - people(a)) : events;
    const all = [
      ...new Set(
        inOrder.map((event) => String((bodyVars(event) as Record<string, unknown>)[kind.by] ?? "")),
      ),
    ];
    const { names: shown } = mapSettings.news;
    // Never "and 1 more": the name takes no more room.
    const named = all.length > shown + 1 ? all.slice(0, shown) : all;
    const more =
      named.length < all.length ? [t("news.moreNames", { count: all.length - named.length })] : [];
    return t(`news.together.${kind.as}`, {
      ...termVars({}),
      count: events.length,
      sport: snapshot.identity.sportName,
      names: new Intl.ListFormat(i18n.language).format([...named, ...more]),
    });
  };
  /** A Hall of Fame class's inductees, one line each, from the facts recorded at induction. */
  const hallLines = (event: EventRecord) => {
    const hall = event.facts.hall;
    if (!hall) return [];
    return snapshot.hallOfFame.inductees
      .filter((inductee) => hall.inducteeIds.includes(inductee.id))
      .map((inductee) => {
        const facts = inductee.facts;
        // A player who was never a star got in on seasons as top scorer, or on a long career
        // alone (GDD v1.35).
        const star = facts.starSeasons > 0;
        const seasons = star ? facts.starSeasons : facts.topScorerSeasons;
        const line = star
          ? facts.record
            ? "hall.line_record"
            : "hall.line"
          : facts.topScorerSeasons > 0
            ? "hall.line_noStar"
            : "hall.line_career";
        return t(line, {
          ...termVars({ score: facts.scores, seasons }),
          player: player(inductee.playerId),
          club: club(inductee.clubId),
          count: facts.scores,
          seasons,
          titles: facts.titles,
          rank: facts.allTimeRank,
        });
      })
      .concat(builderLines(hall.season), nearMissLine(hall.nearMissId));
  };
  /** The class's builders (GDD v1.40), one line each: their league, its rise, the hardcore growth. */
  const builderLines = (season: number): string[] =>
    classBuilders(season).map((builder) => {
      const { facts } = builder;
      const rose = facts.tierOnLeaving !== facts.tierOnArrival;
      return t(rose ? "hall.line_builder" : "hall.line_builder_flat", {
        name: builder.name,
        country: country(builder.countryId),
        from: builder.fromYear,
        to: builder.toYear,
        fromTier: t(`league.tiers.${facts.tierOnArrival}`),
        toTier: t(`league.tiers.${facts.tierOnLeaving}`),
        growth: t("format.multiplier", {
          value: facts.hardcoreOnLeaving / Math.max(1, facts.hardcoreOnArrival),
        }),
      });
    });
  /** The class's near-miss (GDD v1.35): left out, passed over again, or off the ballot for good. */
  const nearMissLine = (playerId: number | null): string[] => {
    if (playerId === null) return [];
    const entry = snapshot.hallOfFame.ballot.find((b) => b.playerId === playerId);
    const vars = {
      player: player(playerId),
      points: entry?.points ?? 0,
      bar: snapshot.hallOfFame.bar,
    };
    if (!entry) return [t("hall.nearMissLast", vars)];
    return [t(entry.passedOver > 1 ? "hall.nearMissAgain" : "hall.nearMiss", vars)];
  };
  /**
   * The lines under a card's body: a season's leading player and top scorer, where the record
   * names them, or a Hall of Fame class's inductees.
   */
  /** The lines under a card's story; `advisor` false leaves out the director's word. */
  const factLines = (event: EventRecord, advisor = true) => {
    const season = event.facts.season;
    const lines: string[] = [...hallLines(event), ...swingLines(event)];
    // A contract priced by what another star earns says so (GDD v1.59).
    const offer = event.facts.star;
    if (offer?.story?.kind === "contract" && !offer.story.outcome && offer.candidateId)
      lines.push(t("starStories.paper", { other: player(offer.candidateId) }));
    // What a loss cost and a lifted curse won (GDD v1.60).
    const kept = snapshot.culture.traditions.find(
      (item) => item.id === event.facts.tradition?.traditionId,
    );
    if (kept && event.templateId === "tradition-lost" && (kept.lost?.fans ?? 0) > 0)
      lines.push(t("culture.card.lostFans", { count: Math.round(kept.lost?.fans ?? 0) }));
    if (kept?.type === "redemption" && kept.brought.fans > 0)
      lines.push(t("traditionStories.miracle", { count: Math.round(kept.brought.fans) }));
    const told = event.facts.reversal;
    if (told && told.high > 0)
      lines.push(
        t(told.chapter === "holding" ? "events.reversal.riskHolding" : "events.reversal.risk", {
          low: told.low,
          high: told.high,
        }),
      );
    // A rival tradition is told with the moment that made or ended it (GDD v1.50 topic 4).
    const born = event.facts.rivalNews?.born ?? event.facts.rivalChampion?.born;
    if (born) lines.push(t("rivalTraditions.born", { name: rivalTraditionWords.name(born) }));
    const news = event.facts.rivalNews;
    if (news?.lost && !news.lostTo)
      lines.push(
        t("rivalTraditions.goneToo", {
          names: new Intl.ListFormat(i18n.language).format(news.lost.map(rivalTraditionWords.name)),
        }),
      );
    // The advisor voice (GDD v1.40): a card in a director's country names them.
    const director = snapshot.directors.serving.find((d) => d.countryId === event.countryId);
    if (director && advisor)
      lines.push(
        t("events.advisor", {
          director: director.name,
          trait: t(`directors.traits.${director.trait}.name`),
        }),
      );
    if (season?.championPlayerId != null)
      lines.push(
        t("events.seasonLeader", {
          player: player(season.championPlayerId),
          champion: club(season.championId),
        }),
      );
    if (season?.topScorerId != null)
      lines.push(
        t("events.seasonScorer", {
          ...termVars({ score: season.topScorerScores ?? 0 }),
          crown: awards.crown,
          player: player(season.topScorerId),
          count: season.topScorerScores ?? 0,
        }),
      );
    if (season?.playerOfSeasonId != null) {
      const winner = snapshot.flagship.players.find((p) => p.id === season.playerOfSeasonId);
      lines.push(
        t("awards.winner", {
          award: awards.award,
          player: winner?.name ?? "",
          club: club(winner?.clubId),
        }),
      );
    }
    return lines;
  };
  /**
   * When a card's fact happened. Its quarter counts the quarters simulated by then, so the fact
   * fell in the quarter before (the campaign's first quarter for facts recorded at the start).
   */
  const dateOf = (event: EventRecord) => {
    // A card tells the quarter just played; a World Championship is played in the one now open (GDD v1.58).
    const index = event.facts.championship ? event.quarter : Math.max(0, event.quarter - 1);
    return t("turn.date", {
      quarter: (index % 4) + 1,
      year: snapshot.year - Math.floor(snapshot.quarter / 4) + Math.floor(index / 4),
    });
  };
  /**
   * A director's ask (GDD v1.41): turning it down is not free, it uses up their patience. Said in
   * place of "no change" on the decline, and in the note on what Next Turn picks.
   */
  const askNote = (event: EventRecord): string | null => {
    // A partner's proposal (GDD v1.41): turning it down is a missed clause.
    const proposal = event.facts.proposal;
    if (proposal)
      return t("events.proposalDecline", { partner: dealPartnerName(proposal.partnerId) });
    // Club relocation (GDD v1.41): staying costs the owners' losses.
    const relocation = event.facts.relocation;
    if (relocation) return t("events.relocationStay", { loss: relocation.loss });
    const told = event.facts.director;
    if (!told?.ask) return null;
    const director = snapshot.directors.serving.find((d) => d.id === told.directorId);
    return t("events.askDecline", { director: told.name, count: director?.patience ?? 1 });
  };
  /** What letting a reversal run, or staying with an answer, means (GDD v1.49). */
  const reversalNote = (event: EventRecord): string | null => {
    const told = event.facts.reversal;
    if (!told) return null;
    if (told.chapter === "holding")
      return t("events.reversal.letGo", { country: country(event.countryId) });
    const terms = (event as Partial<EventSnapshot>).reversalTerms;
    if (!terms) return null;
    return terms.late
      ? t("events.reversal.letRunLate", { count: Math.round(terms.yearsToEnd) })
      : t("events.reversal.letRun", {
          years: Math.round(terms.yearsToTurn),
          cost: terms.lateCost,
        });
  };
  /** What an answer to a reversal takes when it is not money (GDD v1.49); null for other choices. */
  const answerPrice = (event: EventSnapshot, choiceId: string): string | null => {
    // A late bloomer's posters have a price; the others are paid as they go (GDD v1.49).
    const told = lifeStory(event);
    if (told && choiceId === "keep" && told.kind !== "late-bloomer" && told.kind !== "fan")
      return storyWords.price(told);
    // A star's raise is paid as a wage (GDD v1.59).
    const offer = event.facts.star?.story;
    if (offer?.kind === "contract" && (choiceId === "pay" || choiceId === "half"))
      return t("starStories.perYear", { amount: choiceId === "pay" ? offer.ask : offer.half });
    // A tradition's answers may cost a little every season, or pay (GDD v1.60).
    const asked = event.facts.tradition?.story;
    if (asked && (choiceId === "weekend" || choiceId === "sell-chant" || choiceId === "wait"))
      return t(`traditionStories.prices.${choiceId}`, { ...termVars(), amount: asked.cash });
    const terms = event.reversalTerms;
    if (!terms) return null;
    const late = terms.late ? "Late" : "";
    const kind = choiceId === "keep" ? event.facts.reversal?.answer : choiceId;
    if (kind === "focus") return t("events.reversal.price.focus", { years: terms.focusYears });
    if (kind === "flagship") return t("events.reversal.price.flagship", { count: terms.openings });
    if (kind === "rule") return t(`events.reversal.price.rule${late}`);
    // A late players answer sends as many stars as a late flagship one opens seasons.
    if (kind === "players") return t("events.reversal.price.players", { count: terms.openings });
    return null;
  };
  const letGoNote = (event: EventRecord): string | null => {
    const told = lifeStory(event);
    return told ? storyWords.letGo(told) : null;
  };
  /** What an answer to a star's story does (GDD v1.59); the free default's too. */
  const starAnswer = (event: EventRecord, choiceId: string): string | null => {
    if (event.facts.tradition?.story)
      return t(`traditionStories.answers.${choiceId}`, { ...bodyVars(event), context: undefined });
    const star = event.facts.star;
    if (!star?.story) return null;
    const backing = snapshot.flagship.stars.find((s) => s.id === star.playerId)?.backing;
    const context =
      choiceId === "let-go"
        ? star.toId
          ? "abroad"
          : star.otherClubId
            ? "club"
            : undefined
        : (choiceId === "retire" || choiceId === "farewell") && backing
          ? "backed"
          : choiceId === "stop" && (backing?.influence ?? 0) >= 1
            ? "full"
            : undefined;
    return t(`starStories.answers.${choiceId}`, {
      ...bodyVars(event),
      context,
      count: star.story.kind === "contract" ? snapshot.flagship.starRules.contractSeasons : 1,
    });
  };
  const defaultOf = (event: EventRecord) => (event as Partial<EventSnapshot>).defaultChoice ?? "";
  const noChange = (event: EventRecord) =>
    starAnswer(event, defaultOf(event)) ??
    letGoNote(event) ??
    reversalNote(event) ??
    askNote(event) ??
    t(event.facts.seat ? "events.seatMove" : "events.noChange");
  /** A choice's name; an orphaned seat's choices name their league (GDD v1.40). */
  const choiceName = (event: EventRecord, choiceId: string) => {
    const rank = ["first", "second", "third"].indexOf(choiceId);
    const league = event.facts.seat?.candidates[rank];
    const side = forkSides(event)[rank];
    const offer = founderOffer(event, choiceId);
    const race = event.facts.race ? raceVars(event) : {};
    const told = lifeStory(event);
    if (event.facts.star?.story)
      return t(`events.cards.${event.templateId}.choices.${choiceId}`, {
        ...bodyVars(event),
        context: choiceId === "teach" && !event.facts.star.candidateId ? "nobody" : undefined,
      });
    if (event.facts.tradition)
      return t(`events.cards.${event.templateId}.choices.${choiceId}`, {
        ...bodyVars(event),
        context: undefined,
      });
    return t(`events.cards.${event.templateId}.choices.${choiceId}`, {
      ...storyVars(event),
      ...race,
      ...(offer && offerVars(offer)),
      ...(told && { name: told.name }),
      context: undefined,
      choice: league ? country(league) : side ? t(`growth.nodes.${side.nodeId}`) : "",
    });
  };
  /**
   * A decision's name on its tab (GDD v1.51): the card's own short one, a life story's person, or its
   * country. Several new stars share a tab.
   */
  const tabName = (event: EventRecord, count = 1) => {
    if (count > 1) return t("decisions.tabs.stars", { count });
    const told = lifeStory(event);
    if (told && event.facts.story) return told.name;
    const key = `events.cards.${event.templateId}.tab`;
    return i18n.exists(key) ? t(key, bodyVars(event)) : country(event.countryId);
  };
  /** A new star's season in one line, beside others (GDD v1.51). */
  const starLine = (event: EventRecord) => t("decisions.stars.line", bodyVars(event));
  const sport = (sportId: string) => names?.sports[sportId] ?? sportId;
  const tournament = (sportId: string) => names?.tournaments[sportId] ?? "";
  return {
    country,
    club,
    player,
    sport,
    tournament,
    title,
    tabName,
    starLine,
    body,
    brief,
    together,
    factLines,
    dateOf,
    termVars,
    noChange,
    answerPrice,
    starAnswer,
    choiceName,
    choiceWhy,
    ratedClub,
  };
}
