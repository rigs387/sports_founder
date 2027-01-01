import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { EventRecord } from "../../../sim";
import { useEventText } from "../components/event-text";
import { LossCauses } from "./LossCauses";
import { RewardLine } from "./NewsPage";
import "./news.css";

/** The story behind a gold mark on the map (GDD v1.51 topic 3): to read, its reward already banked. */
export function MarkStory({
  event,
  onClose,
  onCountry,
}: {
  event: EventRecord;
  onClose: () => void;
  onCountry: () => void;
}) {
  const { t } = useTranslation();
  const text = useEventText();
  useEffect(() => {
    const onKey = (pressed: KeyboardEvent) => {
      if (pressed.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!text) return null;
  const country = text.country(event.countryId);
  return (
    <section
      className="mark-story"
      aria-labelledby="mark-story-title"
      data-testid="mark-story"
      data-event-template={event.templateId}
      data-country={event.countryId}
    >
      <header>
        <small>{t("events.popup.dateline", { country, date: text.dateOf(event) })}</small>
        <button
          type="button"
          className="icon-button"
          data-testid="mark-story-close"
          aria-label={t("news.closeStory")}
          onClick={onClose}
        >
          &times;
        </button>
      </header>
      <h3 id="mark-story-title">{text.title(event)}</h3>
      <p>{text.body(event)}</p>
      <LossCauses event={event} />
      {text.factLines(event).map((line) => (
        <p key={line}>{line}</p>
      ))}
      <footer>
        <RewardLine waiting={[]} banked={[event]} />
        <button type="button" data-testid="mark-story-country" onClick={onCountry}>
          {t("news.openCountry", { country })}
        </button>
      </footer>
    </section>
  );
}
