import { offseasonOpen } from "./calendar";
import { fundIncomePerQuarter, supportPrice } from "./federation";
import { demoteHardcore, formationThreshold, leagueTierIndex, newLeague } from "./leagues";
import { landmarks } from "./records";
import {
  type BudgetState,
  type CountryState,
  type GameState,
  type Landmark,
  LEAGUE_ORDERS,
  type LeagueOrder,
  PLAYER_INDEX,
  PROGRAM_LEVELS,
  type ProgramLevel,
  type World,
} from "./types";
import { championshipBill } from "./world-championship";

// The federation fund's budget (GDD v1.53, tech plan 2.45). Each quarter, after the leagues pay
// their dues, `stepBudget` spends in this order:
//   1. support for young leagues abroad, in the player's order, until each turns Minor Pro or
//      reaches its country's ceiling;
//   2. the world program (from `program.fromTier`), a share of income that keeps hardcore fans;
//   3. money set aside for the next World Championship, then for new leagues;
//   4. the rest is the player's to spend, up to the savings limit; above it, back to the leagues.
// There is no debt. When money is short new leagues wait first, then the program drops a level,
// then the leagues at the bottom of the order go unpaid and their health falls (leagues.ts).
// Every league but the anchor's is founded here, once the money set aside covers it.

export function newBudget(): BudgetState {
  return {
    order: "value",
    pins: [],
    program: "standard",
    programPaid: null,
    programShort: false,
    championshipCash: 0,
    leagueCash: 0,
    unpaid: [],
    returned: 0,
  };
}

/** What founding a league in a country costs the fund. */
export function leagueFoundingPrice(world: World, index: number): number {
  return supportPrice(world, index, world.config.federation.support.foundingQuarters);
}

/** What carrying a young league costs the fund a quarter. */
export function carryPrice(world: World, index: number): number {
  return supportPrice(world, index, world.config.federation.support.carryQuarters);
}

/** Whether the fund carries a country's league now. */
export function carried(state: Pick<GameState, "countries" | "anchorCountryId">, world: World) {
  return (index: number): boolean => {
    const country = state.countries[index];
    if (!country?.league || country.countryId === state.anchorCountryId) return false;
    const until = Math.min(
      leagueTierIndex("minor-pro"),
      leagueTierIndex(world.derived[index]?.maxTier ?? "professional"),
    );
    return leagueTierIndex(country.league.tier) < until;
  };
}

/** Whether a country has the fans for a league and waits for the fund to found it. */
export function awaitsLeague(
  state: Pick<GameState, "countries" | "anchorCountryId" | "quarter" | "growthNodes" | "growth">,
  world: World,
  index: number,
): boolean {
  const country = state.countries[index];
  return (
    !!country &&
    country.league === null &&
    country.countryId !== state.anchorCountryId &&
    state.quarter >= country.formationReadyQuarter &&
    (country.fans[PLAYER_INDEX]?.hardcore ?? 0) >= formationThreshold(world, index, state)
  );
}

/** Country indices in the player's order: pins first, as pinned, then by the order chosen. */
export function inOrder(
  state: Pick<GameState, "budget" | "countries">,
  world: World,
  indices: readonly number[],
): number[] {
  const { order, pins } = state.budget;
  const rank = new Map(
    indices.map((index) => {
      const pin = pins.indexOf(state.countries[index]?.countryId ?? "");
      const fans = state.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0;
      const price = leagueFoundingPrice(world, index);
      const value = order === "cheapest" ? price : order === "fans" ? -fans : -fans / price;
      return [index, { pin: pin < 0 ? Number.POSITIVE_INFINITY : pin, value }];
    }),
  );
  return [...indices].sort((a, b) => {
    const [x, y] = [rank.get(a), rank.get(b)];
    if (!x || !y) return a - b;
    if (x.pin !== y.pin) return x.pin - y.pin;
    return x.value - y.value || a - b;
  });
}

const indicesWhere = (state: GameState, test: (index: number) => boolean) =>
  state.countries.flatMap((_, index) => (test(index) ? [index] : []));

export function programOpen(state: Pick<GameState, "ppTier">, world: World): boolean {
  return state.ppTier >= world.config.federation.program.fromTier;
}

/** What the world program does to the player's hardcore fans aging out: 1 before it opens. */
export function programTurnover(state: Pick<GameState, "budget" | "ppTier">, world: World): number {
  const { programPaid } = state.budget;
  if (!programOpen(state, world) || programPaid === null) return 1;
  return world.config.federation.program.levels[programPaid].turnover;
}

