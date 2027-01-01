import { useId } from "react";
import type { TurnSnapshot } from "../../../sim";
import { Emblem } from "../identity/Emblem";
import { type Crest, crestOf } from "./crest";

/** A club's crest (GDD v1.55), beside its name: the founding club wears the sport's own emblem. */
export function ClubCrest({
  snapshot,
  clubId,
  size,
}: {
  snapshot: TurnSnapshot;
  clubId: number;
  size: number;
}) {
  const club = snapshot.flagship.clubs.find(({ id }) => id === clubId);
  if (!club) return null;
  const { emblem, colors, foundingClubId } = snapshot.identity;
  return clubId === foundingClubId ? (
    <Emblem {...emblem} primary={colors.primary} secondary={colors.secondary} size={size} />
  ) : (
    <CrestMark crest={crestOf(club)} size={size} />
  );
}

export function CrestMark({ crest, size }: { crest: Crest; size: number }) {
  const clip = useId();
  return (
    <svg
      className="club-crest"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      data-testid="club-crest"
    >
      <clipPath id={clip}>
        <path d={crest.shape} />
      </clipPath>
      <path d={crest.shape} fill={crest.colors[0]} />
      <rect x="50" width="50" height="100" fill={crest.colors[1]} clipPath={`url(#${clip})`} />
      <path d={crest.shape} fill="none" stroke="#fff" strokeWidth="5" />
      <text x="50" y="62" textAnchor="middle" fontSize="34" fontWeight="800" fill="#fff">
        {crest.initials}
      </text>
    </svg>
  );
}
