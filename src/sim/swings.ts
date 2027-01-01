import { BOOM_CAUSES, SLUMP_CAUSES, type SwingCause } from "../content";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import type { SwingFacts } from "./events-state";
import { landmarks } from "./records";
import { fansOf } from "./reversals";
import { isLegend } from "./rival-stars";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import type { Config, GameState, Landmark, Swing, SwingsState, World } from "./types";

// Rivals that rise and fall (GDD v1.57, build plan 2.49), every number in config `swings`. A rival
// sport booms or slumps by itself, whatever the player does: its conversion, casual and hardcore, is
// multiplied everywhere while it runs, most in its home region.
//   when    from fromYear, each quarter with a place free rolls chancePerQuarter; never two of one
//           sport, and a sport rests restQuarters after one. A boom going bust needs no rest
//   why     only a cause whose facts are true now: the sport's best star, an outsider in a world final,
//           a legend's real retirement, the collapses after a boom, its rules, its leagues
//   where   the cause's own country, or the biggest market of a continent drawn by the sport's fans.
//           The home region takes more of the swing and the rest less, so the average stays as drawn
//   told    a landmark when it starts, at its height and when it is over (swing-cards.ts)
//   chased  a slump can be gone after in one of the player's countries, once; when it is over the
//           rival defends that country harder for a while (`grudge`)
// Rolls use the swings' own random stream. They read the rival stars (rival-stars.ts), which nothing
// else may.

const SWINGS_STREAM = 0x3c6e_f372;

export function newSwings(seed: number): SwingsState {
  return {
    rng: createRngState((seed ^ SWINGS_STREAM) >>> 0),
    nextId: 1,
    running: [],
    last: [],
    told: [],
    grudges: [],
  };
}

export function swingLength(config: Config): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = config.swings.curve;
  return buildQuarters + peakQuarters + fadeQuarters;
}

/** Strength (0–1) in the quarter `elapsed` quarters after the start (0 first). */
export function swingCurve(elapsed: number, config: Config): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = config.swings.curve;
  if (elapsed < 0) return 0;
  const built = Math.min(1, (elapsed + 1) / buildQuarters);
  const fading = elapsed + 1 - buildQuarters - peakQuarters;
  return fading <= 0 ? built : Math.max(0, 1 - fading / fadeQuarters);
}

const indexOf = (world: World, countryId: string) =>
  world.countries.findIndex((country) => country.id === countryId);
const continentOf = (world: World, countryId: string) =>
  world.countries[indexOf(world, countryId)]?.continent;

/** On a rival's conversion in a country this quarter: 1 with no boom or slump. */
export function swingFactor(
  state: Pick<GameState, "swings" | "quarter">,
  world: World,
  countryId: string,
  sportId: string,
): number {
  const swing = state.swings.running.find((s) => s.sportId === sportId);
  if (!swing) return 1;
  const atHome = continentOf(world, countryId) === continentOf(world, swing.countryId);
  const strength = swingCurve(state.quarter - swing.startQuarter, world.config);
  return Math.exp(strength * (atHome ? swing.home : swing.away));
}

/** How much harder a rival defends a country where the player went after its slump (1: no harder). */
export function grudge(
  state: Pick<GameState, "swings" | "quarter">,
  world: World,
  countryId: string,
  sportId: string,
): { intensity: number; countermoves: number } {
  const held = state.swings.grudges.some(
    (g) => g.countryId === countryId && g.sportId === sportId && state.quarter < g.untilQuarter,
  );
  const { intensity, countermoves } = world.config.swings.grudge;
  return held ? { intensity, countermoves } : { intensity: 1, countermoves: 1 };
}

/** A sport's fans in every country, in content order, and in the world. */
function following(state: GameState, sportId: string): { fans: number[]; total: number } {
  const s = state.sports.findIndex((sport) => sport.id === sportId);
  const fans = state.countries.map((country) => fansOf(country, s));
  return { fans, total: fans.reduce((sum, n) => sum + n, 0) };
}

