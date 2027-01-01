import { genomeSchema, IDENTITY_AXES, RULE_AXES } from "../content";
import { agreementProblems } from "./agreement";
import { budgetProblems } from "./budget";
import { QUARTERS_PER_YEAR } from "./calendar";
import { cultureProblems } from "./culture";
import { dealProblems } from "./deals";
import { eliteProblems } from "./elite";
import { eventProblems } from "./events";
import { fanVoiceProblems } from "./fan-voices";
import { flagshipProblems } from "./flagship";
import { forkOf } from "./growth";
import { hallProblems } from "./hall-of-fame";
import { identityStateProblems } from "./identity";
import { legacyProblems } from "./legacy";
import { lifeStoryProblems } from "./life-stories";
import { answerProblems } from "./reversal-answers";
import { reversalsProblems } from "./reversals";
import { rivalLeagueProblems } from "./rival-leagues";
import { rivalStarProblems } from "./rival-stars";
import { rivalTraditionProblems } from "./rival-traditions";
import { driftSteps, rulesProblems } from "./rules";
import { standoutProblems } from "./standouts";
import { starStoryProblems } from "./star-stories";
import { swingProblems } from "./swings";
import { traditionStoryProblems } from "./tradition-stories";
import {
  ESCALATION_LEVELS,
  type GameState,
  HEALTH_LEVELS,
  LEAGUE_TIERS,
  OTHER_SPORT_ID,
  PLAYER_SPORT_ID,
  type World,
} from "./types";
import { championshipProblems } from "./world-championship";

/** Returns every way `state` is invalid for `world`. An empty list means the state is valid. */
export function checkInvariants(state: GameState, world: World): string[] {
  return invariantsOf(state, world);
}

