// Chart colors ported from legacy SC2Restful.js (`COLORS`, `UNIQUE_COLORS`,
// `getPredefinedOrRandomColor`). Dataset color names are lowercase enum or
// group names ("us", "terran", "gold", "global", …).

import { randomRgbColorString } from "./colors";

export const NAMED_CHART_COLORS: ReadonlyMap<string, string> = new Map([
  ["global", "#007bff"],
  ["all", "#007bff"],
  ["old", "#dc3545"],
  ["new", "#28a745"],
  ["low", "#28a745"],
  ["medium", "#ffc107"],
  ["high", "#dc3545"],
  ["neutral", "#6c757d"],
  ["terran", "rgba(1, 90, 145, 1)"],
  ["protoss", "rgba(222, 201, 62, 1)"],
  ["zerg", "rgba(136, 41, 145, 1)"],
  ["random", "rgba(150, 150, 150, 1)"],
  ["us", "rgba(23, 162, 184, 1)"],
  ["eu", "rgba(255, 193, 7, 1)"],
  ["kr", "rgba(108, 117, 125, 1)"],
  ["cn", "rgba(220, 53, 69, 1)"],
  ["bronze", "rgba(185, 113, 45, 1)"],
  ["silver", "rgba(115, 115, 115, 1)"],
  ["gold", "rgba(255, 215, 0, 1)"],
  ["platinum", "rgba(165, 164, 163, 1)"],
  ["diamond", "rgba(13, 69, 148, 1)"],
  ["master", "rgba(0, 177, 251, 1)"],
  ["grandmaster", "rgba(239, 62, 0, 1)"],
]);

const UNIQUE_CHART_COLORS: readonly string[] = [
  ...new Set(NAMED_CHART_COLORS.values()),
];

/**
 * The named color, else a distinct predefined color by dataset index, else a
 * random one (`random` returns [0, 1) like Math.random).
 */
export function chartColor(
  name: string,
  index: number,
  random: () => number,
): string {
  return (
    NAMED_CHART_COLORS.get(name) ??
    UNIQUE_CHART_COLORS[index] ??
    randomRgbColorString(random)
  );
}
