// The match-up × map summary matrix (legacy MatrixUI and StatsUtil
// `addMapFilmSummaryRaceColors`, `setMapFilmHighlight`): totals, cell
// highlight ranges and colors. Rendering is in the components.

import { addObjects } from "../../../core/domain/collections";
import { RACE, type Race, type Theme } from "../../../core/domain/enums";
import { changeFullRgbaAlpha, divideColor } from "../../../core/theme/colors";
import { mapFrame, type MapFrame, type MatchUpSummary } from "./matchUp";

export const TOTAL = "Total";

export type MatrixParameter = "winRate" | "games";

export interface Matrix {
  /** "Total", then map names in alphabetical order. */
  readonly categories: readonly string[];
  /** "Total", then match-ups. */
  readonly series: readonly string[];
  /** cells[series][category]; row and column 0 are totals, gaps undefined. */
  readonly cells: readonly (readonly (MapFrame | undefined)[])[];
  /** Match-ups by series index - 1. */
  readonly data: readonly MatchUpSummary[];
}

const EMPTY_FRAME: MapFrame = { wins: null, games: null, winRate: null };

function total(frames: readonly (MapFrame | undefined)[]): MapFrame {
  return mapFrame(
    addObjects(
      frames
        .filter((frame) => frame !== undefined)
        .map((frame) => ({ wins: frame.wins, games: frame.games })),
      ["wins", "games"],
    ),
  );
}

/**
 * Totals of every match-up and map. The total win rate of a map is 50% by
 * definition (both sides of every match are counted).
 */
export function matchUpMatrix(summary: readonly MatchUpSummary[]): Matrix {
  const categories = [
    TOTAL,
    ...[
      ...new Set(
        summary.flatMap((s) => s.values).map((value) => value.category),
      ),
    ].sort(),
  ];
  const categoryIndex = new Map<string, number>(
    categories.map((c, i) => [c, i]),
  );
  const rows = summary.map((series) => {
    const row = new Array<MapFrame | undefined>(categories.length);
    row[0] = EMPTY_FRAME;
    for (const { category, value } of series.values)
      row[categoryIndex.get(category) ?? 0] = value;
    return row;
  });
  const totalsRow = categories.map((_, i) => total(rows.map((row) => row[i])));
  const cells = [totalsRow, ...rows].map(
    (row, rowIndex): (MapFrame | undefined)[] => {
      const withTotal = [total(row), ...Array.from(row).slice(1)];
      return rowIndex === 0
        ? withTotal.map((frame) =>
            frame === undefined ? undefined : { ...frame, winRate: 50 },
          )
        : withTotal;
    },
  );
  return {
    categories,
    series: [TOTAL, ...summary.map((s) => s.name)],
    cells,
    data: summary,
  };
}

type CellType = "summaryCell" | "summaryRow" | "summaryColumn" | "data";

function cellType(rowIndex: number, columnIndex: number): CellType {
  if (rowIndex === 0) return columnIndex === 0 ? "summaryCell" : "summaryRow";
  return columnIndex === 0 ? "summaryColumn" : "data";
}

interface HighlightRange {
  readonly mid: number;
  readonly minSize: number;
  readonly maxSize: number;
}

export interface Highlight {
  readonly parameter: MatrixParameter;
  /** Null: the cells' extremes. */
  readonly min: number | null;
  readonly mid: number;
  readonly max: number | null;
  /** Race colors of the match-up, red/green otherwise. */
  readonly useDataColors: boolean;
}

/** Win rate: red/green or race colors around 50; games: intensity from 0. */
export function matrixHighlight(
  parameter: MatrixParameter,
  winRateThreshold: number,
  raceColors: boolean,
): Highlight {
  return parameter === "winRate"
    ? {
        parameter,
        min: 50 - winRateThreshold,
        mid: 50,
        max: 50 + winRateThreshold,
        useDataColors: raceColors,
      }
    : { parameter, min: 0, mid: 0, max: null, useDataColors: false };
}

function highlightRanges(
  matrix: Matrix,
  highlight: Highlight,
): Map<CellType, HighlightRange> {
  const values = new Map<CellType, number[]>();
  matrix.cells.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      if (cell === undefined) return;
      const type = cellType(rowIndex, columnIndex);
      // Legacy Math.min/max counted nulls as 0.
      values.set(type, [
        ...(values.get(type) ?? []),
        Number(cell[highlight.parameter]),
      ]);
    });
  });
  const ranges = new Map<CellType, HighlightRange>();
  for (const [type, typeValues] of values) {
    const min = highlight.min ?? Math.min(...typeValues);
    const max = highlight.max ?? Math.max(...typeValues);
    const sizes = {
      minSize: highlight.mid - min,
      maxSize: max - highlight.mid,
    };
    // The total cell is neutral: its own value is the middle.
    const mid =
      type === "summaryCell" ? (typeValues[0] ?? highlight.mid) : highlight.mid;
    ranges.set(type, { mid, ...sizes });
  }
  return ranges;
}

