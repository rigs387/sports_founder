import { programTurnover, stepBudget } from "./budget";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { championshipFactors } from "./championship-play";
import { rivalConversionBoosts, runningReclaims } from "./countermoves";
import { leagueIncomePerQuarter } from "./deals";
import { directorFactors, holdingMoney } from "./directors";
import { eventFactors } from "./events";
import {
  type Correction,
  fanCorrection,
  genomesById,
  quarterlyTurnoverRate,
  rivalRates,
  type SportRates,
  sportExposure,
} from "./fan-model";
import { payFederation } from "./federation";
import {
  backingEffects,
  broadcastEffects,
  closeOffseason,
  creditStars,
  seatStars,
  stepFlagshipQuarter,
} from "./flagship";
import { leverMultipliers, similarityEffect } from "./genome";
import { type GrowthFactors, growthFactors } from "./growth";
import { lateIncomeFactor } from "./late-rewards";
import { leagueCosts, leagueReserve } from "./league-costs";
import { demoteHardcore, stepLeagueQuarter } from "./leagues";
import { rivalPush, storyCasual } from "./life-stories";
import { poachableHardcore, poachingRates } from "./poaching";
import { ppWeights, quarterPpIncome } from "./prices";
import { landmarks, yearlySnapshot } from "./records";
import { resentmentDemotionShare, stepResentment } from "./resentment";
import { startReversals } from "./reversal-starts";
import {
  advanceReversals,
  type PlayerHold,
  playerHold,
  rivalryShelter,
  rivalSurge,
} from "./reversals";
import { stepRivalLeagues } from "./rival-leagues";
import { rivalNewsLandmarks } from "./rival-news";
import { rivalTraditionShelter } from "./rival-traditions";
import { stepRivals } from "./rivals";
import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { shapeFactors } from "./shape";
import { type CountryExposure, computeExposure } from "./spread";
import { rivalryLift } from "./star-facts";
import { grudge, swingFactor } from "./swings";
import { ticketFactors } from "./tickets";
import { type FightFlows, fightFlows, recordTopFight } from "./top-fight";
import { activeTournament, type Tournament, tournamentsStarting } from "./tournaments";
import { investIncome } from "./tracks";
import {
  creditTraditions,
  type QuarterFlows,
  traditionPulls,
  traditionShelter,
} from "./tradition-effects";
import {
  type Config,
  type Country,
  type CountryState,
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type SportState,
  type World,
} from "./types";
import { venueConversion } from "./venues";
import { standing } from "./win";
import { youthConversion } from "./youth";

