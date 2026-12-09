// Numeric helpers ported from legacy Util.js.

export function calculatePercentage(value: number, total: number): number {
  return Math.round((value / total) * 100);
}

/** Position of `value` between `min` and `max`, in percent. */
export function calculateProgress(
  min: number,
  max: number,
  value: number,
): number {
  return (Math.abs(value - min) / Math.abs(max - min)) * 100;
}

/** Standard deviation; sample by default, population if requested. */
export function stDev(
  values: readonly number[],
  usePopulation = false,
): number {
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const squaredDiffSum = values.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  return Math.sqrt(squaredDiffSum / (values.length - (usePopulation ? 0 : 1)));
}

/**
 * Numbers, numeric strings and nulls count; nulls are non-zero like in legacy
 * (`null != 0`), so charts keep showing datasets that only have gaps.
 */
export function hasNonZeroValues(values: readonly unknown[]): boolean {
  return values.some(
    (v) => !isNotANumber(v) && (v === null || Number(v) !== 0),
  );
}

/**
 * Numbers and numeric strings compare numerically, everything else
 * lexicographically (legacy table sorting semantics).
 */
export function compareValues(a: string | number, b: string | number): number {
  return a !== "" && b !== "" && !isNotANumber(a) && !isNotANumber(b)
    ? Number(a) - Number(b)
    : a.toString().localeCompare(String(b));
}

export function compareValueArrays(
  a: readonly (string | number)[],
  b: readonly (string | number)[],
): number {
  for (const [i, value] of a.entries()) {
    const other = b[i];
    const compare = compareValues(value, other ?? "");
    if (compare !== 0) return compare;
  }
  return 0;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function rectContains(rect: Rect, x: number, y: number): boolean {
  return (
    rect.x <= x &&
    x <= rect.x + rect.width &&
    rect.y <= y &&
    y <= rect.y + rect.height
  );
}

// Global isNaN semantics (coerces), without the implicit-coercion lint issue.
function isNotANumber(value: unknown): boolean {
  return Number.isNaN(Number(value));
}