export interface HighlightColors {
  readonly negative: string;
  readonly neutral: string;
  readonly positive: string;
}

interface BackgroundColors {
  readonly light: { readonly negative: string; readonly positive: string };
  readonly dark: { readonly negative: string; readonly positive: string };
}

const HIGHLIGHT_MAX_OPACITY = 0.4;
const NEUTRAL_COLOR = "rgba(128, 128, 128)";
const DEFAULT_COLORS: HighlightColors = {
  negative: "rgba(220, 53, 69)",
  neutral: NEUTRAL_COLOR,
  positive: "rgba(40, 167, 69)",
};
const DEFAULT_BACKGROUND_COLORS: BackgroundColors = {
  dark: { negative: "rgba(110, 26, 35, 1)", positive: "rgba(20, 83, 35, 1)" },
  light: {
    negative: "rgba(220, 53, 69, 1)",
    positive: "rgba(40, 167, 69, 1)",
  },
};

const RACE_COLORS: ReadonlyMap<Race, string> = new Map<Race, string>([
  [RACE.TERRAN, "rgba(53, 123, 167, 1)"],
  [RACE.PROTOSS, "rgba(167, 150, 2, 1)"],
  [RACE.ZERG, "rgba(167, 40, 167, 1)"],
  [RACE.RANDOM, "rgba(128, 128, 128, 1)"],
]);
const RACE_LIGHT_BACKGROUND_COLORS: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>([
  [RACE.TERRAN, "rgba(53, 123, 255, 1)"],
  [RACE.PROTOSS, "rgba(255, 192, 0, 1)"],
  [RACE.ZERG, "rgba(255, 40, 255, 1)"],
  [RACE.RANDOM, "rgba(128, 128, 128, 1)"],
]);
const RACE_DARK_BACKGROUND_COLORS: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>(
  Array.from(RACE_LIGHT_BACKGROUND_COLORS, ([race, color]) => [
    race,
    divideColor(color, race === RACE.RANDOM ? 1.1 : 2),
  ]),
);

function raceColor(colors: ReadonlyMap<Race, string>, race: Race): string {
  return colors.get(race) ?? NEUTRAL_COLOR;
}

function seriesColors(series: MatchUpSummary): {
  colors: HighlightColors;
  backgroundColors: BackgroundColors;
} {
  return {
    colors: {
      negative: raceColor(RACE_COLORS, series.versusRace),
      neutral: NEUTRAL_COLOR,
      positive: raceColor(RACE_COLORS, series.race),
    },
    backgroundColors: {
      light: {
        negative: raceColor(RACE_LIGHT_BACKGROUND_COLORS, series.versusRace),
        positive: raceColor(RACE_LIGHT_BACKGROUND_COLORS, series.race),
      },
      dark: {
        negative: raceColor(RACE_DARK_BACKGROUND_COLORS, series.versusRace),
        positive: raceColor(RACE_DARK_BACKGROUND_COLORS, series.race),
      },
    },
  };
}

export interface CellStyle {
  readonly backgroundColor: string;
  readonly color: string;
}

/** Styles of highlighted cells by [series][category]; null cells have none. */
export function matrixCellStyles(
  matrix: Matrix,
  highlight: Highlight,
  theme: Theme,
): (CellStyle | undefined)[][] {
  const ranges = highlightRanges(matrix, highlight);
  return matrix.cells.map((row, rowIndex) => {
    const data = rowIndex === 0 ? undefined : matrix.data[rowIndex - 1];
    const { colors, backgroundColors } =
      highlight.useDataColors && data !== undefined
        ? seriesColors(data)
        : {
            colors: DEFAULT_COLORS,
            backgroundColors: DEFAULT_BACKGROUND_COLORS,
          };
    return row.map((cell, columnIndex) => {
      const value = cell?.[highlight.parameter];
      const range = ranges.get(cellType(rowIndex, columnIndex));
      if (value == null || range === undefined) return undefined;
      const diff = value - range.mid;
      const size = diff < 0 ? range.minSize : range.maxSize;
      const opacity = Math.min(
        (Math.abs(diff) / size) * HIGHLIGHT_MAX_OPACITY,
        HIGHLIGHT_MAX_OPACITY,
      );
      const background =
        backgroundColors[theme.name][diff < 0 ? "negative" : "positive"];
      return {
        backgroundColor: changeFullRgbaAlpha(background, opacity),
        color:
          diff === 0
            ? colors.neutral
            : diff < 0
              ? colors.negative
              : colors.positive,
      };
    });
  });
}
