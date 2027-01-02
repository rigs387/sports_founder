import { create } from "zustand";
import { isNote, NOTE_IDS, type NoteId } from "./notes";

// Which notes have been closed, and whether notes show at all (GDD v1.64). Each shows once, ever: this
// is kept on the computer (the window's local storage), never in a save, and no rule reads it.

const KEY = "sports-founder.notes";

interface Kept {
  off: boolean;
  closed: NoteId[];
}

function read(): Kept {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof kept !== "object" || kept === null) return { off: false, closed: [] };
    const { off, closed } = kept as { off?: unknown; closed?: unknown };
    return {
      off: off === true,
      closed: Array.isArray(closed)
        ? closed.filter((id): id is NoteId => typeof id === "string" && isNote(id))
        : [],
    };
  } catch {
    // No storage, or something unreadable in it: every note is new.
    return { off: false, closed: [] };
  }
}

function keep({ off, closed }: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ off, closed }));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

interface NotesState extends Kept {
  close: (id: NoteId) => void;
  setOff: (off: boolean) => void;
  bringBack: () => void;
}

export const useNotes = create<NotesState>((set, get) => {
  const change = (next: Partial<Kept>) => {
    set(next);
    keep(get());
  };
  return {
    ...read(),
    close: (id) =>
      change({ closed: NOTE_IDS.filter((note) => note === id || get().closed.includes(note)) }),
    setOff: (off) => change({ off }),
    bringBack: () => change({ off: false, closed: [] }),
  };
});