/** The most the fund may save, or null before the savings limit starts with the program. */
export function savingsLimit(state: GameState, world: World, income: number): number | null {
  return programOpen(state, world) ? 4 * world.config.federation.savingsYears * income : null;
}

/** The highest program level up to the one chosen that `money` covers; the lowest if none is. */
function affordableProgram(
  world: World,
  chosen: ProgramLevel,
  income: number,
  money: number,
): ProgramLevel {
  const { levels } = world.config.federation.program;
  const upTo = PROGRAM_LEVELS.slice(0, PROGRAM_LEVELS.indexOf(chosen) + 1).reverse();
  return upTo.find((level) => levels[level].incomeShare * income <= money) ?? PROGRAM_LEVELS[0];
}

/** What founding every waiting league would cost. */
function waitingBill(world: World, waiting: readonly number[]): number {
  return waiting.reduce((sum, index) => sum + leagueFoundingPrice(world, index), 0);
}

/**
 * One quarter of the fund's spending, after the leagues' business. `dues` is what each country's
 * league paid this quarter; it is already in `state.federation.cash`.
 */
export function stepBudget(state: GameState, world: World, dues: readonly number[]): GameState {
  const config = world.config.federation;
  const income = dues.reduce((sum, amount) => sum + amount, 0);
  const found: Landmark[] = [];
  const countries: CountryState[] = [...state.countries];
  let { cash } = state.federation;
  let { championshipCash, leagueCash } = state.budget;
  // What is left of this quarter's income to share out; support and the program come first.
  let left = income;

  /** Takes money for a bill that must be paid: the fund's cash, then what was set aside. */
  const spend = (amount: number): boolean => {
    if (cash + leagueCash + championshipCash < amount) return false;
    const fromCash = Math.min(cash, amount);
    const fromLeagues = Math.min(leagueCash, amount - fromCash);
    cash -= fromCash;
    leagueCash -= fromLeagues;
    championshipCash = Math.max(0, championshipCash - (amount - fromCash - fromLeagues));
    left = Math.max(0, left - amount);
    return true;
  };

  // 1. Young leagues, from the top of the order. One that misses its support goes unpaid.
  const before = new Map(state.budget.unpaid.map((entry) => [entry.countryId, entry.quarters]));
  const unpaid: BudgetState["unpaid"] = [];
  let short = false;
  for (const index of inOrder(state, world, indicesWhere(state, carried(state, world)))) {
    const country = countries[index];
    if (!country?.league) continue;
    const price = carryPrice(world, index);
    if (!short && spend(price)) {
      countries[index] = {
        ...country,
        league: { ...country.league, cash: country.league.cash + price },
      };
      continue;
    }
    // The order decides: once one goes without, so does everyone below it.
    short = true;
    const quarters = (before.get(country.countryId) ?? 0) + 1;
    unpaid.push({ countryId: country.countryId, quarters });
    if (quarters === 1)
      found.push(landmarks.supportCut(state.turn, state.quarter, country.countryId));
  }

  // 2. The world program: a share of income, a level lower when the money is not there.
  let programPaid: ProgramLevel | null = null;
  if (programOpen(state, world)) {
    const money = cash + leagueCash + championshipCash;
    programPaid = affordableProgram(world, state.budget.program, income, money);
    spend(Math.min(money, config.program.levels[programPaid].incomeShare * income));
  }

  // 3. Set aside for the World Championship, then for new leagues; both only from income.
  const bill = championshipBill(state, world);
  if (bill !== null) {
    const missing = Math.max(0, bill.price - championshipCash);
    const aside = Math.min(
      missing / Math.max(1, bill.quarters),
      config.championshipShareOfIncome * income,
      left,
      cash,
    );
    championshipCash += aside;
    cash -= aside;
    left -= aside;
  }
  const waiting = inOrder(
    state,
    world,
    indicesWhere(state, (index) => awaitsLeague(state, world, index)),
  );
  if (waiting.length === 0) {
    cash += leagueCash;
    leagueCash = 0;
  } else {
    // Never more than the waiting leagues cost together.
    const needed = Math.max(0, waitingBill(world, waiting) - leagueCash);
    const aside = Math.min(cash, config.support.shareOfRest * left, needed);
    leagueCash += aside;
    cash -= aside;
  }
  let next = 0;
  for (; next < waiting.length; next += 1) {
    const index = waiting[next] as number;
    const country = countries[index];
    const price = leagueFoundingPrice(world, index);
    if (!country || short || leagueCash < price) break;
    leagueCash -= price;
    const made = founded(state, world, index, country);
    countries[index] = made.country;
    found.push(made.landmark);
  }
  // Fans with nowhere to follow the sport turn casual while they wait.
  for (const index of waiting.slice(next)) {
    const country = countries[index];
    if (!country) continue;
    countries[index] = {
      ...country,
      fans: country.fans.map((fans, sport) =>
        sport === PLAYER_INDEX ? demoteHardcore(fans, config.support.waitingLoss) : fans,
      ),
    };
  }

  // 4. Above the savings limit the money goes back to the leagues, as they paid it in.
  const limit = savingsLimit(state, world, income);
  let returned = 0;
  if (limit !== null && income > 0 && cash > limit) {
    returned = cash - limit;
    cash = limit;
    dues.forEach((paid, index) => {
      const country = countries[index];
      if (paid > 0 && country?.league)
        countries[index] = {
          ...country,
          league: { ...country.league, cash: country.league.cash + (returned * paid) / income },
        };
    });
  }

  return {
    ...state,
    countries,
    federation: { ...state.federation, cash },
    budget: {
      ...state.budget,
      programPaid,
      programShort: programPaid !== null && programPaid !== state.budget.program,
      championshipCash,
      leagueCash,
      unpaid,
      returned: state.budget.returned + returned,
    },
    landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
  };
}

