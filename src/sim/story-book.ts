import type { AxisId, BookEventKind } from "../content";
import { yearOfQuarter } from "./calendar";
import { headName } from "./family";
import { allStories } from "./life-stories";
import {
  type GameState,
  type LegacyGoalId,
  PLAYER_INDEX,
  PLAYER_SPORT_ID,
  type World,
} from "./types";

// The book of the sport (GDD v1.63, build plan 2.55): the Your Sport page's story, cut into chapters.
// Presentation only, read from the landmarks and never saved. Each year is decided on what had
// happened by then, so a turning point once in the book does not leave it as the campaign goes on.

/** What an event names; each kind sets what it needs. */
export interface BookFacts {
  countryId?: string;
  hostId?: string;
  clubId?: number;
  playerId?: number;
  traditionId?: number;
  storyId?: number;
  /** The rival sports passed in the year, or the one that took something. */
  sportIds?: string[];
  causeId?: string;
  goalId?: LegacyGoalId;
  axis?: AxisId;
  /** An amended rule's options, or the heads of a family handover. */
  from?: string;
  to?: string;
  /** Titles in a row, fans at stake, or famous grounds lost. */
  count?: number;
  /** The years a run of titles covers. */
  fromYear?: number;
  toYear?: number;
}

export interface BookEvent {
  kind: BookEventKind;
  year: number;
  quarter: number;
  /** A loss: told in red. */
  bad: boolean;
  /** Who led the sport then. */
  head: string;
  facts: BookFacts;
}

export interface BookChapter {
  fromYear: number;
  /** The last year it covers: this year for the chapter being lived. */
  toYear: number;
  current: boolean;
  /** What began it, and names it. */
  opener: BookEvent;
  /** Every event in it, the opener included, oldest first. */
  events: BookEvent[];
  /** What the family's note is about: the chapter's first loss, else what began it. */
  note: BookEvent;
  /** World fans as it began (null for the first chapter) and as it ended. */
  fansFrom: number | null;
  fansTo: number;
  leagues: number;
  /** The flagship's champions, by season. */
  champions: { season: number; clubId: number }[];
}

export interface StoryBookSnapshot {
  chapters: BookChapter[];
}

interface Candidate extends BookEvent {
  /** Not the first of its kind: it must be bigger than the last one told, and waits for room. */
  repeat: boolean;
}

