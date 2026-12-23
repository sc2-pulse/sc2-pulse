// Team history data of the MMR history section, ported from legacy
// MmrHistory.js (`filterHistory`, `updateHistoryView`,
// `getAdditionalHistoryData`, `decorateMmrPointsIndex`).

import type { ChartTable } from "../../../core/charts/datasets";
import {
  TEAM_HISTORY_HISTORY_COLUMN as HISTORY_COLUMN,
  type TeamHistoryHistoryColumn,
} from "../../../core/domain/enums";
import type { TeamHistory } from "../../../core/queries/teamHistories";

export const MMR_Y_AXES = ["mmr", "percent-region"] as const;
export type MmrYAxis = (typeof MMR_Y_AXES)[number];

type HistoryColumnName = TeamHistoryHistoryColumn["fullName"];
type Values = readonly (number | null)[];

/** One team's history: points ordered by time, one value per column. */
export interface TeamHistoryData {
  readonly legacyUid: string;
  readonly columns: Readonly<Partial<Record<HistoryColumnName, Values>>>;
  readonly length: number;
}

export function toTeamHistoryData(
  histories: readonly TeamHistory[],
): TeamHistoryData[] {
  return histories.map((history) => {
    const columns: Partial<Record<HistoryColumnName, Values>> = {};
    for (const [name, values] of Object.entries(history.history)) {
      // SOURCE (strings) is never requested.
      if (Array.isArray(values))
        columns[name as HistoryColumnName] = values as Values;
    }
    return {
      legacyUid: history.staticData.LEGACY_UID ?? "",
      columns,
      length: columns.TIMESTAMP?.length ?? 0,
    };
  });
}

export function historyValue(
  history: TeamHistoryData,
  column: TeamHistoryHistoryColumn,
  index: number,
): number | null {
  return history.columns[column.fullName]?.[index] ?? null;
}

/** Epoch seconds of a point. */
export function historyTimestamp(
  history: TeamHistoryData,
  index: number,
): number {
  return historyValue(history, HISTORY_COLUMN.TIMESTAMP, index) ?? 0;
}

interface YAxisOperations {
  readonly value: (history: TeamHistoryData, index: number) => number | null;
  /** The best of the values. */
  readonly best: (values: number[]) => number;
  readonly compareBest: (a: number, b: number) => number;
  readonly columns: readonly TeamHistoryHistoryColumn[];
}

// Legacy `MMR_Y_VALUE_OPERATIONS` and `MMR_Y_REQUIRED_HISTORY_COLUMNS`.
const Y_AXIS_OPERATIONS: Readonly<Record<MmrYAxis, YAxisOperations>> = {
  mmr: {
    value: (history, index) =>
      historyValue(history, HISTORY_COLUMN.RATING, index),
    best: (values) => Math.max(...values),
    compareBest: (a, b) => b - a,
    columns: [HISTORY_COLUMN.TIMESTAMP, HISTORY_COLUMN.RATING],
  },
  "percent-region": {
    value: (history, index) => {
      const rank = historyValue(history, HISTORY_COLUMN.REGION_RANK, index);
      if (rank === null) return null;
      const teamCount =
        historyValue(history, HISTORY_COLUMN.REGION_TEAM_COUNT, index) ?? 0;
      return (rank / teamCount) * 100;
    },
    best: (values) => Math.min(...values),
    compareBest: (a, b) => a - b,
    columns: [
      HISTORY_COLUMN.TIMESTAMP,
      HISTORY_COLUMN.REGION_RANK,
      HISTORY_COLUMN.REGION_TEAM_COUNT,
    ],
  },
};

export function yValue(
  yAxis: MmrYAxis,
  history: TeamHistoryData,
  index: number,
): number | null {
  return Y_AXIS_OPERATIONS[yAxis].value(history, index);
}

/** What the loaded history shows; changes of the rest only refilter. */
export interface HistoryFilters {
  readonly yAxis: MmrYAxis;
  readonly endOfSeason: boolean;
  readonly showLeagues: boolean;
  /** The best race's history only (the character MMR tab). */
  readonly bestRaceOnly: boolean;
}

const DEPTH_MAX = 10000;

/** "" or a day count 1-10000 (the input's range); null for others. */
export function parseDepth(raw: string): number | "" | null {
  if (raw === "") return "";
  if (!/^\d+$/.test(raw)) return null;
  const days = Number(raw);
  return days >= 1 && days <= DEPTH_MAX ? days : null;
}

