import { type CSSProperties, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TurnSnapshot } from "../../../sim";
import { useEventText } from "../components/event-text";
import { ClubCrest, CrestMark } from "../crests/ClubCrest";
import { CREST_COLORS, CREST_SHAPES, type Crest, crestOf } from "../crests/crest";
import { useTerms } from "../identity/terms";
import { geometry } from "../map/model";
import { SportChip } from "../sports/SportChip";
import { useGameStore } from "../state/game-store";
import { type Art, closeUp, type Side } from "./art";

/** The lead story's picture (GDD v1.55), drawn from its facts (`artOf`). The story says it in words. */
export function NewsArt({ art, snapshot }: { art: Art; snapshot: TurnSnapshot }) {
  return (
    <div className={`news-art is-${art.kind}`} data-testid="news-art" data-art={art.kind}>
      <Picture art={art} snapshot={snapshot} />
    </div>
  );
}

function Picture({ art, snapshot }: { art: Art; snapshot: TurnSnapshot }) {
  const { t } = useTranslation();
  const text = useEventText();
  const { noun } = useTerms(snapshot.identity.terms);
  if (!text) return null;
  switch (art.kind) {
    case "score":
      return <Score art={art} snapshot={snapshot} />;
    case "crest":
      return (
        <>
          <ClubCrest snapshot={snapshot} clubId={art.clubId} size={120} />
          <span>{text.club(art.clubId)}</span>
        </>
      );
    case "number":
      return (
        <>
          <b>
            {art.rank
              ? t("news.art.rankValue", { value: art.value })
              : t("news.art.value", { value: art.value })}
          </b>
          <span>
            {"playerId" in art.of ? (
              <>
                {noun("score", art.value)}
                <br />
                {text.player(art.of.playerId)}
              </>
            ) : (
              t("rank" in art.of ? "news.art.rank" : "news.art.crowd")
            )}
          </span>
        </>
      );
    case "history":
      return (
        <>
          <span>{t("news.art.history", { club: text.club(art.clubId) })}</span>
          <div className="news-history" aria-hidden="true">
            {art.seasons.map(({ season, won }) => (
              <i key={season} className={won ? "is-won" : undefined} />
            ))}
          </div>
        </>
      );
    case "stamp":
      return <b>{t(`news.art.stamps.${art.words}`, { seasonNoun: noun("season") })}</b>;
    case "map":
      return <CloseUp art={art} />;
  }
}

/** A country's team in a score: its first letters on a crest picked by its name. */
function countryCrest(name: string): Crest {
  const key = [...name].reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0);
  return {
    colors: CREST_COLORS[key % CREST_COLORS.length] ?? ["#244c8f", "#16305e"],
    shape: CREST_SHAPES[1] ?? "",
    initials: [...name].slice(0, 2).join("").toLocaleUpperCase(),
  };
}

function Score({
  art,
  snapshot,
}: {
  art: Extract<Art, { kind: "score" }>;
  snapshot: TurnSnapshot;
}) {
  const { t } = useTranslation();
  const text = useEventText();
  const side = (of: Side) => {
    if ("countryId" in of) {
      const name = text?.country(of.countryId) ?? "";
      const crest = countryCrest(name);
      return { name, colors: crest.colors, mark: <CrestMark crest={crest} size={84} /> };
    }
    const club = snapshot.flagship.clubs.find(({ id }) => id === of.clubId);
    return {
      name: text?.club(of.clubId) ?? "",
      colors: club ? crestOf(club).colors : (["#244c8f", "#16305e"] as const),
      mark: <ClubCrest snapshot={snapshot} clubId={of.clubId} size={84} />,
    };
  };
  const [a, b] = [side(art.sides[0]), side(art.sides[1])];
  // Two sides of one color: the second wears its dark half.
  const second = a.colors[0] === b.colors[0] ? b.colors[1] : b.colors[0];
  return (
    <div className="news-score" style={{ "--a": a.colors[0], "--b": second } as CSSProperties}>
      {[a, b].map((shown, index) => (
        <div key={shown.name}>
          {shown.mark}
          {art.score && <b>{t("news.art.value", { value: art.score[index] })}</b>}
          <span>{shown.name}</span>
        </div>
      ))}
    </div>
  );
}

function CloseUp({ art }: { art: Extract<Art, { kind: "map" }> }) {
  const text = useEventText();
  const { names, snapshot } = useGameStore();
  const box = useMemo(
    () => closeUp(geometry.shapes, art.countryId, geometry.markets[art.countryId]?.center),
    [art.countryId],
  );
  const land = useMemo(() => {
    if (!box) return [];
    const [x, y, width, height] = box;
    // The picture is wider than it is tall: draw a margin on both sides.
    return geometry.shapes
      .filter(
        ({ bounds: [x0, y0, x1, y1] }) =>
          x1 > x - width && x0 < x + 2 * width && y1 > y - height && y0 < y + 2 * height,
      )
      .map((shape) => ({
        unit: shape.unit,
        told: shape.market === art.countryId,
        d: shape.polygons.map(({ outer, holes }) => [outer, ...holes].map(ring).join("")).join(""),
      }));
  }, [box, art.countryId]);
  const color = art.toId && art.toId !== "player" ? `var(--sport-${art.toId})` : undefined;
  const sport = (id: string) =>
    id === "player" ? (snapshot?.identity.sportName ?? "") : (names?.sports[id] ?? id);
  return (
    <>
      {box && (
        <svg viewBox={box.join(" ")} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {[...land]
            .sort((a, b) => Number(a.told) - Number(b.told))
            .map(({ unit, told, d }) => (
              <path
                key={unit}
                d={d}
                fillRule="evenodd"
                className={told ? "is-told" : undefined}
                style={told && color ? { fill: color } : undefined}
              />
            ))}
          {!land.some(({ told }) => told) && (
            <circle
              cx={box[0] + box[2] / 2}
              cy={box[1] + box[3] / 2}
              r="1.2"
              className="is-told"
              style={color ? { fill: color } : undefined}
            />
          )}
        </svg>
      )}
      <strong>{text?.country(art.countryId)}</strong>
      {art.fromId && art.toId && (
        <div className="news-flip">
          <s>
            <SportChip sportId={art.fromId} /> {sport(art.fromId)}
          </s>
          <span>
            <SportChip sportId={art.toId} /> {sport(art.toId)}
          </span>
        </div>
      )}
    </>
  );
}

const ring = (points: readonly number[]) => {
  let d = "";
  for (let i = 0; i + 1 < points.length; i += 2)
    d += `${i === 0 ? "M" : "L"}${points[i]} ${points[i + 1]}`;
  return `${d}Z`;
};
