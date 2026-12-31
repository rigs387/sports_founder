import "./level-pips.css";

/**
 * Levels as pips (GDD v1.52): filled for open, dashed for one being built, hollow for the rest. The
 * line beside them says the same in words.
 */
export function LevelPips({
  level,
  building,
  of = 5,
}: {
  level: number;
  building?: number | undefined;
  of?: number;
}) {
  return (
    <span className="level-pips" aria-hidden="true" data-testid="level-pips" data-level={level}>
      {Array.from({ length: of }, (_, i) => i + 1).map((n) => (
        <i
          key={n}
          className={n <= level ? "is-open" : n === building ? "is-building" : undefined}
        />
      ))}
    </span>
  );
}
