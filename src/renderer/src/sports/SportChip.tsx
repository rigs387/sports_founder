import { EMBLEM_ICONS } from "../identity/Emblem";
import { useGameStore } from "../state/game-store";
import { SPORT_GLYPHS, sportColor, sportInk } from "./palette";
import "./sports.css";

// A sport's chip (GDD v1.45 topic 9): its glyph on its color, so color never carries the sport
// alone. Decorative: the sport's name always stands beside it.

export function SportChip({ sportId, size = 16 }: { sportId: string; size?: number }) {
  const icon = useGameStore().snapshot?.identity.emblem.icon ?? "star";
  const fill = sportColor(sportId);
  const ink = sportInk(sportId);
  const mark = EMBLEM_ICONS[icon] ?? EMBLEM_ICONS.star;
  return (
    <svg
      className="sport-chip"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      data-sport={sportId}
    >
      <rect width="24" height="24" rx="6" fill={fill} />
      {sportId === "player" ? (
        <g transform="translate(12 12) scale(0.32) translate(-50 -51)">
          <path
            d={mark?.d}
            fill={mark?.stroke ? "none" : ink}
            stroke={ink}
            strokeWidth={mark?.stroke ? 6 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        (SPORT_GLYPHS[sportId] ?? []).map((part) => (
          <path
            key={part.d}
            d={part.d}
            fill={part.fill ? ink : "none"}
            stroke={part.cut ? fill : ink}
            strokeWidth={part.cut ? 1.5 : part.fill ? 0.6 : 1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))
      )}
    </svg>
  );
}
