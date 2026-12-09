// Port of legacy static/script/LuxonConfig.js, which patched
// `luxon.Duration.prototype`. A plain function instead of a prototype patch.

import type { Duration } from "luxon";

// Legacy passes "month" (singular); Luxon normalizes it to "months".
const LARGEST_UNIT_ORDER = [
  "years",
  "months",
  "days",
  "hours",
  "minutes",
  "seconds",
  "milliseconds",
] as const;

/**
 * The largest non-zero unit, e.g. "3 day" or "1 hou"; "recent" if there is
 * none. Unit names are cut to `unitNameLength` characters.
 */
export function toLargestUnitString(
  duration: Duration,
  unitNameLength = 3,
): string {
  const shifted = duration.shiftTo(...LARGEST_UNIT_ORDER).toObject();
  for (const unit of LARGEST_UNIT_ORDER) {
    const value = shifted[unit];
    if (value !== undefined && value > 0)
      return `${String(value)} ${unit.substring(0, unitNameLength)}`;
  }
  return "recent";
}