/** The share of a sport's world fans on each continent. */
function shares(state: GameState, world: World, sportId: string): Map<string, number> {
  const { fans, total } = following(state, sportId);
  const found = new Map<string, number>();
  fans.forEach((n, i) => {
    const continent = world.countries[i]?.continent ?? "";
    found.set(continent, (found.get(continent) ?? 0) + n / Math.max(1, total));
  });
  return found;
}

/** An index drawn in proportion to `weights`. */
function weighted(rng: Rng, weights: readonly number[]): number {
  let roll = nextFloat(rng) * weights.reduce((sum, w) => sum + w, 0);
  for (const [i, weight] of weights.entries()) {
    roll -= weight;
    if (weight > 0 && roll < 0) return i;
  }
  return weights.reduce((last, w, i) => (w > 0 ? i : last), 0);
}

function lastOf<T>(list: readonly T[], fits: (item: T) => boolean): T | undefined {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const item = list[i];
    if (item !== undefined && fits(item)) return item;
  }
  return undefined;
}

const collapsesSince = (state: GameState, sportId: string, quarter: number) =>
  state.landmarks.filter(
    (l): l is Extract<Landmark, { kind: "rivalLeagueCollapsed" }> =>
      l.kind === "rivalLeagueCollapsed" && l.sportId === sportId && l.quarter >= quarter,
  );

/** The legend whose place nobody took: retired lately, with no other legend playing. */
function legendGone(state: GameState, world: World, sportId: string) {
  const { withinQuarters } = world.config.swings.facts.legend;
  if (state.rivalStars.active.some((s) => s.sportId === sportId && isLegend(s, world))) return null;
  const retired = lastOf(
    state.landmarks,
    (l) =>
      l.kind === "rivalLegendRetired" &&
      l.sportId === sportId &&
      state.quarter - l.quarter < withinQuarters,
  );
  if (retired?.kind !== "rivalLegendRetired") return null;
  return state.rivalStars.past.find((star) => star.id === retired.starId) ?? null;
}

interface Origin {
  /** Null: drawn among the sport's home regions. */
  countryId: string | null;
  star: string | null;
}
const ANYWHERE: Origin = { countryId: null, star: null };

/** Where a cause's story comes from if its facts are true of a sport now, else null. */
export function swingOrigin(
  causeId: SwingCause,
  state: GameState,
  world: World,
  sportId: string,
): Origin | null {
  const { facts } = world.config.swings;
  const year = yearOfQuarter(state.quarter, world.config);
  const genome = state.rivals.find((rival) => rival.sportId === sportId)?.genome;
  const bigLeague = state.rivalLeagues.some(
    (league) => league.sportId === sportId && league.tier === "professional",
  );
  switch (causeId) {
    case "golden-generation": {
      const best = state.rivalStars.active
        .filter((star) => star.sportId === sportId)
        .sort((a, b) => b.skill - a.skill || a.id - b.id)[0];
      return best && !best.finalSeason && year - best.bornYear <= facts.star.maxAge
        ? { countryId: best.countryId, star: best.name }
        : null;
    }
    case "unforgettable-final": {
      const run = lastOf(
        state.reversals.championships,
        (e) =>
          e.sportId === sportId &&
          e.underdogId !== null &&
          state.quarter - e.quarter < facts.final.withinQuarters,
      );
      return run ? { countryId: run.underdogId, star: null } : null;
    }
    case "short-version":
      return genome && genome.matchLength !== "short" ? ANYWHERE : null;
    case "injuries":
      return genome?.contact === "full" ? ANYWHERE : null;
    case "streaming-giant":
    case "match-fixing":
    case "two-tours":
      return bigLeague ? ANYWHERE : null;
    case "schools":
      return ANYWHERE;
    case "legend-gone": {
      const legend = legendGone(state, world, sportId);
      return legend && { countryId: legend.countryId, star: legend.name };
    }
    case "boom-bust": {
      const boom = state.swings.last.find((l) => l.sportId === sportId);
      return boom?.boom &&
        state.quarter - boom.endQuarter >= facts.bust.afterQuarters &&
        !rested(state, world, sportId) &&
        collapsesSince(state, sportId, boom.peakQuarter).length >= facts.bust.minCollapses
        ? { countryId: boom.countryId, star: null }
        : null;
    }
  }
}

