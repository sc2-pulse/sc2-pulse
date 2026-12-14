// Legacy ChartUtil `createMmrMetaAnnotations` and dataset annotations of the
// MMR chart: tier thresholds, season starts, patches and league changes.

import type { Chart } from "chart.js";
import type {
  AnnotationOptions,
  PointAnnotationOptions,
} from "chartjs-plugin-annotation";
import { enumOfId } from "../../core/domain/enumUtil";
import { LEAGUE, TIER_RANGE } from "../../core/domain/enums";
import { changeFullRgbaAlpha } from "../../core/theme/colors";
import { NAMED_CHART_COLORS } from "../../core/theme/chartColors";
import { leagueChartImage } from "./chartImages";

/** A vertical line with a label: a season start or a patch release. */
export interface TimeMark {
  readonly name: string;
  /** Epoch millis. */
  readonly x: number;
}

/** A point marked with a league icon. */
export interface LeagueMark {
  /** Unique among the annotations. */
  readonly name: string;
  readonly dataset: number;
  readonly leagueType: number;
  readonly x: number | string;
  readonly y: number;
}

export interface MmrAnnotationOptions {
  readonly tierThresholds: boolean;
  /** Ordered like legacy: seasons as the API sends them. */
  readonly seasons: readonly TimeMark[];
  /** By release, ascending. */
  readonly patches: readonly TimeMark[];
  readonly leaguePoints: readonly LeagueMark[];
  readonly yReversed: boolean;
}

/** Legacy `PATCH_ANNOTATION_BUILD_MIN`. */
export const PATCH_ANNOTATION_BUILD_MIN = 39576;
const FOLDING_MIN_SPACE_BETWEEN = 2;
const LABEL_WIDTH_COEFFICIENT = 0.6;
const DEFAULT_FONT_SIZE = 12;
/** Legacy `DEFAULT_Y_AXIS_LABEL_OFFSET`. */
const Y_AXIS_LABEL_OFFSET_PX = 4 * 16;
const SEASON_LABEL_PADDING = 2;
const PATCH_LABEL_PADDING = 3;

type Annotations = Record<string, AnnotationOptions>;

function tierAnnotations(annotations: Annotations): void {
  for (const tier of Object.values(TIER_RANGE)) {
    const name = tier.league.name.charAt(0) + String(tier.tierType + 1);
    const color = NAMED_CHART_COLORS.get(tier.league.name) ?? "";
    annotations[name] = {
      type: "line",
      yMin: tier.bottomThreshold,
      yMax: tier.bottomThreshold,
      borderColor: changeFullRgbaAlpha(color, 0.4),
      borderWidth: 2,
      adjustScaleRange: false,
      drawTime: "beforeDatasetsDraw",
      label: {
        content: name,
        display: true,
        position: "center",
        backgroundColor: changeFullRgbaAlpha(color, 0.75),
        padding: 3,
        font: { weight: "normal" },
        drawTime: "afterDatasetsDraw",
      },
    };
  }
}

function labelWidth(name: string, padding: number): number {
  return (
    DEFAULT_FONT_SIZE * name.length * LABEL_WIDTH_COEFFICIENT + padding * 2
  );
}

/**
 * Legacy `foldAnnotations`: marks whose labels would overlap the next shown
 * one are folded, approximated from the label length. Shown flags by mark.
 */
function foldMarks(
  marks: readonly TimeMark[],
  padding: number,
  chart: Chart,
): boolean[] {
  const shown = marks.map(() => true);
  const width = chart.width - Y_AXIS_LABEL_OFFSET_PX;
  const zoomed = chart.getZoomedScaleBounds()["x"];
  const labels = chart.data.labels ?? [];
  const xLength =
    zoomed !== undefined
      ? zoomed.max - zoomed.min
      : Number(labels.at(-1)) - Number(labels[0]);
  const xUnitWidth = width / xLength;
  let shownIndex = marks.length - 1;
  for (let i = marks.length - 2; i >= 0; i--) {
    const previous = marks[shownIndex];
    const current = marks[i];
    if (previous === undefined || current === undefined) continue;
    const space = (previous.x - current.x) * xUnitWidth;
    const minSpace =
      labelWidth(current.name, padding) / 2 +
      labelWidth(previous.name, padding) / 2 +
      FOLDING_MIN_SPACE_BETWEEN;
    if (space < minSpace) shown[i] = false;
    else shownIndex = i;
  }
  return shown;
}

function seasonAnnotations(
  annotations: Annotations,
  marks: readonly TimeMark[],
  position: "start" | "end",
  chart: Chart,
): void {
  const shown = foldMarks(marks, SEASON_LABEL_PADDING, chart);
  marks.forEach((mark, i) => {
    annotations[mark.name] = {
      type: "line",
      xMin: mark.x,
      xMax: mark.x,
      borderColor: "rgba(127, 127, 127, 0.3)",
      borderWidth: 1,
      adjustScaleRange: false,
      drawTime: "beforeDatasetsDraw",
      display: shown[i] ?? true,
      label: {
        borderRadius: 3,
        content: mark.name,
        display: true,
        position,
        padding: SEASON_LABEL_PADDING,
        font: { weight: "normal", lineHeight: 1 },
        drawTime: "afterDatasetsDraw",
      },
    };
  });
}

function patchAnnotations(
  annotations: Annotations,
  marks: readonly TimeMark[],
  position: "start" | "end",
  chart: Chart,
): void {
  const shown = foldMarks(marks, PATCH_LABEL_PADDING, chart);
  marks.forEach((mark, i) => {
    annotations[mark.name] = {
      type: "line",
      xMin: mark.x,
      xMax: mark.x,
      borderColor: "rgba(40, 167, 69, 0.4)",
      borderWidth: 1,
      adjustScaleRange: false,
      drawTime: "beforeDatasetsDraw",
      label: {
        content: mark.name,
        display: shown[i] ?? true,
        position,
        padding: PATCH_LABEL_PADDING,
        backgroundColor: "rgba(40, 167, 69, 0.9)",
        font: { weight: "normal" },
        drawTime: "afterDatasetsDraw",
      },
    };
  });
}

/** The annotations of the current chart state. */
export function mmrAnnotations(
  chart: Chart,
  options: MmrAnnotationOptions,
): Annotations {
  const annotations: Annotations = {};
  if (options.tierThresholds) tierAnnotations(annotations);
  seasonAnnotations(
    annotations,
    options.seasons,
    options.yReversed ? "end" : "start",
    chart,
  );
  patchAnnotations(
    annotations,
    options.patches,
    options.yReversed ? "start" : "end",
    chart,
  );
  for (const point of options.leaguePoints) {
    if (!chart.isDatasetVisible(point.dataset)) continue;
    // The point style image replaces the default fill and border.
    const annotation: Partial<PointAnnotationOptions> & { type: "point" } = {
      type: "point",
      pointStyle: leagueChartImage(enumOfId(point.leagueType, LEAGUE)),
      xValue: point.x,
      yValue: point.y,
    };
    annotations[point.name] = annotation as AnnotationOptions;
  }
  return annotations;
}
