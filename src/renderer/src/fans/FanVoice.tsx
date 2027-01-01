import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { FanVoiceSnapshot, TurnSnapshot } from "../../../sim";
import { Portrait } from "../people/Portrait";
import { useFanWords } from "./words";
import "./fans.css";

// Fan stories on screen (GDD v1.49, tech plan 2.40 step 7): a market's regular on its country card,
// and the bubble on the map in the turn a market's mood changes. Words only: nothing to answer.
// What they say is words.ts (GDD v1.61).

function Words({
  voice,
  snapshot,
  names,
  memories = false,
}: {
  voice: FanVoiceSnapshot;
  snapshot: TurnSnapshot | null;
  names: Names | null;
  memories?: boolean;
}) {
  const { t } = useTranslation();
  const words = useFanWords(snapshot, names)(voice);
  return (
    <>
      <div className="person">
        <Portrait who={`regular:${voice.countryId}:${voice.sinceYear}`} age={voice.age} size={44} />
        <div>
          <p>{words.line}</p>
          <small>{words.who}</small>
        </div>
      </div>
      <span className="fan-fact">{words.fact}</span>
      {memories && (
        <ul className="fan-memories" data-testid="fan-memories">
          <li>{t("stands.known", { year: voice.sinceYear })}</li>
          {words.memories.map((memory) => (
            <li key={`${memory.year} ${memory.text}`}>
              <b>{memory.year}</b> {memory.text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The country card's regular, where the market has one. */
export function FanOnCard({
  countryId,
  snapshot,
  names,
}: {
  countryId: string;
  snapshot: TurnSnapshot;
  names: Names;
}) {
  const { t } = useTranslation();
  const voice = snapshot.fanVoices.find((entry) => entry.countryId === countryId);
  if (!voice) return null;
  return (
    <section
      className="fan-card"
      data-testid="country-fan"
      data-mood={voice.mood}
      data-says={voice.says}
    >
      <h3>{t("stands.heading")}</h3>
      <Words voice={voice} snapshot={snapshot} names={names} memories />
    </section>
  );
}

/** The market speaking on the map this turn, unless its card is open or it was closed. */
export function useFanBubble(snapshot: TurnSnapshot | null, selected: string | null) {
  const [closed, setClosed] = useState<number | null>(null);
  const voice = snapshot?.fanVoices.find((entry) => entry.bubble);
  const show = voice && voice.countryId !== selected && closed !== snapshot?.turn;
  return { voice: show ? voice : null, close: () => setClosed(snapshot?.turn ?? null) };
}

/** Placed by the map scene, which writes the market's place on screen to --pin-x and --pin-y. */
export function FanBubble({
  voice,
  snapshot,
  names,
  onOpen,
  onClose,
}: {
  voice: FanVoiceSnapshot;
  snapshot: TurnSnapshot | null;
  names: Names | null;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const country = names?.countries[voice.countryId] ?? voice.countryId;
  return (
    <div className="fan-pin">
      <i aria-hidden="true" />
      <aside className="fan-bubble" data-testid="fan-bubble" data-country={voice.countryId}>
        <button
          type="button"
          className="fan-close"
          aria-label={t("stands.close")}
          onClick={onClose}
        >
          &times;
        </button>
        <Words voice={voice} snapshot={snapshot} names={names} />
        <button type="button" className="fan-open" data-testid="fan-open" onClick={onOpen}>
          {t("stands.open", { country })}
        </button>
      </aside>
    </div>
  );
}
