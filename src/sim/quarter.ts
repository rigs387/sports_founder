import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { reclaimShare, rivalConversionBoosts } from "./countermoves";
import { curseWeights, traditionShelter, traditionWeights, venueStrengths } from "./culture";
import { leagueIncomePerQuarter } from "./deals";
import { directorFactors, holdingMoney } from "./directors";
import { eventFactors } from "./events";
import { fandomScore } from "./fandom";
import { payFederation } from "./federation";
import { backingEffects, broadcastEffects, closeOffseason, stepFlagshipQuarter } from "./flagship";
import { leverMultipliers, similarityEffect } from "./genome";
import { type GrowthFactors, growthFactors } from "./growth";
import { lateIncomeFactor } from "./late-rewards";
import { leagueCosts, leagueReserve } from "./league-costs";
import { demoteHardcore, stepLeagueQuarter } from "./leagues";
import { poachableHardcore, poachingRates } from "./poaching";
import { ppWeights, quarterPpIncome } from "./prices";
import { landmarks, yearlySnapshot } from "./records";
import { resentmentDemotionShare, stepResentment } from "./resentment";
import { stepRivals } from "./rivals";
import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { shapeFactors } from "./shape";
import { type CountryExposure, computeExposure } from "./spread";
import { ticketFactors } from "./tickets";
import { activeTournament, type Tournament, tournamentsStarting } from "./tournaments";
import { investIncome } from "./tracks";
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
import { championshipFactors } from "./world-championship";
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
// Rivals hold their ground (GDD Rival AI: rivals only drift slowly and react to the player). Each
// rival's real starting shares in a country are its home level, with no spread and no affinity:
//   uninterested → casual   uninterested × casualChurnRate × (home casual ÷ home uninterested)
//                           × (1 + media blitz boost), so casual flows balance at the home share
//   casual → uninterested   casual × casualChurnRate
//   casual → hardcore       casual × hardcoreConversionRate × share of people with no hardcore
//                           sport × (1 − hardcore ÷ target, never below 0) × (1 + youth programs
//                           boost), target = home hardcore × (1 + youth programs home lift while
//                           they run): only ground below home is rebuilt, or below the lifted
//                           level while youth programs run
// Left alone, a rival stays where the real data put it; it moves only when the player wins fans
// from it, its countermoves push it, or its world championship lifts it everywhere for a year
// (GDD v1.17, src/sim/tournaments.ts: boosts like a media blitz and youth programs together).
// "Other" never converts anyone.
// Reclaim (GDD v1.17): while a rival's reclaim runs in a country, a share of the player's hardcore
// fans there above the turnover floor become that rival's hardcore fans at the end of the quarter,
// with no random rolls. They stay casual about the player's sport, as poached fans do.
// Hardcore poaching (src/sim/poaching.ts): every sport's hardcore fans demote to casual about the
// same sport at a rate set by the sports pulling on them.
// Traditions (GDD v1.22, src/sim/culture.ts) shelter the player's hardcore fans where they are
// held: by up to culture.turnoverCut of generational turnover and culture.poachCut of rival
// poaching and reclaim, scaled by the country's tradition weight; famous grounds draw pilgrims
// (casual conversion) into their country.
// Generational turnover (GDD Late-Game Pressure): the player's and every rival's hardcore fans above
// a floor age out at a small annual rate and demote to casual about the same sport. The "other
// sports" bucket is exempt: it is a fixed backdrop that never recruits, so aging would only erode it.
// Rivals recruit replacements for their aging fans from their own casual fans (rivalReplacement), up
// to the same target, so an incumbent holds its ground unless the player actually wins fans from it,
// and ground a countermove won above home ages away after it ends; the player gets no
// replacement and must keep converting. Hardcore fans never go straight
// to uninterested; the only other hardcore loss is the league causes at the end of a turn.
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
  const traditions = traditionWeights(state, world);
  const curses = curseWeights(state, world);
  const venues = venueStrengths(state, world);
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

  // The federation fund's income this quarter (GDD v1.44): dues and the payout levy.
  let dues = 0;
  let levy = 0;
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
    const rivalry = similarityEffect(
      world,
      state.genome,
      countryState,
      state.sports,
      country.population,
      state.rivals,
    );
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
        (country.id === backing.countryId ? backing.casualConversion : 1) *
        // Pilgrimage to a famous ground (GDD v1.22).
        (1 + config.culture.pilgrimage * (venues[index] ?? 0)),
      casualChurn:
        (config.dynamics.player.casualChurnRate +
          config.dynamics.player.casualDecayRate *
            (1 - Math.min(1, countryExposure.total / config.exposure.retentionSaturation))) *
          factors.churn +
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
        venueConversion(state, world, index) *
        // A youth program in the country (GDD v1.40).
        youthConversion(state, world, index) *
        // Ticket prices at the seat (GDD v1.40).
        ticketFactors(state, world, country.id).conversion,
    };
    const moved = stepCountryFans(
      countryState,
      country,
      state.sports,
      playerRates,
      factors,
      tournaments,
      traditionShelter(traditions[index] ?? 0, world, curses[index] ?? 0),
      config,
      rng,
    );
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
    const business = stepLeagueQuarter(
      resented,
      index,
      world,
      state,
      quarter,
      leagueIncomePerQuarter(state, world, index, resented),
      costs.total,
      // A league holding its money (GDD v1.41) pays nothing out.
      holdingMoney(state, country.id)
        ? Number.POSITIVE_INFINITY
        : leagueReserve(state, world, index, resented),
    );
    if (business.landmark) found.push(business.landmark);
    if (resented.league) dues += costs.dues;
    levy += config.federation.payoutLevyShare * business.paidOut;
    return business.country;
  });

  const defended = stepRivals(state, afterBusiness, quarter, world);
  found.push(...defended.landmarks);
  // The flagship plays on its own random stream (src/sim/flagship.ts).
  const flagshipQuarter = stepFlagshipQuarter(state, defended.countries, world, state.quarter);
  found.push(...flagshipQuarter.landmarks);
  const countries = flagshipQuarter.countries;
  // From the late tiers the PP cards stopped paying is income (GDD v1.39).
  const ppIncome =
    quarterPpIncome(countries, growth, config, ppWeights(world)) * lateIncomeFactor(state, world);
  const yearEnded = quarter % QUARTERS_PER_YEAR === 0;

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
    countries,
    flagship: flagshipQuarter.flagship,
    resentment: stepResentment(state, world, quarter),
    federation: payFederation(payFederation(state.federation, "dues", dues), "levy", levy),
    landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
    yearly: yearEnded
      ? [...state.yearly, yearlySnapshot({ countries }, yearOfQuarter(quarter - 1, config))]
      : state.yearly,
  };
  return investIncome(stepped, world, ppIncome);
}

