import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TurnSnapshot } from "../../../sim";
import { useTermVars } from "../identity/terms";
import { NOTE_IDS, type NoteId, noteOpens } from "./notes";
import { useNotes } from "./store";
import "./notes.css";

/** Whether a note still waits to be read: its system is open and nobody has closed it. */
export function useIsNew(snapshot: TurnSnapshot): (id: NoteId) => boolean {
  const { off, closed } = useNotes();
  return (id) => !off && !closed.includes(id) && noteOpens(id, snapshot);
}

/**
 * The note that introduces a system (GDD v1.64), on top of the card it explains: taped in, signed by
 * whoever leads the sport. It stays until it is closed, once and for all campaigns; then a "?" in
 * its place brings it back.
 */
export function Note({ id, snapshot }: { id: NoteId; snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const nouns = useTermVars(snapshot.identity.terms)();
  const isNew = useIsNew(snapshot)(id);
  const close = useNotes((state) => state.close);
  const [asked, setAsked] = useState(false);
  if (!noteOpens(id, snapshot)) return null;
  const title = t(`notes.${id}.title`);
  if (!isNew && !asked)
    return (
      <button
        type="button"
        className="note-ask"
        data-testid={`note-ask-${id}`}
        aria-label={t("notes.ask", { title })}
        title={t("notes.ask", { title })}
        onClick={() => setAsked(true)}
      >
        ?
      </button>
    );
  return (
    <aside className="founder-note" data-testid={`note-${id}`} aria-label={title}>
      <h3>{title}</h3>
      <p>{t(`notes.${id}.body`, { ...nouns, places: snapshot.elite.places })}</p>
      <p className="note-hand">{t(`notes.${id}.line`, nouns)}</p>
      <p className="note-hand">{snapshot.family.at(-1)?.name}</p>
      <button
        type="button"
        data-testid={`note-close-${id}`}
        onClick={() => {
          setAsked(false);
          close(id);
        }}
      >
        {t("notes.close")}
      </button>
    </aside>
  );
}

/** "New", on the way to a note that waits. */
export function NewTag() {
  const { t } = useTranslation();
  return <small className="note-new">{t("notes.new")}</small>;
}

/** The Campaign menu's two controls: notes on or off, and every closed one back. */
export function NoteSettings() {
  const { t } = useTranslation();
  const { off, closed, setOff, bringBack } = useNotes();
  return (
    <section className="note-settings" aria-label={t("notes.settings")}>
      <label>
        <input
          type="checkbox"
          checked={!off}
          data-testid="notes-on"
          onChange={(event) => setOff(!event.currentTarget.checked)}
        />{" "}
        {t("notes.show")}
      </label>
      <button
        type="button"
        className="flagship-back"
        disabled={closed.length === 0}
        data-testid="notes-back"
        onClick={bringBack}
      >
        {t("notes.bringBack", { count: closed.length, total: NOTE_IDS.length })}
      </button>
    </section>
  );
}
