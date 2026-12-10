// Chart sizes by the "Chart height" setting (legacy ChartUtil
// `updateAspectRatioFromLocalStorage`).

export type ChartHeight = "high" | "medium" | "low";

export const CHART_ASPECT_RATIOS: Readonly<Record<ChartHeight, number>> =
  Object.freeze({ high: 2, medium: 2.5, low: 4 });