/** History columns the filters need (legacy `updateHistory`). */
export function requiredHistoryColumns(
  filters: Pick<HistoryFilters, "yAxis" | "showLeagues" | "endOfSeason">,
): TeamHistoryHistoryColumn[] {
  const columns = new Set(Y_AXIS_OPERATIONS[filters.yAxis].columns);
  if (filters.showLeagues) columns.add(HISTORY_COLUMN.LEAGUE_TYPE);
  if (filters.endOfSeason) columns.add(HISTORY_COLUMN.SEASON);
  return [...columns];
}

/** All columns a tooltip shows; fetched for points that lack them. */
export const COMPLETE_HISTORY_COLUMNS: readonly TeamHistoryHistoryColumn[] = [
  HISTORY_COLUMN.TIMESTAMP,
  HISTORY_COLUMN.RATING,
  HISTORY_COLUMN.GAMES,
  HISTORY_COLUMN.WINS,
  HISTORY_COLUMN.LEAGUE_TYPE,
  HISTORY_COLUMN.TIER_TYPE,
  HISTORY_COLUMN.GLOBAL_RANK,
  HISTORY_COLUMN.REGION_RANK,
  HISTORY_COLUMN.LEAGUE_RANK,
  HISTORY_COLUMN.GLOBAL_TEAM_COUNT,
  HISTORY_COLUMN.REGION_TEAM_COUNT,
  HISTORY_COLUMN.LEAGUE_TEAM_COUNT,
  HISTORY_COLUMN.SEASON,
];

function selectPoints(
  history: TeamHistoryData,
  indexes: readonly number[],
): TeamHistoryData {
  const columns: Partial<Record<HistoryColumnName, Values>> = {};
  for (const [name, values] of Object.entries(history.columns))
    columns[name as HistoryColumnName] = indexes.map((i) => values[i] ?? null);
  return { ...history, columns, length: indexes.length };
}

/** The last point of every season (legacy `filterHistoryLastSeason`). */
export function lastSeasonPoints(history: TeamHistoryData): TeamHistoryData {
  const seasons = history.columns.SEASON;
  if (seasons === undefined) return history;
  const indexes: number[] = [];
  for (let i = 0; i < seasons.length; i++)
    if (i + 1 === seasons.length || seasons[i] !== seasons[i + 1])
      indexes.push(i);
  return selectPoints(history, indexes);
}

/** The history with the best value (legacy `filterHistoryBestRace`). */
function bestHistory(
  histories: readonly TeamHistoryData[],
  yAxis: MmrYAxis,
): TeamHistoryData[] {
  if (histories.length <= 1) return [...histories];
  const operations = Y_AXIS_OPERATIONS[yAxis];
  const best = histories
    .map((history) => {
      const values: number[] = [];
      for (let i = 0; i < history.length; i++) {
        const value = operations.value(history, i);
        if (value !== null) values.push(value);
      }
      return [history, operations.best(values)] as const;
    })
    .sort((a, b) => operations.compareBest(a[1], b[1]))[0];
  return best === undefined ? [] : [best[0]];
}

/** Legacy `filterHistory`, applied to the loaded histories. */
export function filterHistories(
  histories: readonly TeamHistoryData[],
  filters: HistoryFilters,
): TeamHistoryData[] {
  const filtered = filters.endOfSeason
    ? histories.map(lastSeasonPoints)
    : [...histories];
  return filters.bestRaceOnly ? bestHistory(filtered, filters.yAxis) : filtered;
}

export function historyEntryCount(
  histories: readonly TeamHistoryData[],
): number {
  return histories.reduce((sum, history) => sum + history.length, 0);
}

/** Where a chart point comes from: a team's history and its point. */
export interface HistoryPoint {
  readonly history: TeamHistoryData;
  readonly index: number;
}

export interface MmrChartData<L extends number | string> {
  readonly table: ChartTable<L>;
  /** points[dataset][row]; null where the team has no point. */
  readonly points: readonly (readonly (HistoryPoint | null)[])[];
}

export interface MmrChartOptions<L extends number | string> {
  readonly yAxis: MmrYAxis;
  /** Dataset labels: one per team, legacy keyed datasets by it. */
  readonly teamName: (legacyUid: string) => string;
  /** Legacy sorted 1v1 races; others by the first letter, descending. */
  readonly compareHeaders?: ((a: string, b: string) => number) | undefined;
  /** x values from epoch seconds. */
  readonly rowHeader: (timestamp: number) => L;
}

/** Legacy `TableUtil.updateVirtualColRowTable` default header order. */
export function compareFirstLetterDescending(a: string, b: string): number {
  return b.charAt(0).localeCompare(a.charAt(0));
}

/**
 * Rows by timestamp ascending (legacy object keys of epoch seconds iterate
 * in ascending order), a dataset per team (legacy `updateHistoryView`).
 */