/** Everything that could be in the book, oldest first. */
function candidates(state: GameState, world: World): Candidate[] {
  const { config } = world;
  const { storyBook } = config;
  const year = (quarter: number) => yearOfQuarter(quarter, config);
  const { family } = state.identity;
  const name = (index: number) => headName(world, state.anchorCountryId, family, index);
  const headAt = (quarter: number) =>
    name(Math.max(0, family.heads.filter((head) => head.tookOver <= quarter).length - 1));
  const found: Candidate[] = [];
  const seen = new Set<BookEventKind>();
  const add = (
    kind: BookEventKind,
    quarter: number,
    facts: BookFacts,
    { bad = false, at = year(quarter) }: { bad?: boolean; at?: number } = {},
  ) => {
    found.push({
      kind,
      year: at,
      quarter,
      bad,
      head: headAt(quarter),
      facts,
      repeat: seen.has(kind),
    });
    seen.add(kind);
  };
  /** The first of a kind, and only that. */
  const once = (...args: Parameters<typeof add>) => {
    if (!seen.has(args[0])) add(...args);
  };
  /** The first, then only one `bigger` times the size of the last. */
  const sizes = new Map<BookEventKind, number>();
  const bigger = (size: number, ...args: Parameters<typeof add>) => {
    const last = sizes.get(args[0]);
    if (last !== undefined && size < last * storyBook.bigger) return;
    sizes.set(args[0], size);
    add(...args);
  };

  add("founded", 0, { countryId: state.anchorCountryId, to: name(0) });
  const titles: { clubId: number; year: number; quarter: number }[] = [];
  let record = storyBook.streak - 1;
  let run = 0;
  let tookFirst = 0;
  const passed = new Map<number, string[]>();
  for (const l of state.landmarks) {
    switch (l.kind) {
      case "seasonChampion": {
        once("firstChampion", l.quarter, { clubId: l.clubId });
        run = titles.at(-1)?.clubId === l.clubId ? run + 1 : 1;
        titles.push({ clubId: l.clubId, year: year(l.quarter), quarter: l.quarter });
        // A run is told in the year it beats every run before it, and counts up while it lasts.
        if (run > record) {
          const first = titles[titles.length - run];
          const told = found.filter((event) => event.kind === "titleRun").at(-1);
          const fromYear = first?.year ?? year(l.quarter);
          if (told && told.facts.fromYear === fromYear) {
            told.facts.count = run;
            told.facts.toYear = year(l.quarter);
          } else
            add("titleRun", l.quarter, {
              clubId: l.clubId,
              count: run,
              fromYear,
              toYear: year(l.quarter),
            });
          record = run;
        }
        break;
      }
      case "leagueFormed":
        if (l.countryId !== state.anchorCountryId)
          once("firstAbroad", l.quarter, { countryId: l.countryId });
        break;
      case "leaguePromoted":
        if (l.to === "professional")
          once("firstProfessional", l.quarter, { countryId: l.countryId });
        break;
      case "firstStar":
        once("firstStar", l.quarter, { playerId: l.playerId, clubId: l.clubId });
        break;
      case "hallOfFameClass": {
        // The class's best known, if anyone came before them: more titles than every earlier one.
        const best = state.hallOfFame.inductees
          .filter((inductee) => inductee.quarter === l.quarter)
          .sort((a, b) => b.facts.titles - a.facts.titles || b.facts.scores - a.facts.scores)[0];
        if (best)
          bigger(Math.max(1, best.facts.titles), "hallOfFame", l.quarter, {
            playerId: best.playerId,
            countryId: best.countryId,
          });
        break;
      }
      case "traditionBorn":
        if (l.type === "invincibles" || l.type === "curse" || l.type === "chant") {
          const tradition = state.culture.traditions.find(({ id }) => id === l.traditionId);
          once(
            l.type === "invincibles" ? "unbeaten" : l.type,
            l.quarter,
            { traditionId: l.traditionId, clubId: tradition?.clubIds[0] },
            { bad: l.type === "curse" },
          );
        }
        break;
      case "sportPassed":
        if (l.sportId === PLAYER_SPORT_ID) {
          const known = [...passed.values()].flat();
          if (!known.includes(l.passedId)) {
            const together = passed.get(l.year);
            if (together) together.push(l.passedId);
            else {
              const sportIds = [l.passedId];
              passed.set(l.year, sportIds);
              add("passed", l.quarter, { sportIds }, { at: l.year });
            }
          }
        }
        break;
      case "rankOneTaken":
        once("rankOneTaken", l.quarter, {});
        tookFirst = l.quarter;
        break;
      case "rankOneLost":
        bigger(
          Math.max(1, l.quarter - tookFirst),
          "rankOneLost",
          l.quarter,
          { sportIds: [l.sportId] },
          { bad: true },
        );
        break;
      case "won":
        once("won", l.quarter, {});
        break;
      case "championshipFounded":
        once("championshipFounded", l.quarter, {});
        break;
      case "championshipPlayed":
        if (l.countryId === state.anchorCountryId)
          once("homeChampions", l.quarter, { countryId: l.countryId, hostId: l.hostId });
        else if (!seen.has("homeChampions"))
          once("firstWorldChampions", l.quarter, { countryId: l.countryId, hostId: l.hostId });
        break;
      case "familyHandoff":
        add("familyHandoff", l.quarter, {
          from: name(l.generation - 1),
          to: name(l.generation),
        });
        break;
      case "seatMoved":
        if (l.reason === "moved") once("seatMoved", l.quarter, { countryId: l.countryId });
        break;
      case "ruleAmended":
        bigger(Math.max(1, l.demoted), "ruleChanged", l.quarter, {
          axis: l.axis,
          from: l.from,
          to: l.to,
        });
        break;
      case "reversalStarted":
        bigger(
          Math.max(1, l.atStake),
          "reversal",
          l.quarter,
          {
            countryId: l.countryId,
            count: l.atStake,
            causeId: l.causeId,
            sportIds: l.sportId ? [l.sportId] : [],
          },
          { bad: true },
        );
        break;
      case "venueOpened":
        if (l.modernized) {
          const lost = state.landmarks.filter(
            (other) =>
              other.kind === "traditionLost" &&
              other.type === "venue" &&
              other.quarter === l.quarter,
          ).length;
          if (lost > 0) once("groundsLost", l.quarter, { count: lost }, { bad: true });
        }
        break;
      case "eliteWon":
        once("eliteWon", l.quarter, { countryId: l.countryId });
        break;
      case "eliteLost":
        once("eliteLost", l.quarter, { countryId: l.countryId }, { bad: true });
        break;
      case "seasonLost":
        once("seasonLost", l.quarter, {}, { bad: true });
        break;
      case "championshipCalledOff":
        once("calledOff", l.quarter, {}, { bad: true });
        break;
      case "lifeStory":
        if (l.chapter === "return") {
          const story = allStories(state).find(({ id }) => id === l.storyId);
          if (story)
            add(
              "personReturned",
              l.quarter,
              { storyId: l.storyId, countryId: l.countryId },
              { bad: story.choice === "passed" },
            );
        }
        break;
      case "legacyGoal":
        if (l.goalId === "everyMarket") once("everyCountry", l.quarter, {});
        // The birthplace's world title is told when it is won.
        else if (l.goalId !== "anchorChampion") add("legacyGoal", l.quarter, { goalId: l.goalId });
        break;
      case "birthplaceOutlived":
      case "anchorCollapse":
        once(l.kind, l.quarter, { countryId: l.countryId }, { bad: true });
        break;
    }
  }
  if (state.outcome?.kind === "retired")
    add("retired", state.outcome.quarter, { from: name(family.heads.length - 1) });
  return found;
}