// ---- The player's choices -------------------------------------------------------------------

/** Founds the league at `index` and returns the new country with the landmark that records it. */
function founded(state: GameState, world: World, index: number, country: CountryState) {
  const league = newLeague(
    world,
    index,
    state.quarter,
    country.fans[PLAYER_INDEX]?.hardcore ?? 0,
    state.growthNodes,
  );
  return {
    country: { ...country, league },
    landmark: landmarks.leagueFormed(
      state.turn,
      state.quarter,
      country.countryId,
      country.leaguesFolded > 0,
    ),
  };
}

/** Why the player cannot found a waiting country's league now from the fund, or null. */
export function foundLeagueBlocker(
  state: GameState,
  world: World,
  countryId: string,
): "waiting" | "fund" | null {
  const index = state.countries.findIndex((country) => country.countryId === countryId);
  if (index < 0 || !awaitsLeague(state, world, index)) return "waiting";
  const money = state.budget.leagueCash + state.federation.cash;
  return money < leagueFoundingPrice(world, index) ? "fund" : null;
}

/** Founds a waiting country's league at once: from the money set aside, then the fund's cash. */
export function foundLeague(state: GameState, world: World, countryId: string): GameState {
  const index = state.countries.findIndex((country) => country.countryId === countryId);
  const country = state.countries[index];
  if (!country) return state;
  const price = leagueFoundingPrice(world, index);
  const saved = Math.min(state.budget.leagueCash, price);
  const made = founded(state, world, index, country);
  return {
    ...state,
    countries: state.countries.map((entry, i) => (i === index ? made.country : entry)),
    federation: { ...state.federation, cash: state.federation.cash - (price - saved) },
    budget: { ...state.budget, leagueCash: state.budget.leagueCash - saved },
    landmarks: [...state.landmarks, made.landmark],
  };
}

export function setLeagueOrder(state: GameState, order: LeagueOrder): GameState {
  return { ...state, budget: { ...state.budget, order } };
}

/** Pins a country to the top of the order (after earlier pins), or lets it go. */
export function pinLeague(state: GameState, countryId: string, pinned: boolean): GameState {
  const others = state.budget.pins.filter((id) => id !== countryId);
  return {
    ...state,
    budget: { ...state.budget, pins: pinned ? [...others, countryId] : others },
  };
}

export function programBlocker(state: GameState, world: World): "tier" | "window" | null {
  if (!programOpen(state, world)) return "tier";
  return offseasonOpen(state) ? null : "window";
}

export function setWorldProgram(state: GameState, level: ProgramLevel): GameState {
  return { ...state, budget: { ...state.budget, program: level, programShort: false } };
}

// ---- On screen ------------------------------------------------------------------------------

export interface WaitingLeague {
  countryId: string;
  hardcore: number;
  price: number;
  /** Whether the fund can found it now, from its own cash too. */
  affordable: boolean;
}

export interface CarriedLeague {
  countryId: string;
  price: number;
  /** Quarters in a row without support; 0 while it is paid. */
  unpaid: number;
}