function rested(state: GameState, world: World, sportId: string): boolean {
  const last = state.swings.last.find((l) => l.sportId === sportId);
  return !last || state.quarter - last.endQuarter >= world.config.swings.restQuarters;
}

interface Candidate extends Origin {
  causeId: SwingCause;
  sportId: string;
  weight: number;
}

/** Every boom (or slump) the world's facts allow now. */
export function swingCandidates(state: GameState, world: World, boom: boolean): Candidate[] {
  const { boomCauses, slumpCauses, causeCooldownQuarters, home } = world.config.swings;
  const causes: [SwingCause, number][] = boom
    ? BOOM_CAUSES.map((id) => [id, boomCauses[id]])
    : SLUMP_CAUSES.map((id) => [id, slumpCauses[id]]);
  const found: Candidate[] = [];
  for (const { id: sportId, kind } of state.sports) {
    if (kind !== "rival" || state.swings.running.some((s) => s.sportId === sportId)) continue;
    const ready = rested(state, world, sportId);
    const share = shares(state, world, sportId);
    for (const [causeId, weight] of causes) {
      if (weight === 0 || (!ready && causeId !== "boom-bust")) continue;
      const origin = swingOrigin(causeId, state, world, sportId);
      if (!origin) continue;
      // The home region holds a real share of the sport's fans.
      if (
        origin.countryId !== null &&
        (share.get(continentOf(world, origin.countryId) ?? "") ?? 0) < home.minShare
      )
        continue;
      found.push({ ...origin, causeId, sportId, weight });
    }
  }
  const recent = new Set(
    state.swings.told.flatMap((t) =>
      state.quarter - t.quarter < causeCooldownQuarters ? [t.causeId] : [],
    ),
  );
  // A boom that really went bust is the slump to tell: it is rare, and true only for a while.
  const bust = found.filter((c) => c.causeId === "boom-bust");
  if (bust.length > 0) return bust;
  const fresh = found.filter((c) => !recent.has(c.causeId));
  return fresh.length > 0 ? fresh : found;
}

/** The biggest market of a continent drawn by the sport's fans there. */
function drawHome(state: GameState, world: World, rng: Rng, sportId: string): string {
  const regions = [...shares(state, world, sportId)].filter(
    ([, share]) => share >= world.config.swings.home.minShare,
  );
  const region =
    regions[
      weighted(
        rng,
        regions.map(([, share]) => share),
      )
    ]?.[0];
  const { fans } = following(state, sportId);
  let best = -1;
  world.countries.forEach((country, i) => {
    if (region !== undefined && country.continent !== region) return;
    if (best < 0 || (fans[i] ?? 0) > (fans[best] ?? 0)) best = i;
  });
  return world.countries[best]?.id ?? "";
}

export interface SwingStart {
  causeId: SwingCause;
  sportId: string;
  countryId: string;
  star: string | null;
}

/** Starts a boom or slump now; `size` (0–1) places it between the smallest and the largest. */
export function startSwing(
  state: GameState,
  world: World,
  start: SwingStart,
  size: number,
): GameState {
  const { swings } = state;
  const { home, ...config } = world.config.swings;
  const boom = (BOOM_CAUSES as readonly string[]).includes(start.causeId);
  const [low, high] = (boom ? config.boom : config.slump).map(Math.log) as [number, number];
  const average = low + (high - low) * size;
  const atHome =
    shares(state, world, start.sportId).get(continentOf(world, start.countryId) ?? "") ?? 0;
  const away = average / (1 + (home.strength - 1) * atHome);
  const swing: Swing = {
    id: swings.nextId,
    causeId: start.causeId,
    sportId: start.sportId,
    boom,
    countryId: start.countryId,
    startQuarter: state.quarter,
    home: away * home.strength,
    away,
    star: start.star,
    fans: following(state, start.sportId).total,
    elite: elitePlaces(state, start.sportId),
    chasedIn: null,
  };
  return {
    ...state,
    swings: {
      ...swings,
      nextId: swings.nextId + 1,
      running: [...swings.running, swing],
      told: [
        ...swings.told.filter((t) => t.causeId !== start.causeId),
        { causeId: start.causeId, quarter: state.quarter },
      ],
    },
    landmarks: [...state.landmarks, tell(state, world, swing, "start")],
  };
}