export function invariantsOf(state: GameState, world: World): string[] {
  const problems: string[] = [
    ...eventProblems(state, world),
    ...flagshipProblems(state, world),
    ...dealProblems(state, world),
    ...identityStateProblems(state, world),
    ...rulesProblems(state),
    ...cultureProblems(state, world),
    ...hallProblems(state),
    ...standoutProblems(state, world),
    ...championshipProblems(state, world),
    ...legacyProblems(state),
    ...agreementProblems(state, world),
    ...reversalsProblems(state, world),
    ...swingProblems(state, world),
    ...answerProblems(state, world),
    ...lifeStoryProblems(state, world),
    ...starStoryProblems(state),
    ...traditionStoryProblems(state),
    ...fanVoiceProblems(state, world),
  ];

  if (!Number.isInteger(state.turn) || state.turn < 1)
    problems.push(`turn ${state.turn} is invalid`);
  if (!Number.isInteger(state.quarter) || state.quarter < 0) {
    problems.push(`quarter ${state.quarter} is invalid`);
  }
  // The growth tracks (GDD v1.44): dials add up to 100, investment is never negative, and a
  // waiting fork is the track's next level.
  const tracks = Object.entries(state.growth);
  if (tracks.reduce((sum, [, track]) => sum + track.dial, 0) !== 100)
    problems.push("the growth dials do not add up to 100");
  for (const [name, track] of tracks) {
    if (
      ![track.units, track.efficiency, track.sinceLevel].every((n) => Number.isFinite(n) && n >= 0)
    )
      problems.push(`growth track ${name} has invalid investment`);
    if (track.waiting !== null && !world.growthTree.forks.some((f) => f.id === track.waiting))
      problems.push(`growth track ${name} waits on an unknown fork "${track.waiting}"`);
  }
  const fund = state.federation.cash;
  if (!Number.isFinite(fund) || fund < 0) problems.push(`federation cash ${fund} is invalid`);
  problems.push(...budgetProblems(state, world), ...eliteProblems(state, world));
  const { resentment } = state;
  if (!(resentment.value >= 0 && resentment.value <= 1))
    problems.push(`anchor resentment ${resentment.value} is outside 0–1`);
  if (resentment.tendedQuarter > state.quarter)
    problems.push(`anchor last tended at quarter ${resentment.tendedQuarter}, in the future`);
  const tier = world.config.ppTiers.find((entry) => entry.tier === state.ppTier);
  if (!tier) problems.push(`ppTier ${state.ppTier} is not in the tier table`);
  const anchorIndex = world.countries.findIndex((country) => country.id === state.anchorCountryId);
  if (anchorIndex < 0) {
    problems.push(`anchor "${state.anchorCountryId}" is not a known country`);
  }

  const genome = genomeSchema.safeParse(state.genome);
  if (!genome.success) {
    for (const issue of genome.error.issues) {
      problems.push(`genome ${issue.path.join(".")}: ${issue.message}`);
    }
  }

  const track = state.tierTrack;
  if (track.peakTier < state.ppTier) {
    problems.push(`peak tier ${track.peakTier} is below the current tier ${state.ppTier}`);
  }
  if (track.pendingTierUp && track.pendingTierUp.tier !== state.ppTier + 1) {
    problems.push(`pending tier-up to ${track.pendingTierUp.tier} is not the next tier`);
  }
  if (tier && state.focus.length !== tier.focusSlots + track.slotsToDrop) {
    problems.push(
      `${state.focus.length} focus slot(s) but tier ${tier.tier} has ${tier.focusSlots} plus ${track.slotsToDrop} to drop`,
    );
  }
  const focused = new Set<string>();
  state.focus.forEach((countryId, slot) => {
    if (countryId === null) return;
    if (!world.countries.some((country) => country.id === countryId)) {
      problems.push(`focus slot ${slot} points at unknown country "${countryId}"`);
    }
    if (focused.has(countryId)) problems.push(`"${countryId}" holds more than one focus slot`);
    focused.add(countryId);
  });

  // Growth tree: known nodes, owned once, prerequisites owned first, at most one side of a fork.
  const nodeIds = new Set(world.growthTree.nodes.map((node) => node.id));
  const ownedSoFar = new Set<string>();
  for (const nodeId of state.growthNodes) {
    const node = world.growthTree.nodes.find((candidate) => candidate.id === nodeId);
    if (!nodeIds.has(nodeId) || !node) {
      problems.push(`growth node "${nodeId}" is not in the growth tree`);
      continue;
    }
    if (ownedSoFar.has(nodeId)) problems.push(`growth node "${nodeId}" is owned more than once`);
    for (const required of node.requires) {
      if (!ownedSoFar.has(required)) {
        problems.push(`growth node "${nodeId}" was bought before its prerequisite "${required}"`);
      }
    }
    if (node.requiresAny.length > 0 && !node.requiresAny.some((id) => ownedSoFar.has(id)))
      problems.push(`growth node "${nodeId}" was bought before a side of the fork before it`);
    const fork = forkOf(world, nodeId);
    const sibling = fork?.nodes.find((id) => id !== nodeId && ownedSoFar.has(id));
    if (fork && sibling !== undefined) {
      problems.push(`growth nodes "${sibling}" and "${nodeId}" are both owned in fork ${fork.id}`);
    }
    ownedSoFar.add(nodeId);
  }

  const expectedSports = [
    PLAYER_SPORT_ID,
    ...world.rivals.map((rival) => rival.id),
    OTHER_SPORT_ID,
  ];
  const actualSports = state.sports.map((sport) => sport.id);
  if (actualSports.join("|") !== expectedSports.join("|")) {
    problems.push(`sports [${actualSports}] do not match content [${expectedSports}]`);
  }
  state.sports.forEach((sport, index) => {
    const expectedKind =
      index === 0 ? "player" : index === expectedSports.length - 1 ? "other" : "rival";
    if (sport.kind !== expectedKind) problems.push(`sport "${sport.id}" should be ${expectedKind}`);
  });

  const rivalIds = world.rivals.map((rival) => rival.id);
  const stateRivalIds = state.rivals.map((rival) => rival.sportId);
  if (stateRivalIds.join("|") !== rivalIds.join("|")) {
    problems.push(`rivals [${stateRivalIds}] do not match content [${rivalIds}]`);
  }
  state.rivals.forEach((rival, i) => {
    const where = `rival "${rival.sportId}"`;
    const parsed = genomeSchema.safeParse(rival.genome);
    if (!parsed.success) {
      problems.push(`${where}: invalid genome`);
    } else {
      // Rule copying changes rule traits only; identity traits keep a sport recognizable.
      const content = world.rivals[i]?.genome;
      for (const axis of IDENTITY_AXES) {
        if (content && rival.genome[axis] !== content[axis]) {
          problems.push(`${where}: identity trait ${axis} changed`);
        }
      }
      // Rule-copying guardrails (GDD v1.47 topic 3.0): locked traits kept, every trait within
      // maxSteps of the real rule, at most maxTraitsChanged traits away from it.
      if (content) {
        const copying = world.config.rivalAI.countermoves.ruleCopying;
        const locked = copying.locked[rival.sportId] ?? [];
        let changed = 0;
        for (const axis of RULE_AXES) {
          if (rival.genome[axis] === content[axis]) continue;
          changed += 1;
          if (locked.includes(axis)) problems.push(`${where}: locked trait ${axis} changed`);
          if (driftSteps(axis, content[axis], rival.genome[axis], world) > copying.maxSteps)
            problems.push(`${where}: ${axis} moved more than ${copying.maxSteps} step(s)`);
        }
        if (changed > copying.maxTraitsChanged)
          problems.push(
            `${where}: ${changed} rule traits changed (at most ${copying.maxTraitsChanged})`,
          );
      }
      // A rival that never copies rules (combat sports, GDD v1.45 topic 5) keeps its whole genome.
      if (content && world.rivals[i]?.copiesRules === false) {
        for (const [axis, option] of Object.entries(content)) {
          if (rival.genome[axis as keyof typeof content] !== option) {
            problems.push(`${where}: never copies rules, but ${axis} changed`);
          }
        }
      }
    }
    for (const field of ["budget", "budgetSpent"] as const) {
      if (!Number.isFinite(rival[field]) || rival[field] < 0) {
        problems.push(`${where}: ${field} ${rival[field]} is invalid`);
      }
    }
  });

  if (state.countries.length !== world.countries.length) {
    problems.push(
      `state has ${state.countries.length} countries but content has ${world.countries.length}`,
    );
  }
  state.countries.forEach((countryState, index) => {
    const country = world.countries[index];
    if (!country || country.id !== countryState.countryId) {
      problems.push(`country #${index} "${countryState.countryId}" does not match content`);
      return;
    }
    if (countryState.fans.length !== state.sports.length) {
      problems.push(`${country.id}: has fans for ${countryState.fans.length} sports`);
    }
    let hardcore = 0;
    countryState.fans.forEach((fans, sportIndex) => {
      const where = `${country.id}/${fans.sportId}`;
      if (fans.sportId !== state.sports[sportIndex]?.id) problems.push(`${where}: out of order`);
      for (const bucket of ["casual", "hardcore"] as const) {
        const value = fans[bucket];
        if (!Number.isSafeInteger(value) || value < 0) {
          problems.push(`${where}: ${bucket} ${value} is not a non-negative whole number`);
        }
      }
      if (fans.casual + fans.hardcore > country.population) {
        problems.push(`${where}: casual + hardcore exceeds population`);
      }
      hardcore += fans.hardcore;
    });
    if (hardcore > country.population) {
      problems.push(`${country.id}: hardcore fans across sports exceed population`);
    }

    const league = countryState.league;
    if (league) {
      if (!LEAGUE_TIERS.includes(league.tier)) problems.push(`${country.id}: bad league tier`);
      if (!HEALTH_LEVELS.includes(league.health)) problems.push(`${country.id}: bad league health`);
      if (!Number.isFinite(league.cash)) problems.push(`${country.id}: league cash is not finite`);
      const { level, building } = league.venue;
      if (!Number.isInteger(level) || level < 1 || level > 5) {
        problems.push(`${country.id}: bad venue level`);
      }
      if (building && building.level !== level + 1) {
        problems.push(`${country.id}: a venue build skips a level`);
      }
      if (league.formedQuarter > state.quarter) {
        problems.push(`${country.id}: league formed in the future`);
      }
    }
    // Before the win an anchor collapse ends the campaign; after it the anchor may lose its league.
    if (index === anchorIndex && state.outcome === null && state.win.won === null && !league) {
      problems.push(`the anchor has no league but the campaign has not ended`);
    }

    const fronts = countryState.defense.map((front) => front.sportId);
    if (fronts.join("|") !== rivalIds.join("|")) {
      problems.push(`${country.id}: defense fronts [${fronts}] do not match rivals [${rivalIds}]`);
    }
    for (const front of countryState.defense) {
      const where = `${country.id}/${front.sportId}`;
      if (!ESCALATION_LEVELS.includes(front.level)) problems.push(`${where}: bad escalation level`);
      if (!Number.isFinite(front.pressure) || front.pressure < 0) {
        problems.push(`${where}: pressure ${front.pressure} is invalid`);
      }
    }
    const contested = new Set<string>();
    for (const front of countryState.contests) {
      const where = `${country.id}/${front.sportId} against ${front.targetId}`;
      if (!rivalIds.includes(front.sportId) || !rivalIds.includes(front.targetId))
        problems.push(`${where}: a contest front must be between two rivals`);
      if (front.sportId === front.targetId) problems.push(`${where}: a rival against itself`);
      if (contested.has(`${front.sportId}|${front.targetId}`)) problems.push(`${where}: twice`);
      contested.add(`${front.sportId}|${front.targetId}`);
      if (!ESCALATION_LEVELS.includes(front.level)) problems.push(`${where}: bad escalation level`);
      if (!Number.isFinite(front.pressure) || front.pressure < 0) {
        problems.push(`${where}: pressure ${front.pressure} is invalid`);
      }
    }
    const inEffect = new Set<string>();
    for (const move of countryState.countermoves) {
      const where = `${country.id}: ${move.kind} by "${move.sportId}"`;
      if (!rivalIds.includes(move.sportId)) problems.push(`${where}: not a rival`);
      if (
        move.targetId !== undefined &&
        (!rivalIds.includes(move.targetId) || move.targetId === move.sportId)
      )
        problems.push(`${where}: target "${move.targetId}" is not another rival`);
      if (
        move.targetId !== undefined &&
        !["reclaim", "mediaBlitz", "youthPrograms"].includes(move.kind)
      )
        problems.push(`${where}: only reclaim, media blitz and youth programs aim at a rival`);
      if (move.endQuarter <= state.quarter) {
        problems.push(`${where} ended at quarter ${move.endQuarter} but is still in effect`);
      }
      // A rival's own boosts are per rival; a block on the player is never doubled up.
      const key =
        move.kind === "broadcastDeal" || move.kind === "sponsorLockout"
          ? move.kind
          : `${move.kind}/${move.sportId}`;
      if (inEffect.has(key)) problems.push(`${where}: already in effect there`);
      inEffect.add(key);
    }
  });

  problems.push(...rivalLeagueProblems(state, world));
  problems.push(...rivalStarProblems(state, world));
  problems.push(...rivalTraditionProblems(state, world));
  if (state.win.turnsHeld > 0 && !state.win.atTop) {
    problems.push(`the win hold is ${state.win.turnsHeld} turn(s) but the sport is not #1`);
  }
  const won = state.win.won;
  if (won !== null && (won.turn >= state.turn || won.quarter > state.quarter)) {
    problems.push(`the win is dated turn ${won.turn}, quarter ${won.quarter}, in the future`);
  }
  if (won !== null && state.outcome?.kind === "anchorCollapse") {
    problems.push(
      "the campaign ended after the win, but winning makes an anchor collapse survivable",
    );
  }
  if (won === null && state.outcome?.kind === "retired") {
    problems.push("the player retired before the win");
  }
  if (state.outcome !== null && state.outcome.countryId !== state.anchorCountryId) {
    problems.push(`the campaign ended on "${state.outcome.countryId}", which is not the anchor`);
  }
  // Yearly snapshots run consecutively up to the last completed year. A campaign migrated from an
  // older save may lack the years before history was recorded, but never has gaps or extras.
  const fullYears = Math.floor(state.quarter / QUARTERS_PER_YEAR);
  if (state.yearly.length > fullYears) {
    problems.push(`${state.yearly.length} yearly snapshots after ${fullYears} full year(s)`);
  }
  const lastFullYear = world.config.calendar.startYear + fullYears - 1;
  state.yearly.forEach((snapshot, i) => {
    const expectedYear = lastFullYear - (state.yearly.length - 1 - i);
    if (snapshot.year !== expectedYear) {
      problems.push(`yearly snapshot ${i} is for ${snapshot.year}, expected ${expectedYear}`);
    }
  });
  const fansPerYear = state.countries.length * state.sports.length * 2;
  state.yearly.forEach((snapshot, i) => {
    if (snapshot.fans.length !== fansPerYear) {
      problems.push(`yearly snapshot ${i} has ${snapshot.fans.length} values, not ${fansPerYear}`);
    }
  });

  return problems;
}