/** Per-quarter turnover rate that compounds to the configured annual rate. */
export function quarterlyTurnoverRate(config: Config): number {
  return 1 - (1 - config.turnover.annualRate) ** (1 / QUARTERS_PER_YEAR);
}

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
}

function stepCountryFans(
  countryState: CountryState,
  country: Country,
  sports: readonly SportState[],
  playerRates: PlayerRates,
  factors: GrowthFactors,
  tournaments: ReadonlyMap<string, Tournament | null>,
  shelter: { turnover: number; poaching: number },
  config: Config,
  rng: Rng,
): CountryState {
  const { noise } = config.dynamics;
  const population = country.population;
  const totalHardcore = countryState.fans.reduce((sum, fans) => sum + fans.hardcore, 0);
  const unattached = population - totalHardcore;
  const unattachedShare = unattached / population;
  const poaching = poachingRates(countryState, sports, population, config);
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
      return { casualGain, casualChurn, hardcoreGain, hardcoreLoss };
    }
    if (sport.kind === "rival") {
      const rates = config.dynamics.rival;
      const boosts = rivalConversionBoosts(
        countryState,
        sport.id,
        config,
        factors.countermoveEffect,
        tournaments.get(sport.id) ?? null,
      );
      const home = country.startingRivalFans[sport.id];
      const homeCasual = home?.casual ?? 0;
      const homeHardcore = home?.hardcore ?? 0;
      const homeUninterested = 1 - homeCasual - homeHardcore;
      const casualGain = drawFlow(
        rng,
        uninterested,
        homeUninterested > 0
          ? rates.casualChurnRate * (homeCasual / homeUninterested) * boosts.casual
          : 0,
        noise,
      );
      const casualChurn = drawFlow(rng, fans.casual, rates.casualChurnRate, noise);
      const casualLeft = fans.casual - casualChurn;
      // The hardcore level the rival rebuilds toward: home, lifted while youth programs run.
      const target = homeHardcore * population * boosts.homeLift;
      const belowHome = target > 0 ? Math.max(0, 1 - fans.hardcore / target) : 0;
      const converted = drawFlow(
        rng,
        casualLeft,
        rates.hardcoreConversionRate * unattachedShare * belowHome * boosts.hardcore,
        noise,
      );
      // Replacements for this quarter's aging fans, only up to the level the rival rebuilds toward:
      // ground a countermove won above home ages away once it ends. No extra rolls, so the
      // sequence stays aligned.
      const replaceable = fans.hardcore > 0 ? Math.min(1, target / fans.hardcore) : 0;
      const replaced = Math.min(
        casualLeft - converted,
        Math.round(agedOut * config.turnover.rivalReplacement * replaceable),
      );
      return { casualGain, casualChurn, hardcoreGain: converted + replaced, hardcoreLoss };
    }
    return { casualGain: 0, casualChurn: 0, hardcoreGain: 0, hardcoreLoss };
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
      casual: fans.casual + flow.casualGain - flow.casualChurn - hardcoreGain + flow.hardcoreLoss,
      hardcore: fans.hardcore + hardcoreGain - flow.hardcoreLoss,
    };
  });

  // Reclaim: each rival with one running wins back its share of the player's hardcore fans above
  // the turnover floor, in sport order, never more than are there.
  const player = moved[PLAYER_INDEX];
  const reclaimable = Math.max(0, (player?.hardcore ?? 0) - turnoverFloor);
  let available = reclaimable;
  const reclaimed = moved.map((fans, index) => {
    const sport = sports[index];
    if (sport?.kind !== "rival" || available <= 0) return 0;
    const share =
      reclaimShare(countryState, sport.id, config, factors.countermoveEffect) * shelter.poaching;
    // Never more people than are not already the rival's hardcore fans.
    const room = population - fans.hardcore;
    const won = Math.min(available, Math.round(reclaimable * share), room);
    available -= won;
    return won;
  });
  const lost = reclaimable - available;
  if (lost === 0) return { ...countryState, fans: moved };
  return {
    ...countryState,
    // The player's fans who switch stay casual about the player's sport, as poached fans do. For
    // the rival they come from its casual fans first, then from people it had not reached.
    fans: moved.map((fans, index) => {
      if (index === PLAYER_INDEX)
        return { ...fans, casual: fans.casual + lost, hardcore: fans.hardcore - lost };
      const won = reclaimed[index] ?? 0;
      return {
        ...fans,
        casual: fans.casual - Math.min(won, fans.casual),
        hardcore: fans.hardcore + won,
      };
    }),
  };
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
