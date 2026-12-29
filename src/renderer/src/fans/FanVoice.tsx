import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { FanVoiceSnapshot, TurnSnapshot } from "../../../sim";
import "./fans.css";

// Fan stories on screen (GDD v1.49, tech plan 2.40 step 7): a market's regular on its country card,
// and the bubble on the map in the turn a market's mood changes. Words only: nothing to answer.

function useFanWords(names: Names | null) {
  const { t } = useTranslation();
  return (voice: FanVoiceSnapshot) => {
    const speaker = names?.voices[voice.rivalId ?? ""] ?? "";
    const vars = {
      rival: voice.rivalId ? t(`stories.sports.${voice.rivalId}`) : "",
      Voice: speaker.charAt(0).toLocaleUpperCase() + speaker.slice(1),
      change: Math.abs(voice.change ?? 0),
      count: voice.neglectedYears,
    };
    const { mood } = voice;
    const fact =
      mood === "challenged" && voice.surge
        ? "challenged_surge"
        : mood === "top" && !voice.rivalId
          ? "top_alone"
          : mood === "steady" && voice.change === null
            ? "steady_new"
            : mood;
    return {
      line: t("stands.quote", { line: t(`stands.lines.${voice.job}.${mood}.${voice.line}`, vars) }),
      who: t("stands.who", { ...voice, job: t(`stands.jobs.${voice.job}`) }),
      fact: t(`stands.facts.${fact}`, vars),
    };
  };
}

function Words({ voice, names }: { voice: FanVoiceSnapshot; names: Names | null }) {
  const words = useFanWords(names)(voice);
  return (
    <>
      <p>{words.line}</p>
      <small>{words.who}</small>
      <span className="fan-fact">{words.fact}</span>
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
    <section className="fan-card" data-testid="country-fan" data-mood={voice.mood}>
      <h3>{t("stands.heading")}</h3>
      <Words voice={voice} names={names} />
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
  names,
  onOpen,
  onClose,
}: {
  voice: FanVoiceSnapshot;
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
        <Words voice={voice} names={names} />
        <button type="button" className="fan-open" data-testid="fan-open" onClick={onOpen}>
          {t("stands.open", { country })}
        </button>
      </aside>
    </div>
  );
}