export function mmrChartData<L extends number | string>(
  histories: readonly TeamHistoryData[],
  options: MmrChartOptions<L>,
): MmrChartData<L> {
  const rows = new Map<number, Map<string, HistoryPoint>>();
  for (const history of histories) {
    const name = options.teamName(history.legacyUid);
    for (let index = 0; index < history.length; index++) {
      const timestamp = historyTimestamp(history, index);
      let row = rows.get(timestamp);
      if (row === undefined) {
        row = new Map();
        rows.set(timestamp, row);
      }
      row.set(name, { history, index });
    }
  }
  const timestamps = [...rows.keys()].sort((a, b) => a - b);
  const headers = [
    ...new Set(
      timestamps.flatMap((timestamp) => [
        ...(rows.get(timestamp)?.keys() ?? []),
      ]),
    ),
  ].sort(options.compareHeaders ?? compareFirstLetterDescending);
  const points = headers.map((header) =>
    timestamps.map((timestamp) => rows.get(timestamp)?.get(header) ?? null),
  );
  return {
    table: {
      headers,
      rowHeaders: timestamps.map(options.rowHeader),
      values: points.map((datasetPoints) =>
        datasetPoints.map((point) =>
          point === null
            ? null
            : yValue(options.yAxis, point.history, point.index),
        ),
      ),
    },
    points,
  };
}

/** A league change point, marked with the league icon. */
export interface LeaguePoint<L extends number | string> {
  readonly name: string;
  readonly dataset: number;
  readonly leagueType: number;
  readonly x: L;
  readonly y: number;
}

/** Legacy `decorateMmrPointsIndex`: the first point of every league. */
export function leaguePoints<L extends number | string>(
  data: MmrChartData<L>,
): LeaguePoint<L>[] {
  const result: LeaguePoint<L>[] = [];
  data.points.forEach((datasetPoints, dataset) => {
    const header = data.table.headers[dataset] ?? "";
    let previousLeague: number | null = null;
    datasetPoints.forEach((point, row) => {
      if (point === null) return;
      const leagueType = historyValue(
        point.history,
        HISTORY_COLUMN.LEAGUE_TYPE,
        point.index,
      );
      const y = data.table.values[dataset]?.[row] ?? null;
      const x = data.table.rowHeaders[row];
      if (
        leagueType === previousLeague ||
        leagueType === null ||
        y === null ||
        !Number.isFinite(y) ||
        x === undefined
      )
        return;
      result.push({
        name: `league-${header}-${String(point.index)}`,
        dataset,
        leagueType,
        x,
        y,
      });
      previousLeague = leagueType;
    });
  });
  return result;
}

/** Complete points fetched for tooltips, by legacy uid and epoch second. */
export type CompletePoints = ReadonlyMap<
  string,
  ReadonlyMap<number, TeamHistoryData>
>;

/**
 * A point's tooltip values: the fetched complete point if there is one
 * (legacy copied it over the point), else the loaded columns.
 */
export function pointValue(
  point: HistoryPoint,
  column: TeamHistoryHistoryColumn,
  complete: CompletePoints,
): number | null {
  const completePoint = complete
    .get(point.history.legacyUid)
    ?.get(historyTimestamp(point.history, point.index));
  return completePoint !== undefined
    ? historyValue(completePoint, column, 0)
    : historyValue(point.history, column, point.index);
}

/** Legacy `isHistoryEntryComplete`. */
export function isCompletePoint(
  point: HistoryPoint,
  complete: CompletePoints,
): boolean {
  return (
    historyValue(
      point.history,
      HISTORY_COLUMN.GLOBAL_TEAM_COUNT,
      point.index,
    ) !== null ||
    complete
      .get(point.history.legacyUid)
      ?.has(historyTimestamp(point.history, point.index)) === true
  );
}

/** The fetched complete histories as single points. */
export function completePoints(
  histories: readonly TeamHistoryData[],
): Map<string, Map<number, TeamHistoryData>> {
  const result = new Map<string, Map<number, TeamHistoryData>>();
  for (const history of histories) {
    const points = new Map<number, TeamHistoryData>();
    for (let index = 0; index < history.length; index++)
      points.set(
        historyTimestamp(history, index),
        selectPoints(history, [index]),
      );
    result.set(history.legacyUid, points);
  }
  return result;
}

/** Merges fetched complete points into the known ones. */
export function mergeCompletePoints(
  known: CompletePoints,
  fetched: ReadonlyMap<string, ReadonlyMap<number, TeamHistoryData>>,
): CompletePoints {
  const result = new Map(known);
  for (const [legacyUid, points] of fetched)
    result.set(
      legacyUid,
      new Map([...(known.get(legacyUid) ?? []), ...points]),
    );
  return result;
}
