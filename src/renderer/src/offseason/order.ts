import { useState } from "react";

/**
 * A list with the urgent first, in the order it had when the page opened (GDD v1.64): acting on a row
 * never moves it, least of all behind "Show all".
 */
export function useOpeningOrder<T, K>(
  rows: readonly T[],
  key: (row: T) => K,
  rank: (row: T) => number,
): T[] {
  const [order] = useState(
    () => new Map([...rows].sort((a, b) => rank(a) - rank(b)).map((row, at) => [key(row), at])),
  );
  const at = (row: T) => order.get(key(row)) ?? order.size;
  return [...rows].sort((a, b) => at(a) - at(b));
}