// Quarterly simulation (GDD Fan Model, Sport Genome, Spread Model, Rival AI, Business Layer). Every
// rate is config.
//
// Player's sport, per country, per quarter:
//   uninterested → casual   uninterested × casualConversionRate × accessibility × affinity
//                           × familiarity (rival similarity) × exposure × focus conversion bonus
//   casual → uninterested   casual × (casualChurnRate + casualDecayRate × (1 − exposure level))
//   casual → hardcore       casual × hardcoreConversionRate × depth × affinity × crowding (rival
//                           similarity) × share of people with no hardcore sport × focus bonus
// Exposure comes from src/sim/spread.ts: local word of mouth, inbound spread over the proximity,
// language and media channels (only casual exposure crosses borders), and focus outreach.
// Growth tree nodes (src/sim/growth.ts) multiply the player's casual conversion, churn and decay,
// and hardcore conversion in each country, and shrink rival countermove boosts there. Backed
// flagship stars multiply casual conversion in the flagship country (src/sim/flagship.ts).
// Rivals run the same model (GDD v1.47 topic 1, src/sim/fan-model.ts): their own genome's fit,
// similarity to the strongest other sport there, exposure from their own fans over the same
// channels, the player's base rates, and a per-country correction solved so the real 2026 world is
// a resting point:
//   uninterested → casual   uninterested × casual rate × correction × (1 + media blitz boost)
//   casual → uninterested   casual × (churn + decay × (1 − exposure level))
//   casual → hardcore       casual × hardcore rate × share of people with no hardcore sport
//                           × correction × (1 + youth programs boost)
// Left alone nothing moves; the player, countermoves, world championships (GDD v1.17,
// src/sim/tournaments.ts) and rule copying move it, and the same rules carry the change back to
// rest once the cause ends. "Other sports" never converts casual fans: it recruits hardcore fans
// straight from people with no hardcore sport at its corrected rate, and its poached fans churn
// away as casual fans.
// Reclaim (GDD v1.17; against rivals too, GDD v1.47): while a rival's reclaim runs in a country, a
// share of its target's hardcore fans there above the turnover floor become that rival's hardcore
// fans at the end of the quarter, with no random rolls. They stay casual about the sport they
// left, as poached fans do.
// Hardcore poaching (src/sim/poaching.ts): every sport's hardcore fans demote to casual about the
// same sport at a rate set by the sports pulling on them.
// Traditions (GDD v1.60, src/sim/tradition-effects.ts) each do one thing of their own: a derby wins casual
// fans, a chant hardcore ones, a curse costs them; a national name, a famous ground and the Hall of Fame
// share the cut in turnover (turnoverCut) and rival poaching and reclaim (poachCut). What each brought is
// counted at the end of the quarter (creditTraditions).
// Reversals (GDD v1.49, src/sim/reversals.ts): where one runs, its rival converts faster and the
// player's hold loosens: casual and hardcore conversion fall, casual churn and turnover rise.
// Booms and slumps (GDD v1.57, src/sim/swings.ts): a rival sport's conversion, casual and hardcore,
// multiplied everywhere while one runs, most in its home region.
// Generational turnover (GDD Late-Game Pressure): the player's and every rival's hardcore fans above
// a floor age out at a small annual rate and demote to casual about the same sport. The "other
// sports" bucket is exempt. Every sport replaces aging fans only by converting casual fans (rivals'
// corrections are solved with turnover in them). Hardcore fans never go straight to uninterested;
// the only other hardcore loss is the league causes at the end of a turn.
// Hardcore is exclusive: if the sports together would convert more people than have no hardcore
// sport, the conversions are scaled down to fit.
//
// After fans move, league business runs (src/sim/leagues.ts): leagues form at the hardcore
// threshold, and existing leagues earn revenue and pay running costs. Cash never feeds PP.
// Then the rival AI runs (src/sim/rivals.ts): budgets, escalation and countermoves.
// PP income per quarter: scale × (player Fandom Score ^ exponent) × the growth tree's PP income
// factor, averaged over countries weighted by the player's Fandom Score in each.
// At the end of each in-game year the yearly world snapshot is recorded.