/**
 * The turning points: each year's weightiest, at most `perYear`. A first comes in by itself; a
 * repeat only after `repeatYears` with nothing told, and a small kind only after `spacingYears`.
 */
function turningPoints(state: GameState, world: World): BookEvent[] {
  const { storyBook } = world.config;
  const weight = (event: Candidate) => storyBook.weight.indexOf(event.kind);
  const byYear = new Map<number, Candidate[]>();
  for (const event of candidates(state, world))
    byYear.set(event.year, [...(byYear.get(event.year) ?? []), event]);
  const told: BookEvent[] = [];
  for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
    const ranked = (byYear.get(year) ?? []).sort((a, b) => weight(a) - weight(b));
    const major = ranked.filter((event) => !event.repeat && !storyBook.small.includes(event.kind));
    const last = told.at(-1)?.year ?? Number.NEGATIVE_INFINITY;
    const quiet = year - last;
    const waiting = ranked.filter(
      (event) =>
        quiet >=
        (storyBook.small.includes(event.kind) ? storyBook.spacingYears : storyBook.repeatYears),
    );
    const chosen = major.length > 0 ? major.slice(0, storyBook.perYear) : waiting.slice(0, 1);
    for (const { repeat: _, ...event } of chosen.sort((a, b) => a.quarter - b.quarter))
      told.push(event);
  }
  return told;
}

export function storyBookSnapshot(state: GameState, world: World): StoryBookSnapshot {
  const { storyBook } = world.config;
  const events = turningPoints(state, world);
  const openers: BookEvent[] = [];
  for (const event of events) {
    const last = openers.at(-1);
    const length = last ? event.year - last.year : Number.POSITIVE_INFINITY;
    if (
      !last ||
      (length >= storyBook.chapterYears && storyBook.opens.includes(event.kind)) ||
      (length >= storyBook.longChapterYears && storyBook.opensLong.includes(event.kind))
    )
      openers.push(event);
  }
  const now = yearOfQuarter(state.outcome?.quarter ?? state.quarter, world.config);
  const stride = state.sports.length * 2;
  const fansNow = state.countries.reduce((sum, { fans }) => {
    const own = fans[PLAYER_INDEX];
    return sum + (own?.casual ?? 0) + (own?.hardcore ?? 0);
  }, 0);
  const fansAt = (year: number) => {
    const record = state.yearly.find((entry) => entry.year === year);
    if (!record) return null;
    let fans = 0;
    for (let i = PLAYER_INDEX * 2; i < record.fans.length; i += stride)
      fans += (record.fans[i] ?? 0) + (record.fans[i + 1] ?? 0);
    return fans;
  };
  const leaguesAt = (year: number) => {
    const open = new Set<string>();
    for (const l of state.landmarks) {
      if (yearOfQuarter(l.quarter, world.config) > year) break;
      if (l.kind === "leagueFormed") open.add(l.countryId);
      else if (
        l.kind === "leagueFolded" ||
        l.kind === "anchorCollapse" ||
        l.kind === "birthplaceOutlived"
      )
        open.delete(l.countryId);
    }
    return open.size;
  };
  return {
    chapters: openers.map((opener, index): BookChapter => {
      const next = openers[index + 1];
      const fromYear = opener.year;
      const toYear = next ? next.year - 1 : Math.max(now, fromYear);
      const within = (year: number) => year >= fromYear && year <= toYear;
      const inside = events.filter((event) => within(event.year));
      return {
        fromYear,
        toYear,
        current: !next,
        opener,
        events: inside,
        note: inside.find((event) => event.bad) ?? opener,
        fansFrom: index === 0 ? null : fansAt(fromYear - 1),
        fansTo: next ? (fansAt(toYear) ?? fansNow) : fansNow,
        leagues: next
          ? leaguesAt(toYear)
          : state.countries.filter(({ league }) => league !== null).length,
        champions: state.landmarks.flatMap((l) =>
          l.kind === "seasonChampion" && within(yearOfQuarter(l.quarter, world.config))
            ? [{ season: l.season, clubId: l.clubId }]
            : [],
        ),
      };
    }),
  };
}
