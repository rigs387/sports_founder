import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Names } from "../../../content";
import type { FanVoiceSnapshot, TurnSnapshot } from "../../../sim";
import { useFanWords } from "../fans/words";
import { Lives } from "../stories/StorySoFar";
import { FamilyCard } from "./Family";
import { Portrait } from "./Portrait";

/** Regulars shown before the rest is asked for. */
const SHOWN = 6;

/** Those with news of their own first, then the ones known longest. */
const inOrder = (voices: readonly FanVoiceSnapshot[]) => {
  return [...voices].sort(
    (a, b) => Number(b.ownNews) - Number(a.ownNews) || a.sinceYear - b.sinceYear,
  );
};

/**
 * The Almanac's People (GDD v1.61): the family, the regulars in the stands and the people whose
 * stories the player followed. `plaques` are the Family wing of the Hall of Fame.
 */
export function People({
  snapshot,
  names,
  plaques,
  onCountry,
}: {
  snapshot: TurnSnapshot;
  names: Names;
  plaques: ReactNode;
  onCountry: (countryId: string) => void;
}) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const words = useFanWords(snapshot, names);
  const voices = inOrder(snapshot.fanVoices);
  return (
    <section className="almanac-card" aria-labelledby="almanac-people-heading">
      <h2 id="almanac-people-heading">{t("people.heading")}</h2>
      <section className="people-part" aria-labelledby="people-family-heading">
        <h3 id="people-family-heading">{t("people.family.heading")}</h3>
        <FamilyCard snapshot={snapshot} />
        {plaques}
      </section>
      <section className="people-part" aria-labelledby="people-stands-heading">
        <h3 id="people-stands-heading">{t("people.stands.heading")}</h3>
        <p className="almanac-note">
          {t(voices.length > 0 ? "people.stands.intro" : "people.stands.empty")}
        </p>
        <ul className="stands" data-testid="people-stands" data-regulars={voices.length}>
          {(all ? voices : voices.slice(0, SHOWN)).map((voice) => {
            const said = words(voice);
            return (
              <li key={voice.countryId} className="person" data-says={voice.says}>
                <Portrait
                  who={`regular:${voice.countryId}:${voice.sinceYear}`}
                  age={voice.age}
                  size={48}
                />
                <div>
                  <p>{said.line}</p>
                  <span className="fan-who">{said.who}</span>
                  <span className="fan-fact">{said.fact}</span>
                  <small>{t("stands.known", { year: voice.sinceYear })}</small>
                  <button
                    type="button"
                    className="stands-country"
                    onClick={() => onCountry(voice.countryId)}
                  >
                    {t("stands.open", {
                      country: names.countries[voice.countryId] ?? voice.countryId,
                    })}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {voices.length > SHOWN && (
          <button
            type="button"
            className="stands-more"
            data-testid="people-more"
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? t("people.stands.fewer") : t("people.stands.all", { count: voices.length })}
          </button>
        )}
      </section>
      <Lives snapshot={snapshot} />
    </section>
  );
}