const elitePlaces = (state: GameState, sportId: string): string[] =>
  state.elite.places.flatMap((place) => (place.sportId === sportId ? place.countryId : []));

/** How many countries a card names. */
const NAMED = 3;

/** A chapter as it stands now: every number is read from the world. */
function tell(
  state: GameState,
  world: World,
  swing: Swing,
  chapter: SwingFacts["chapter"],
): Landmark {
  const { fans, total } = following(state, swing.sportId);
  const population = (i: number) => world.countries[i]?.population ?? 1;
  const byFans = (ids: readonly string[]) =>
    [...new Set(ids)].sort(
      (a, b) => (fans[indexOf(world, b)] ?? 0) - (fans[indexOf(world, a)] ?? 0),
    );
  const region = continentOf(world, swing.countryId);
  const over = chapter === "over";
  const collapsed = over
    ? byFans(collapsesSince(state, swing.sportId, swing.startQuarter).map((l) => l.countryId))
    : [];
  const elite = elitePlaces(state, swing.sportId);
  return landmarks.swing(state.turn, state.quarter, swing.countryId, {
    swingId: swing.id,
    sportId: swing.sportId,
    causeId: swing.causeId,
    chapter,
    boom: swing.boom,
    since: yearOfQuarter(swing.startQuarter, world.config),
    change: swing.fans > 0 ? total / swing.fans - 1 : 0,
    markets: fans.filter((n, i) => n >= world.config.swings.marketShare * population(i)).length,
    strongest: byFans(
      world.countries.flatMap((country) => (country.continent === region ? country.id : [])),
    ).slice(0, NAMED),
    collapsed: collapsed.slice(0, NAMED),
    collapses: collapsed.length,
    eliteLost: over ? swing.elite.filter((id) => !elite.includes(id)) : [],
    eliteWon: over ? elite.filter((id) => !swing.elite.includes(id)) : [],
    chasedIn: swing.chasedIn,
    star: swing.star,
  });
}

/** The booms and slumps at a turn's end: those over end, the rest move on, one may start. */
export function updateSwings(state: GameState, world: World): GameState {
  const { curve, grudge: held, ...config } = world.config.swings;
  const { swings, quarter } = state;
  const length = swingLength(world.config);
  const rng = restoreRng(swings.rng);
  const found: Landmark[] = [];
  const running: Swing[] = [];
  let last = swings.last;
  const grudges = swings.grudges.filter((g) => g.untilQuarter > quarter);
  for (const swing of swings.running) {
    const elapsed = quarter - swing.startQuarter;
    if (elapsed < length) {
      if (elapsed === curve.buildQuarters) found.push(tell(state, world, swing, "height"));
      running.push(swing);
      continue;
    }
    found.push(tell(state, world, swing, "over"));
    const { sportId, countryId, boom, chasedIn } = swing;
    last = [
      ...last.filter((l) => l.sportId !== sportId),
      {
        sportId,
        countryId,
        boom,
        endQuarter: quarter,
        peakQuarter: swing.startQuarter + curve.buildQuarters,
      },
    ];
    if (chasedIn !== null && held.quarters > 0)
      grudges.push({ sportId, countryId: chasedIn, untilQuarter: quarter + held.quarters });
  }
  let next: GameState = {
    ...state,
    swings: { ...swings, running, last, grudges },
    landmarks: found.length > 0 ? [...state.landmarks, ...found] : state.landmarks,
  };
  const from = (config.fromYear - world.config.calendar.startYear) * QUARTERS_PER_YEAR;
  if (quarter < from || running.length >= config.running) return next;
  // The same rolls every quarter with a place free, whatever the world allows.
  const starts = nextFloat(rng) < config.chancePerQuarter;
  if (starts) {
    const boom = nextFloat(rng) < config.boomShare;
    const candidates = swingCandidates(next, world, boom);
    const sports = [...new Set(candidates.map((c) => c.sportId))];
    const sportId = sports[Math.floor(nextFloat(rng) * sports.length)];
    const causes = candidates.filter((c) => c.sportId === sportId);
    const cause =
      causes[
        weighted(
          rng,
          causes.map((c) => c.weight),
        )
      ];
    if (cause) {
      const { causeId, star } = cause;
      const countryId = cause.countryId ?? drawHome(next, world, rng, cause.sportId);
      const size = nextFloat(rng);
      next = startSwing(next, world, { causeId, sportId: cause.sportId, countryId, star }, size);
    }
  }
  return { ...next, swings: { ...next.swings, rng: saveRng(rng) } };
}

