import type { TurnSnapshot } from "../../../sim";

// The notes that introduce a system when it first opens (GDD v1.64): which there are, and whether the
// system is open yet. Their words are `notes.<id>` in the locale file. Pure.

const OPENS = {
  growth: () => true,
  focus: () => true,
  offseason: (snapshot) => snapshot.offseasonOpen,
  stars: (snapshot) => snapshot.flagship.stars.length > 0,
  promotions: (snapshot) =>
    snapshot.countries.some((country) => country.league?.actions.promoteLeague.blocker === null),
  youth: (snapshot) => snapshot.youth.some((row) => row.cap > 0),
  budget: (snapshot) => snapshot.budget.waiting.length + snapshot.budget.carried.length > 0,
  directors: (snapshot) => snapshot.directors.serving.length > 0,
  championship: ({ worldChampionship: cup }) =>
    cup.founded !== null || cup.teams >= cup.teamsNeeded,
  agreement: (snapshot) => snapshot.agreement.formed,
  losing: (snapshot) => snapshot.reversals.length > 0,
  elite: (snapshot) => snapshot.elite.flagship.rank !== null,
} satisfies Record<string, (snapshot: TurnSnapshot) => boolean>;

export type NoteId = keyof typeof OPENS;
export const NOTE_IDS = Object.keys(OPENS) as NoteId[];

export const isNote = (id: string): id is NoteId => id in OPENS;
export const noteOpens = (id: NoteId, snapshot: TurnSnapshot): boolean => OPENS[id](snapshot);
