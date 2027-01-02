import type { BookChapter, TurnSnapshot } from "../../../sim";
import { type DrawingId, drawing, drawingOf, landHeight } from "./drawings";

/** One drawing, alone on its paper. What it shows is always said in words beside it. */
export function Drawing({ id, size }: { id: DrawingId; size?: number }) {
  return (
    <svg
      className="book-drawing"
      viewBox="-58 -98 116 108"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <Strokes id={id} />
    </svg>
  );
}

function Strokes({ id }: { id: DrawingId }) {
  return (
    <g stroke="#3a2f28" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {drawing(id).map(([path, fill]) => (
        <path key={path} d={path} fill={fill ?? "none"} strokeWidth={fill ? undefined : 2.6} />
      ))}
    </g>
  );
}

const WIDTH = 480;
const HEIGHT = 250;
const CROWD = ["#a8382e", "#2c5f93", "#f3e8cf", "#c8952b"];

/**
 * A chapter's photo: what began it, on land that rises from the fans it opened with to those it
 * closed with, under a gray sky if it began with a loss.
 */
export function ChapterPhoto({
  chapter,
  snapshot,
}: {
  chapter: BookChapter;
  snapshot: TurnSnapshot;
}) {
  const people = snapshot.countries.reduce((sum, country) => sum + country.population, 0);
  const level = (fans: number) => HEIGHT - 50 - 76 * landHeight(fans, people);
  const from = level(chapter.fansFrom ?? 0);
  const to = level(chapter.fansTo);
  const ground = (x: number) => from + (to - from) * (x / WIDTH) - 8 * Math.sin((x / WIDTH) * 6.3);
  const steps = Array.from({ length: 25 }, (_, i) => i * 20);
  const land = `M0 ${HEIGHT}${steps.map((x) => `L${x} ${ground(x)}`).join("")}L${WIDTH} ${HEIGHT}Z`;
  const gray = chapter.opener.bad;
  const crowd = Array.from({ length: 31 }, (_, column) => 10 + column * 15.5).flatMap((x, column) =>
    Array.from({ length: 6 }, (_, row) => ({
      x: x + (row % 2) * 7,
      y: ground(x) + 22 + row * 24,
      color: CROWD[(column * 7 + row * 3) % CROWD.length],
    })).filter(({ x: at, y }) => at < WIDTH - 4 && y < HEIGHT - 14),
  );
  const id = drawingOf(chapter.opener.kind, snapshot.identity.birthplace);
  return (
    <svg className="book-land" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <rect width={WIDTH} height={HEIGHT} fill={gray ? "#d9dcd6" : "#dcecea"} />
      <circle cx="412" cy="50" r="29" fill={gray ? "#e6dfc9" : "#f5d98a"} />
      <path
        d={`M0 ${from - 24}Q144 ${from - 70} 264 ${to - 28}T${WIDTH} ${to - 42}V${HEIGHT}H0Z`}
        fill={gray ? "#b9c6bb" : "#bcd6c4"}
      />
      <path d={land} fill="#7fa37a" />
      {crowd.map(({ x, y, color }) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y}v10`}
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
      <g transform={`translate(${WIDTH / 2} ${ground(WIDTH / 2) + 5}) scale(1.35)`}>
        <Strokes id={id} />
      </g>
    </svg>
  );
}