/** Advances the simulation by one in-game quarter. Pure: returns a new state. */
export function stepQuarter(
  input: GameState,
  world: World,
  options: { holdOffseason?: boolean } = {},
): GameState {
  // An open offseason closes before the quarter is played, as at a quarter-length turn's start.
  // End Turn closes it itself at the turn's start and holds one that opens mid-turn until the next
  // turn, so the player always meets it (GDD v1.24).
  const state = options.holdOffseason ? input : closeOffseason(input, world);
  const { config } = world;
  const rng = restoreRng(state.rng);
  const exposure = computeExposure(state, world);
  const growth = growthFactors(world, state);
  const quarter = state.quarter + 1;
  const found: Landmark[] = [];
  const shape = shapeFactors(world, state);
  const backing = backingEffects(state.flagship, world, shape.starPull);
  const broadcast = broadcastEffects(state, world);
  // Each tradition does one thing of its own (GDD v1.60).
  const traditions = traditionPulls(state, world);
  const flows: QuarterFlows[] = [];
  // What moved first place, for the news of losing it (build plan 2.54).
  const { leadingRivalId } = standing(state, world);
  const leading = state.sports.findIndex((sport) => sport.id === leadingRivalId);
  const fights: (FightFlows | null)[] = [];
  let seatIncome = 0;
  const tournaments = new Map(
    state.sports.map((sport) => [sport.id, activeTournament(sport.id, state.quarter, config)]),
  );
  for (const tournament of tournamentsStarting(state.quarter, config)) {
    found.push(
      landmarks.rivalTournament(
        state.turn,
        quarter,
        tournament.sportId,
        yearOfQuarter(state.quarter, config),
      ),
    );
  }

  // Every rival's rates come from the same model (GDD v1.47, src/sim/fan-model.ts), corrected to
  // rest at this year's projected shares (the trends, topic 3.3).
  const correction = fanCorrection(world, Math.floor(state.quarter / QUARTERS_PER_YEAR));
  const genomes = genomesById(state.genome, state.rivals);
  const exposures = state.sports.map((sport, s) =>
    sport.kind === "rival" ? sportExposure(state.countries, world, s) : [],
  );

  // The federation fund's income this quarter (GDD v1.44): what each league pays in dues.
  const dues: number[] = [];
  // The fund's world program keeps hardcore fans, or lets them go (GDD v1.53).
  const program = programTurnover(state, world);
  // What one star's pull brings this quarter, by country, for the record (GDD v1.59).
  const credit = { fans: new Map<string, number>(), fade: new Map<string, number>(), income: 0 };
  const starHomes = new Set([
    state.flagship.countryId,
    ...seatStars(state.flagship).map((star) => star.countryId),
    ...state.flagship.players.filter((p) => p.backing).map((p) => p.countryId),
  ]);
  const afterBusiness = state.countries.map((countryState, index) => {
    const country = world.countries[index];
    const countryExposure = exposure[index];
    const factors = growth[index];
    if (!country || country.id !== countryState.countryId || !countryExposure || !factors) {
      throw new Error(
        `Game state and content disagree at country #${index} ("${countryState.countryId}")`,
      );
    }
    const levers = leverMultipliers(world, state.genome, index, shape.climateFit);
    const eventRates = eventFactors(state, world, country.id);
    // A World Championship lifts the sport where its teams came from (GDD v1.37).
    const cup = championshipFactors(state, country.id);
    // A league director's trait bends the rates where they serve (GDD v1.40).
    const director = directorFactors(state, world, country.id);
    // A reversal loosens the player's hold and lifts its rival (GDD v1.49).
    const hold = playerHold(state, world, country.id);
    const rivalry = similarityEffect(
      world,
      state.genome,
      countryState,
      state.sports,
      country.population,
      state.rivals,
    );
    // Backed stars win casual fans at the seat and where they were born (GDD v1.16, v1.59).
    const starFactor =
      country.id === backing.countryId
        ? backing.casualConversion
        : (backing.homes.get(country.id) ?? 1);
    const playerRates: PlayerRates = {
      casualConversion:
        config.dynamics.player.casualConversionRate *
        levers.accessibility *
        levers.affinity *
        rivalry.casualFactor *
        countryExposure.total *
        (countryExposure.focused ? config.focus.conversionMultiplier : 1) *
        factors.casualConversion *
        eventRates.casual *
        cup.casual *
        director.casualConversion *
        hold.casualConversion *
        // The family's next generation, grown up in the job (GDD v1.49).
        storyCasual(state, world, country.id) *
        starFactor *
        // A rivalry between two stars, sold to the public (GDD v1.59).
        (country.id === backing.countryId ? rivalryLift(state, world) : 1) *
        // A derby, and a curse or a song the player sold (GDD v1.60).
        (traditions.casual[index] ?? 1),
      casualChurn:
        (config.dynamics.player.casualChurnRate +
          config.dynamics.player.casualDecayRate *
            (1 - Math.min(1, countryExposure.total / config.exposure.retentionSaturation))) *
          factors.churn *
          hold.casualChurn +
        // A Near-Collapse flagship's troubles, heard where its media reaches (GDD v1.23).
        (broadcast.ripple.get(index) ?? 0),
      hardcoreConversion:
        config.dynamics.player.hardcoreConversionRate *
        levers.depth *
        levers.affinity *
        rivalry.hardcoreFactor *
        (countryExposure.focused ? config.focus.conversionMultiplier : 1) *
        factors.hardcoreConversion *
        eventRates.hardcore *
        cup.hardcore *
        director.hardcoreConversion *
        hold.hardcoreConversion *
        venueConversion(state, world, index) *
        // A youth program in the country (GDD v1.40).
        youthConversion(state, world, index) *
        // Ticket prices at the seat (GDD v1.40).
        ticketFactors(state, world, country.id).conversion *
        // Where a chant is sung (GDD v1.60).
        (traditions.hardcore[index] ?? 1),
    };
    const sportRates = state.sports.map((sport, s) =>
      sport.kind === "rival"
        ? rivalRates(
            world,
            s,
            index,
            countryState.fans,
            state.sports,
            genomes,
            exposures[s]?.[index] ?? 0,
          )
        : null,
    );
    const surges = state.sports.map((sport) =>
      sport.kind === "rival" ? rivalSurge(state, world, country.id, sport.id) : undefined,
    );
    const pushes = state.sports.map(
      (sport) =>
        rivalPush(state, country.id, sport.id) *
        grudge(state, world, country.id, sport.id).countermoves,
    );
    // A rival sport booms or slumps by itself (GDD v1.57).
    const swings = state.sports.map((sport) => swingFactor(state, world, country.id, sport.id));
    const shelter = traditionShelter(
      traditions.shelter[index] ?? 0,
      world,
      traditions.curse[index] ?? 0,
    );
    const stepped = stepCountryFans(
      countryState,
      country,
      state.sports,
      playerRates,
      { rates: sportRates, correction: correction.rivals[index] ?? [], surges, pushes, swings },
      correction.otherRecruit[index] ?? 0,
      factors,
      tournaments,
      {
        turnover: shelter.turnover * hold.turnover * program,
        // A rivalry an answered reversal left (GDD v1.49).
        poaching: shelter.poaching * rivalryShelter(state, world, country.id),
        rivals: rivalTraditionShelter(state, world, country.id),
      },
      config,
      rng,
      leading < 0 ? null : { rival: leading, hold },
    );
    fights[index] = stepped.fight;
    const moved = stepped.country;
    flows[index] = {
      ...stepped.flows,
      casualFade: Math.min(
        1,
        playerRates.casualChurn + playerRates.casualConversion + playerRates.hardcoreConversion,
      ),
      hardcoreFade: quarterlyTurnoverRate(config),
    };
    if (starHomes.has(country.id)) {
      const atSeat = country.id === backing.countryId;
      const { casualConversion, home } = config.flagship.backing;
      const unit = atSeat ? casualConversion * shape.starPull : home;
      credit.fans.set(country.id, (stepped.casualGain / starFactor) * unit);
      // A fan a star wins is one fewer left to win: counted so, the fans are what the star adds.
      const fade =
        playerRates.casualChurn + playerRates.casualConversion + playerRates.hardcoreConversion;
      credit.fade.set(country.id, Math.min(1, fade));
    }
    // Anchor resentment turns purists casual at home (GDD v1.40).
    const resented =
      country.id === state.anchorCountryId && state.resentment.value > 0
        ? {
            ...moved,
            fans: moved.fans.map((fans, f) =>
              f === PLAYER_INDEX
                ? demoteHardcore(fans, resentmentDemotionShare(state.resentment.value, world))
                : fans,
            ),
          }
        : moved;
    const costs = leagueCosts(state, world, index, resented);
    const income = leagueIncomePerQuarter(state, world, index, resented);
    if (country.id === backing.countryId) seatIncome = income;
    if (country.id === backing.countryId)
      credit.income = (income / backing.income) * config.flagship.backing.income;
    const business = stepLeagueQuarter(
      resented,
      index,
      world,
      state,
      quarter,
      income,
      costs.total,
      // A league holding its money (GDD v1.41) pays nothing out.
      holdingMoney(state, country.id)
        ? Number.POSITIVE_INFINITY
        : leagueReserve(state, world, index, resented),
    );
    if (business.landmark) found.push(business.landmark);
    dues.push(resented.league ? costs.dues : 0);
    return business.country;
  });

  const defended = stepRivals(state, afterBusiness, quarter, world);
  found.push(...defended.landmarks);
  // Rivals' leagues live on their fans, and their trouble costs them some (GDD v1.50).
  const rivalLeagues = stepRivalLeagues(state, defended.countries, world, quarter);
  found.push(...rivalLeagues.landmarks);
  // The flagship plays on its own random stream (src/sim/flagship.ts).
  const flagshipQuarter = stepFlagshipQuarter(
    {
      ...state,
      flagship: creditStars(state.flagship, world, credit),
    },
    rivalLeagues.countries,
    world,
    state.quarter,
  );
  found.push(...flagshipQuarter.landmarks);
  const countries = flagshipQuarter.countries;
  // From the late tiers the PP cards stopped paying is income (GDD v1.39).
  const ppIncome =
    quarterPpIncome(countries, growth, config, ppWeights(world)) * lateIncomeFactor(state, world);
  const yearEnded = quarter % QUARTERS_PER_YEAR === 0;
  // Rival news (GDD v1.47 topic 5) is read as the year's record is written.
  if (yearEnded)
    found.push(
      ...rivalNewsLandmarks(state, countries, world, quarter, yearOfQuarter(quarter - 1, config)),
    );

  // Reversals (GDD v1.49) end, spread and start on their own random stream.
  const reversalRng = restoreRng(state.reversals.rng);
  const context = { state, countries, championships: state.reversals.championships, quarter };
  const advanced = advanceReversals(context, world, state.reversals, reversalRng);
  const begun = startReversals(context, world, advanced.reversals, reversalRng, state.landmarks);
  found.push(...advanced.landmarks, ...begun.landmarks);

  // Prestige never banks (GDD v1.44): the quarter's income is invested in the tracks.
  const stepped: GameState = {
    ...state,
    rng: saveRng(rng),
    quarter,
    events: {
      ...state.events,
      modifiers: state.events.modifiers.filter((m) => m.endQuarter > quarter),
    },
    rivals: defended.rivals,
    rivalLeagues: rivalLeagues.leagues,
    countries,
    flagship: flagshipQuarter.flagship,
    topFight: recordTopFight(state, world, quarter, leadingRivalId, fights),
    culture: creditTraditions(state, world, traditions, flows, seatIncome),
    resentment: stepResentment(state, world, quarter),
    federation: payFederation(
      state.federation,
      "dues",
      dues.reduce((sum, amount) => sum + amount, 0),
    ),
    reversals: { ...begun.reversals, rng: saveRng(reversalRng) },
    landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
    yearly: yearEnded
      ? [...state.yearly, yearlySnapshot({ countries }, yearOfQuarter(quarter - 1, config))]
      : state.yearly,
  };
  return investIncome(stepBudget(stepped, world, dues), world, ppIncome);
}

