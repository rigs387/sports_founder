import { useTranslation } from "react-i18next";
import type { EventSnapshot, StarSnapshot } from "../../../sim";
import { useEventText } from "../components/event-text";
import { ClubCrest } from "../crests/ClubCrest";
import { useTermVars } from "../identity/terms";
import { useGameStore } from "../state/game-store";

const PLAIN = { score: "score", match: "match", season: "season" } as const;

/** A star's last seasons as bars of scores (GDD v1.59), gold for a title. */
export function SeasonBars({ seasons }: { seasons: StarSnapshot["seasons"] }) {
  const { t } = useTranslation();
  const { snapshot } = useGameStore();
  const termVars = useTermVars(snapshot?.identity.terms ?? PLAIN);
  if (seasons.length === 0) return null;
  const most = Math.max(1, ...seasons.map((season) => season.scores));
  return (
    <figure className="season-bars" data-testid="season-bars">
      <figcaption>{t("starStories.bars", termVars())}</figcaption>
      <ol>
        {seasons.map((season) => (
          <li
            key={season.season}
            className={season.title ? "title" : undefined}
            title={season.title ? t("starStories.title", termVars()) : undefined}
          >
            <b>{t("format.count", { value: season.scores })}</b>
            <i style={{ height: `${Math.max(4, (season.scores / most) * 40)}px` }} />
            <small>{season.season}</small>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** The stars a running story asks about, with their seasons side by side. */
export function StarPair({ event }: { event: EventSnapshot }) {
  const { snapshot } = useGameStore();
  const text = useEventText();
  if (!snapshot || !text || event.starSeasons.length === 0) return null;
  return (
    <div className="star-pair" data-testid="star-pair">
      {event.starSeasons.map((star) => (
        <div key={star.playerId}>
          <strong>{text.player(star.playerId)}</strong>
          <small>
            <ClubCrest snapshot={snapshot} clubId={star.clubId} size={16} />{" "}
            {text.club(star.clubId)}
          </small>
          <SeasonBars seasons={star.seasons} />
        </div>
      ))}
    </div>
  );
}