/**
 * Where the player could go after a slumping sport: among their countries with a league, the one where
 * most people follow it. Null with none that follows it enough.
 */
export function chanceCountry(state: GameState, world: World, sportId: string): string | null {
  const { fans } = following(state, sportId);
  const { minRivalShare } = world.config.swings.chance;
  let best = -1;
  state.countries.forEach((country, i) => {
    const people = world.countries[i]?.population ?? 1;
    if (!country.league || (fans[i] ?? 0) < minRivalShare * people) return;
    if (best < 0 || (fans[i] ?? 0) > (fans[best] ?? 0)) best = i;
  });
  return state.countries[best]?.countryId ?? null;
}

/** The player went after a slump: remembered until the sport recovers. */
export function chaseSwing(state: GameState, swingId: number, countryId: string): GameState {
  const running = state.swings.running.map((swing) =>
    swing.id === swingId ? { ...swing, chasedIn: countryId } : swing,
  );
  return { ...state, swings: { ...state.swings, running } };
}

/** What the player sees of a boom or slump between its stories (the standings). */
export interface SwingSnapshot {
  sportId: string;
  boom: boolean;
  countryId: string;
  sinceYear: number;
}

export const swingsSnapshot = (state: GameState, world: World): SwingSnapshot[] =>
  state.swings.running.map(({ sportId, boom, countryId, startQuarter }) => ({
    sportId,
    boom,
    countryId,
    sinceYear: yearOfQuarter(startQuarter, world.config),
  }));

/** The year until which a rival defends a country harder; null when it does not. */
export function grudgeUntil(
  state: GameState,
  world: World,
  countryId: string,
  sportId: string,
): number | null {
  const held = state.swings.grudges.find(
    (g) => g.countryId === countryId && g.sportId === sportId && g.untilQuarter > state.quarter,
  );
  return held ? yearOfQuarter(held.untilQuarter, world.config) : null;
}

/** Every way the swings state is invalid (invariants.ts). */
export function swingProblems(state: GameState, world: World): string[] {
  const { running, last, grudges, nextId } = state.swings;
  const problems: string[] = [];
  const rival = (id: string) => state.sports.some((s) => s.kind === "rival" && s.id === id);
  for (const { sportId, countryId } of [...running, ...last, ...grudges]) {
    if (!rival(sportId)) problems.push(`a boom or slump of "${sportId}", not a rival sport`);
    if (indexOf(world, countryId) < 0) problems.push(`a boom or slump in unknown "${countryId}"`);
  }
  if (new Set(running.map((s) => s.sportId)).size !== running.length)
    problems.push("one sport booms or slumps twice at once");
  for (const swing of running) {
    if (swing.id >= nextId) problems.push(`swing ${swing.id} is not below the next id ${nextId}`);
    if (swing.startQuarter > state.quarter) problems.push(`swing ${swing.id} starts in the future`);
    if (swing.boom !== swing.away > 0 || swing.boom !== swing.home > 0)
      problems.push(`swing ${swing.id} goes the wrong way`);
  }
  return problems;
}