export { quarterlyTurnoverRate };

/** The player's effective per-quarter rates in one country, after every multiplier. */
interface PlayerRates {
  casualConversion: number;
  casualChurn: number;
  hardcoreConversion: number;
}

interface Flows {
  casualGain: number;
  casualChurn: number;
  hardcoreGain: number;
  /** Hardcore fans poached or aged out this quarter: they demote to casual about the same sport. */
  hardcoreLoss: number;
  poached: number;
  agedOut: number;
  /** "Other sports" recruits hardcore fans straight from people with no hardcore sport. */
  fromCasual: boolean;
}

function stepCountryFans(
  countryState: CountryState,
  country: Country,
  sports: readonly SportState[],
  playerRates: PlayerRates,
  rivals: {
    rates: readonly (SportRates | null)[];
    correction: readonly (Correction | null)[];
    /** Each rival's lift from its reversals here (GDD v1.49). */
    surges: readonly ({ casual: number; hardcore: number } | undefined)[];
    /** On each rival's countermoves against the player here, from someone's story. */
    pushes: readonly number[];
    /** On each rival's conversion, from its boom or slump (GDD v1.57). */
    swings: readonly number[];
  },
  otherRecruit: number,
  factors: GrowthFactors,
  tournaments: ReadonlyMap<string, Tournament | null>,
  shelter: { turnover: number; poaching: number; rivals: readonly number[] | null },
  config: Config,
  rng: Rng,
  /** The leading rival's index and the player's hold here: what moved first place is counted. */
  top: { rival: number; hold: PlayerHold } | null,
): {
  country: CountryState;
  casualGain: number;
  fight: FightFlows | null;
  flows: Pick<QuarterFlows, "casualGain" | "hardcoreGain" | "poached" | "agedOut">;
} {
  const { noise } = config.dynamics;
  const population = country.population;
  const totalHardcore = countryState.fans.reduce((sum, fans) => sum + fans.hardcore, 0);
  const unattached = population - totalHardcore;
  const unattachedShare = unattached / population;
  const poaching = poachingRates(countryState, sports, population, config, shelter.rivals);
  const turnoverRate = quarterlyTurnoverRate(config);
  const turnoverFloor = Math.ceil(config.turnover.floorShare * population);

  // All flows are computed from the start-of-quarter snapshot, so sport order does not matter.
  // Each sport kind draws the same rolls every quarter whatever the config, so the random
  // sequence stays aligned when rates change.
  const flows: Flows[] = countryState.fans.map((fans, index) => {
    const sport = sports[index];
    if (!sport || sport.id !== fans.sportId) {
      throw new Error(`Sport order mismatch in "${countryState.countryId}" at #${index}`);
    }
    const uninterested = population - fans.casual - fans.hardcore;
    const poached = drawFlow(
      rng,
      poachableHardcore(fans.hardcore, population, config),
      (poaching[index] ?? 0) * (sport.kind === "player" ? shelter.poaching : 1),
      noise,
    );
    const agedOut = drawFlow(
      rng,
      Math.max(0, fans.hardcore - poached - turnoverFloor),
      sport.kind === "other" ? 0 : turnoverRate * (sport.kind === "player" ? shelter.turnover : 1),
      noise,
    );
    const hardcoreLoss = poached + agedOut;
    if (sport.kind === "player") {
      const casualGain = drawFlow(rng, uninterested, playerRates.casualConversion, noise);
      const casualChurn = drawFlow(rng, fans.casual, playerRates.casualChurn, noise);
      const hardcoreGain = drawFlow(
        rng,
        fans.casual - casualChurn,
        playerRates.hardcoreConversion * unattachedShare,
        noise,
      );
      return {
        casualGain,
        casualChurn,
        hardcoreGain,
        hardcoreLoss,
        poached,
        agedOut,
        fromCasual: true,
      };
    }
    if (sport.kind === "rival") {
      const rates = rivals.rates[index];
      const k = rivals.correction[index];
      if (!rates || !k) throw new Error(`No rates for rival "${sport.id}"`);
      const boosts = rivalConversionBoosts(
        countryState,
        sport.id,
        config,
        factors.countermoveEffect * (rivals.pushes[index] ?? 1),
        tournaments.get(sport.id) ?? null,
        rivals.surges[index],
      );
      const swing = rivals.swings[index] ?? 1;
      const casualGain = drawFlow(
        rng,
        uninterested,
        rates.casualConversion * k.casual * boosts.casual * swing,
        noise,
      );
      const casualChurn = drawFlow(rng, fans.casual, rates.casualChurn, noise);
      const hardcoreGain = drawFlow(
        rng,
        fans.casual - casualChurn,
        rates.hardcoreConversion * unattachedShare * k.hardcore * boosts.hardcore * swing,
        noise,
      );
      return {
        casualGain,
        casualChurn,
        hardcoreGain,
        hardcoreLoss,
        poached,
        agedOut,
        fromCasual: true,
      };
    }
    // "Other sports": its poached fans churn away; it recruits from people with no hardcore sport.
    const casualChurn = drawFlow(rng, fans.casual, config.dynamics.player.casualChurnRate, noise);
    const hardcoreGain = drawFlow(rng, unattached, otherRecruit, noise);
    return {
      casualGain: 0,
      casualChurn,
      hardcoreGain,
      hardcoreLoss,
      poached,
      agedOut,
      fromCasual: false,
    };
  });

  const requested = flows.reduce((sum, flow) => sum + flow.hardcoreGain, 0);
  const scale = requested > unattached ? unattached / requested : 1;
  let remaining = unattached;

  const moved = countryState.fans.map((fans, index) => {
    const flow = flows[index];
    if (!flow) throw new Error(`No flows for sport #${index}`);
    const hardcoreGain = Math.min(remaining, Math.floor(flow.hardcoreGain * scale));
    remaining -= hardcoreGain;
    return {
      sportId: fans.sportId,
      casual:
        fans.casual +
        flow.casualGain -
        flow.casualChurn -
        (flow.fromCasual ? hardcoreGain : 0) +
        flow.hardcoreLoss,
      hardcore: fans.hardcore + hardcoreGain - flow.hardcoreLoss,
    };
  });

  // Reclaim: each running reclaim wins its share of its target's hardcore fans above the
  // turnover floor (the player, sheltered by traditions, or a rival), in the order bought, never
  // more than are there. The fans who switch stay casual about the sport they left, as poached
  // fans do; for the winner they come from its casual fans first, then from people it had not
  // reached.
  const reclaims = runningReclaims(countryState, config, factors.countermoveEffect);
  const own = flows[PLAYER_INDEX];
  const casualGain = own?.casualGain ?? 0;
  const told = {
    casualGain,
    hardcoreGain: own?.hardcoreGain ?? 0,
    poached: own?.poached ?? 0,
    agedOut: own?.agedOut ?? 0,
  };
  const leader = top ? flows[top.rival] : undefined;
  const leaderId = top ? sports[top.rival]?.id : undefined;
  const fight =
    top && own && leader && leaderId
      ? fightFlows(
          countryState,
          leaderId,
          { config },
          { casualGain: leader.casualGain, hardcoreGain: leader.hardcoreGain * scale },
          { ...own, hardcoreGain: own.hardcoreGain * scale },
          {
            countermoves: factors.countermoveEffect * (rivals.pushes[top.rival] ?? 1),
            tournament: tournaments.get(leaderId) ?? null,
            surge: rivals.surges[top.rival] ?? { casual: 1, hardcore: 1 },
            swing: rivals.swings[top.rival] ?? 1,
            hold: top.hold,
          },
        )
      : null;
  if (reclaims.length === 0)
    return { country: { ...countryState, fans: moved }, casualGain, fight, flows: told };
  const indexOf = new Map(sports.map((sport, index) => [sport.id, index]));
  const reclaimable = moved.map((fans) => Math.max(0, fans.hardcore - turnoverFloor));
  const available = [...reclaimable];
  const change = moved.map(() => 0);
  for (const reclaim of reclaims) {
    const winner = indexOf.get(reclaim.sportId);
    const target = reclaim.targetId === null ? PLAYER_INDEX : indexOf.get(reclaim.targetId);
    if (winner === undefined || target === undefined || winner === target) continue;
    const share =
      reclaim.share *
      (target === PLAYER_INDEX ? shelter.poaching * (rivals.pushes[winner] ?? 1) : 1);
    // Never more people than are not already the winner's hardcore fans.
    const room = population - (moved[winner]?.hardcore ?? 0) - Math.max(0, change[winner] ?? 0);
    const won = Math.max(
      0,
      Math.min(available[target] ?? 0, Math.round((reclaimable[target] ?? 0) * share), room),
    );
    if (won === 0) continue;
    available[target] = (available[target] ?? 0) - won;
    change[target] = (change[target] ?? 0) - won;
    change[winner] = (change[winner] ?? 0) + won;
    if (fight && target === PLAYER_INDEX) fight.reclaim.hardcore += won;
  }
  const fans = moved.map((fan, index) => {
    const delta = change[index] ?? 0;
    if (delta < 0) return { ...fan, casual: fan.casual - delta, hardcore: fan.hardcore + delta };
    if (delta > 0)
      return {
        ...fan,
        casual: fan.casual - Math.min(delta, fan.casual),
        hardcore: fan.hardcore + delta,
      };
    return fan;
  });
  return { country: { ...countryState, fans }, casualGain, fight, flows: told };
}

/**
 * A whole number of people moving out of `pool`: pool × rate × random noise, rounded
 * stochastically so small flows still happen. Always consumes exactly two rolls, so the random
 * sequence stays aligned when config values change (comparisons across configs stay fair).
 */
function drawFlow(rng: Rng, pool: number, rate: number, noise: number): number {
  const multiplier = 1 + noise * (2 * nextFloat(rng) - 1);
  const roundingRoll = nextFloat(rng);
  if (pool <= 0 || rate <= 0) return 0;
  const expected = pool * rate * multiplier;
  const whole = Math.floor(expected);
  const flow = whole + (roundingRoll < expected - whole ? 1 : 0);
  return Math.min(pool, Math.max(0, flow));
}

export type { CountryExposure };
