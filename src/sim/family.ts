import { FAMILY_TOPICS, type FamilyTopic } from "../content";
import { offseasonOpen, QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { namePool } from "./flagship";
import { landmarks } from "./records";
import { createRngState, nextFloat, type Rng, restoreRng } from "./rng";
import type { FamilyHead, FoundingFamily, GameState, Landmark, World } from "./types";

// The founding family (GDD v1.40, tech plan 2.30). A relative who is not in charge has opinions (GDD
// v1.61): they change no number, but going against them decides how the child's story starts. A head's child can have
// a personal story (GDD v1.49, story-turns.ts): one brought into the sport is its next head, one who
// left never is. The founder is named at setup; every `family.generationYears` years, in the offseason, the torch passes to
// an heir drawn from the anchor's name pool (daughters and sons alike) on the family's own random
// stream, with a `familyHandoff` landmark and a card. Each head who hands over (retiring is
// the last head stepping down) enters the Hall of Fame's Family wing, outside the ballot, on a
// plaque of what happened on their watch.

/** Distinguishes the family's random stream from every other. */
const FAMILY_STREAM = 0x2c1b_3c6d;

/** The anchor's pool's women's and men's given names, women first. */
function givenNames(world: World, anchorCountryId: string) {
  const pool = namePool(world, anchorCountryId);
  return { women: pool?.women ?? [], men: pool?.given ?? [] };
}

/** Whether a given name reads as a daughter's in the anchor's pool. */
export function isDaughterName(world: World, anchorCountryId: string, given: string): boolean {
  const { women, men } = givenNames(world, anchorCountryId);
  return women.includes(given) && !men.includes(given);
}

/** A family name as a daughter carries it: the pool's first matching feminine rule. */
export function feminineName(world: World, anchorCountryId: string, name: string): string {
  const rule = (namePool(world, anchorCountryId)?.feminine ?? []).find((r) =>
    name.endsWith(r.from),
  );
  return rule ? name.slice(0, name.length - rule.from.length) + rule.to : name;
}

/**
 * A head's full name in the anchor's naming order. The founder's family name stands as it was
 * written; an heir who is a daughter takes its feminine form.
 */
export function headName(
  world: World,
  anchorCountryId: string,
  family: FoundingFamily,
  index: number,
): string {
  const head = family.heads[index];
  if (!head) return "";
  if (index > 0) return familyMemberName(world, anchorCountryId, family, head);
  return fullName(world, anchorCountryId, head.given, family.name);
}

/** The full name of anyone born into the family. */
export function familyMemberName(
  world: World,
  anchorCountryId: string,
  family: FoundingFamily,
  member: Pick<FamilyHead, "given" | "daughter">,
): string {
  const surname = member.daughter ? feminineName(world, anchorCountryId, family.name) : family.name;
  return fullName(world, anchorCountryId, member.given, surname);
}

function fullName(world: World, anchorCountryId: string, given: string, surname: string): string {
  return namePool(world, anchorCountryId)?.order === "familyFirst"
    ? `${surname} ${given}`
    : `${given} ${surname}`;
}

/** The founder's default from the seed: a daughter or a son of the anchor's pool. */
export function defaultFounder(
  world: World,
  seed: number,
  anchorCountryId: string,
): { founderName: string; familyName: string } {
  const pool = namePool(world, anchorCountryId);
  const rng = restoreRng(createRngState((seed ^ FAMILY_STREAM) >>> 0));
  const { women, men } = givenNames(world, anchorCountryId);
  const given = [...women, ...men];
  const family = pool?.family ?? [];
  return {
    founderName: given[Math.floor(nextFloat(rng) * given.length)] ?? "",
    familyName: family[Math.floor(nextFloat(rng) * family.length)] ?? "",
  };
}

/** The heir of generation `generation` (1 for the founder's): a given name not yet in the family. */
function drawHeir(
  world: World,
  seed: number,
  anchorCountryId: string,
  family: FoundingFamily,
  generation: number,
  left: readonly string[],
): Pick<FamilyHead, "given" | "daughter"> {
  const rng = restoreRng(
    createRngState((seed ^ FAMILY_STREAM ^ Math.imul(generation, 0x9e37_79b9)) >>> 0),
  );
  return drawChild(world, anchorCountryId, family, rng, left);
}

/** A child of the family: a given name none of its heads has had, nor anyone in `left`. */
export function drawChild(
  world: World,
  anchorCountryId: string,
  family: FoundingFamily,
  rng: Rng,
  left: readonly string[] = [],
): Pick<FamilyHead, "given" | "daughter"> {
  const { women, men } = givenNames(world, anchorCountryId);
  const used = new Set([...family.heads.map((h) => h.given), ...left]);
  const open = [
    ...women.map((given) => ({ given, daughter: true })),
    ...men.map((given) => ({ given, daughter: false })),
  ].filter((option) => !used.has(option.given));
  const pick = open[Math.floor(nextFloat(rng) * open.length)];
  return pick ?? { given: men[0] ?? "", daughter: false };
}

/**
 * At End Turn's end: in an offseason generationYears or more after the head took over, the torch
 * passes to an heir, with a `familyHandoff` landmark (its card is `family-handoff`).
 */
export function updateFamily(state: GameState, world: World): GameState {
  const { family } = state.identity;
  const head = family.heads.at(-1);
  if (state.outcome !== null || !head || !offseasonOpen(state)) return state;
  const years = world.config.family.generationYears;
  if (state.quarter - head.tookOver < years * QUARTERS_PER_YEAR) return state;
  const generation = family.heads.length;
  // The child whose story the player was told (GDD v1.49): the next head if brought in.
  const told = [...state.lifeStories.finished, ...state.lifeStories.running].filter(
    (story) => story.kind === "heir" && story.subjectId === generation - 1,
  );
  const raised = told.find((story) => story.choice === "kept")?.facts.child;
  const left = told.flatMap((story) => story.facts.child?.given ?? []);
  const heir =
    raised ?? drawHeir(world, state.seed, state.anchorCountryId, family, generation, left);
  const heads = [
    ...family.heads.slice(0, -1),
    { ...head, handedOver: state.quarter },
    { ...heir, tookOver: state.quarter, handedOver: null },
  ];
  return {
    ...state,
    identity: { ...state.identity, family: { ...family, heads } },
    landmarks: [
      ...state.landmarks,
      landmarks.familyHandoff(state.turn, state.quarter, state.anchorCountryId, generation),
    ],
  };
}

/** Retiring is the last head stepping down (GDD v1.40): their watch ends now. */
export function stepDown(state: GameState): GameState {
  const { family } = state.identity;
  const head = family.heads.at(-1);
  if (!head || head.handedOver !== null) return state;
  const heads = [...family.heads.slice(0, -1), { ...head, handedOver: state.quarter }];
  return { ...state, identity: { ...state.identity, family: { ...family, heads } } };
}

/** A fixed draw from the family's stream: the same for a seed, a head and a use. */
function familyRoll(state: Pick<GameState, "seed">, generation: number, use: number): Rng {
  const salt = Math.imul(generation + 1, 0x5bd1_e995) ^ Math.imul(use, 0x1b87_3593);
  return restoreRng(createRngState((state.seed ^ FAMILY_STREAM ^ salt) >>> 0));
}

/** The relative who is not in charge and says so (GDD v1.61). */
export interface FamilyElder {
  name: string;
  /** The founder's mother or father, the founder retired, or a later head retired. */
  tie: "mother" | "father" | "founder" | "before";
  cares: readonly FamilyTopic[];
}

/**
 * Who speaks up under the current head: the founder's mother or father first, then always the head
 * before. What they care about comes from the seed; nothing of it is saved.
 */
export function familyElder(state: GameState, world: World): FamilyElder {
  const { family } = state.identity;
  const generation = family.heads.length - 1;
  const rng = familyRoll(state, generation, 1);
  const open = [...FAMILY_TOPICS];
  const cares: FamilyTopic[] = [];
  while (cares.length < world.config.family.cares && open.length > 0)
    cares.push(...open.splice(Math.floor(nextFloat(rng) * open.length), 1));
  if (generation > 0)
    return {
      name: headName(world, state.anchorCountryId, family, generation - 1),
      tie: generation === 1 ? "founder" : "before",
      cares,
    };
  const parent = drawChild(world, state.anchorCountryId, family, rng);
  return {
    name: familyMemberName(world, state.anchorCountryId, family, parent),
    tie: parent.daughter ? "mother" : "father",
    cares,
  };
}

/** One time the player went against the family. */
export interface FamilyGrievance {
  topic: FamilyTopic;
  quarter: number;
}

/** What a recorded fact goes against, if anything. */
function grievanceOf(state: GameState, landmark: Landmark): FamilyTopic | null {
  switch (landmark.kind) {
    case "ruleAmended":
      return "rules";
    case "clubMoved":
      return "grounds";
    case "seatMoved":
      return landmark.reason === "moved" && landmark.countryId !== state.anchorCountryId
        ? "home"
        : null;
    case "ticketsSet":
      return landmark.demoted > 0 ? "prices" : null;
    case "seasonLost":
      return "players";
    case "championshipCalledOff":
      return "championship";
    default:
      return null;
  }
}

/**
 * The times the player went against what the relative cares about since the head took over, oldest
 * first: read from the records, and one a year at most.
 */
export function familyGrievances(state: GameState, world: World): FamilyGrievance[] {
  const since = state.identity.family.heads.at(-1)?.tookOver ?? 0;
  const { cares } = familyElder(state, world);
  const all: FamilyGrievance[] = [];
  for (const landmark of state.landmarks) {
    if (landmark.quarter < since) continue;
    const topic = grievanceOf(state, landmark);
    if (topic) all.push({ topic, quarter: landmark.quarter });
  }
  // The old ground torn down is an answer to its own question (GDD v1.60).
  const { running, finished } = state.traditionStories;
  for (const story of [...finished, ...running])
    if (story.ask === "ground" && story.answer === "build" && story.quarter >= since)
      all.push({ topic: "grounds", quarter: story.quarter });
  const years = new Set<number>();
  return all
    .filter(({ topic }) => cares.includes(topic))
    .sort((a, b) => a.quarter - b.quarter)
    .filter(({ quarter }) => {
      const year = Math.floor(quarter / QUARTERS_PER_YEAR);
      if (years.has(year)) return false;
      years.add(year);
      return true;
    });
}

/** Whether the head's child has heard too often that nobody listens (GDD v1.61). */
export function childIsDistant(state: GameState, world: World): boolean {
  return familyGrievances(state, world).length >= world.config.lifeStories.heir.distantAfter;
}

/** Quarters after the handoff from which the child's story may start: later by the seed. */
export function childFrom(state: GameState, world: World): number {
  const { childAfterQuarters, childSpreadQuarters } = world.config.lifeStories.heir;
  const rng = familyRoll(state, state.identity.family.heads.length - 1, 2);
  return childAfterQuarters + Math.floor(nextFloat(rng) * (childSpreadQuarters + 1));
}

/** The family's opinions as the UI shows them. */
export interface FamilyViewSnapshot {
  elder: FamilyElder;
  against: { topic: FamilyTopic; year: number }[];
  /** What was gone against this year: they say nothing more until the next. */
  againstNow: FamilyTopic | null;
  /** From how many times the child is distant. */
  distantAfter: number;
  /** Which of their lines they use: another each year. */
  line: number;
}

export function familyViewSnapshot(state: GameState, world: World): FamilyViewSnapshot {
  const against = familyGrievances(state, world);
  const year = Math.floor(state.quarter / QUARTERS_PER_YEAR);
  const now = against.find(({ quarter }) => Math.floor(quarter / QUARTERS_PER_YEAR) === year);
  return {
    elder: familyElder(state, world),
    against: against.map(({ topic, quarter }) => ({
      topic,
      year: yearOfQuarter(quarter, world.config),
    })),
    againstNow: now?.topic ?? null,
    distantAfter: world.config.lifeStories.heir.distantAfter,
    line: year,
  };
}

/** What happened on a head's watch, read from the landmarks of their tenure. */
export interface FamilyWatch {
  /** PP tiers reached. */
  tiers: number[];
  /** Leagues formed abroad. */
  leaguesAbroad: number;
  /** Times the sport became, and stopped being, the world's #1. */
  rankOneTaken: number;
  rankOneLost: number;
  championshipFounded: boolean;
  won: boolean;
}

export interface FamilyHeadSnapshot {
  name: string;
  daughter: boolean;
  /** The quarter they took over (the handoff card's quarter). */
  tookOver: number;
  fromYear: number;
  /** Null while they lead. */
  toYear: number | null;
  /** In the Hall's Family wing once they hand over. */
  inducted: boolean;
  watch: FamilyWatch;
}

function watchOf(
  all: readonly Landmark[],
  anchorCountryId: string,
  from: number,
  to: number | null,
): FamilyWatch {
  const during = all.filter((l) => l.quarter >= from && (to === null || l.quarter < to));
  return {
    tiers: during.flatMap((l) => (l.kind === "ppTierUp" ? [l.to] : [])),
    leaguesAbroad: during.filter(
      (l) => l.kind === "leagueFormed" && l.countryId !== anchorCountryId,
    ).length,
    rankOneTaken: during.filter((l) => l.kind === "rankOneTaken").length,
    rankOneLost: during.filter((l) => l.kind === "rankOneLost").length,
    championshipFounded: during.some((l) => l.kind === "championshipFounded"),
    won: during.some((l) => l.kind === "won"),
  };
}

/** The family as the UI shows it: every head, the founder first, with their watch. */
export function familySnapshot(state: GameState, world: World): FamilyHeadSnapshot[] {
  const { family } = state.identity;
  const year = (quarter: number) => yearOfQuarter(quarter, world.config);
  return family.heads.map((head, index) => ({
    name: headName(world, state.anchorCountryId, family, index),
    daughter: head.daughter,
    tookOver: head.tookOver,
    fromYear: year(head.tookOver),
    toYear: head.handedOver === null ? null : year(head.handedOver),
    inducted: head.handedOver !== null,
    watch: watchOf(state.landmarks, state.anchorCountryId, head.tookOver, head.handedOver),
  }));
}