export interface BudgetSnapshot {
  /** The fund's income a quarter at today's leagues. */
  income: number;
  support: number;
  program: {
    open: boolean;
    fromTier: number;
    chosen: ProgramLevel;
    /** Whether the last quarter could not pay for the level chosen, and ran a lower one. */
    short: boolean;
    /** The level the last quarter paid for. */
    paid: ProgramLevel | null;
    blocker: "tier" | "window" | null;
    levels: { id: ProgramLevel; cost: number; turnover: number }[];
  };
  /** Set aside for the next World Championship and what it should cost; null before founding. */
  championship: { cash: number; price: number } | null;
  /** Set aside for new leagues, and what goes in a quarter. */
  leagues: { cash: number; aside: number };
  /** What is left of a quarter's income for the player to spend. */
  spend: number;
  limit: number | null;
  /** Money sent back to the leagues over the last turn. */
  returned: number;
  /** What goes first if nothing changes within `warningYears`; null when nothing does. */
  warning: "program" | "leagues" | null;
  order: LeagueOrder;
  orders: readonly LeagueOrder[];
  pins: string[];
  /** Countries with the fans for a league, in the order the fund founds them. */
  waiting: WaitingLeague[];
  /** Young leagues the fund carries, in the order they are paid. */
  carried: CarriedLeague[];
  /** Support ends here, and a league folds after about this many years without it. */
  yearsToFold: number;
}

export function budgetSnapshot(state: GameState, world: World): BudgetSnapshot {
  const config = world.config.federation;
  const { budget, federation } = state;
  const income = fundIncomePerQuarter(state, world);
  const unpaid = new Map(budget.unpaid.map((entry) => [entry.countryId, entry.quarters]));
  const id = (index: number) => state.countries[index]?.countryId ?? "";
  const young: CarriedLeague[] = inOrder(
    state,
    world,
    indicesWhere(state, carried(state, world)),
  ).map((index) => ({
    countryId: id(index),
    price: carryPrice(world, index),
    unpaid: unpaid.get(id(index)) ?? 0,
  }));
  const queue = inOrder(
    state,
    world,
    indicesWhere(state, (index) => awaitsLeague(state, world, index)),
  );
  const waiting: WaitingLeague[] = queue.map((index) => ({
    countryId: id(index),
    hardcore: state.countries[index]?.fans[PLAYER_INDEX]?.hardcore ?? 0,
    price: leagueFoundingPrice(world, index),
    affordable: foundLeagueBlocker(state, world, id(index)) === null,
  }));
  const support = young.reduce((sum, league) => sum + league.price, 0);
  const open = programOpen(state, world);
  const programCost = open ? config.program.levels[budget.program].incomeShare * income : 0;
  const bill = championshipBill(state, world);
  let left = Math.max(0, income - support - programCost);
  const cupAside =
    bill === null
      ? 0
      : Math.min(
          Math.max(0, bill.price - budget.championshipCash) / Math.max(1, bill.quarters),
          config.championshipShareOfIncome * income,
          left,
        );
  left -= cupAside;
  const needed = Math.max(0, waitingBill(world, queue) - budget.leagueCash);
  const aside = Math.min(config.support.shareOfRest * left, needed);
  const held = federation.cash + budget.championshipCash + budget.leagueCash;
  const ahead = 4 * config.support.warningYears;
  const warning =
    young.length > 0 && held + ahead * (income - support) < 0
      ? "leagues"
      : open && held + ahead * (income - support - programCost) < 0
        ? "program"
        : null;
  return {
    income,
    support,
    program: {
      open,
      fromTier: config.program.fromTier,
      chosen: budget.program,
      paid: budget.programPaid,
      short: budget.programShort,
      blocker: programBlocker(state, world),
      levels: PROGRAM_LEVELS.map((level) => ({
        id: level,
        cost: config.program.levels[level].incomeShare * income,
        turnover: config.program.levels[level].turnover,
      })),
    },
    championship: bill === null ? null : { cash: budget.championshipCash, price: bill.price },
    leagues: { cash: budget.leagueCash, aside },
    spend: left - aside,
    limit: savingsLimit(state, world, income),
    returned: budget.returned,
    warning,
    order: budget.order,
    orders: LEAGUE_ORDERS,
    pins: budget.pins,
    waiting,
    carried: young,
    yearsToFold: (3 * config.support.rungQuarters) / 4,
  };
}

/** Every way the budget's state is invalid. */
export function budgetProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const { budget } = state;
  for (const [name, amount] of [
    ["championship", budget.championshipCash],
    ["leagues", budget.leagueCash],
  ] as const)
    if (!Number.isFinite(amount) || amount < 0)
      problems.push(`the budget's money for ${name} (${amount}) is invalid`);
  const known = new Set(world.countries.map((country) => country.id));
  for (const id of [...budget.pins, ...budget.unpaid.map((entry) => entry.countryId)])
    if (!known.has(id)) problems.push(`the budget names an unknown country "${id}"`);
  if (new Set(budget.pins).size !== budget.pins.length)
    problems.push("a country is pinned twice in the budget");
  return problems;
}
