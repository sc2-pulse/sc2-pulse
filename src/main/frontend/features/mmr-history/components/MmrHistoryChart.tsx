import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  THICK_LINE_BORDER_WIDTH,
  THIN_LINE_BORDER_WIDTH,
  type LineStyle,
} from "../../../core/charts/datasets";
import { enumOfId } from "../../../core/domain/enumUtil";
import {
  LEAGUE,
  TEAM_HISTORY_HISTORY_COLUMN as COLUMN,
} from "../../../core/domain/enums";
import type { LadderPatch } from "../../../core/domain/patches";
import { indexSeasons } from "../../../core/domain/seasons";
import { seasonsQuery } from "../../../core/queries/seasons";
import {
  CHART_MMR_TOOLTIP_LAYOUT,
  type MmrHistorySettings,
} from "../../../core/settings/keys";
import { parseIsoDateOrDateTime } from "../../../core/time/isoDate";
import { useApiClient } from "../../../ui/api";
import { Chart, type CustomChartTooltip } from "../../../ui/chart/Chart";
import { classNames } from "../../../ui/classNames";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import {
  LegendColor,
  type ChartTooltipState,
} from "../../../ui/chart/ChartTooltip";
import { LeagueIcons } from "../../../ui/LeagueIcons";
import { useFormats } from "../../../ui/formats";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import type { Formats } from "../../../core/domain/format";
import type { LoadedHistory, MmrHistoryParameters } from "../controller";
import {
  isCompletePoint,
  leaguePoints,
  mmrChartData,
  pointValue,
  type CompletePoints,
  type HistoryPoint,
  type MmrChartData,
} from "../model/history";
import {
  mmrAnnotations,
  PATCH_ANNOTATION_BUILD_MIN,
  type TimeMark,
} from "../../../ui/chart/mmrAnnotations";

const PLACEHOLDER = "-";

export interface MmrHistoryChartProps {
  prefix: string;
  keys: MmrHistorySettings;
  teamNameHeader: string;
  /** Null before the first load and while reloading. */
  history: LoadedHistory | null;
  parameters: MmrHistoryParameters | null;
  complete: CompletePoints;
  /** Loaded patches (the controller loads them while shown). */
  patches: readonly LadderPatch[] | null;
  teamName: (legacyUid: string) => string;
  /** Region of the season and patch marks. */
  region: string;
  onHoverPoint: (point: HistoryPoint | null) => void;
}

// Legacy `fragments/section :: chartjs` of the MMR history (`updateHistoryView`,
// ChartUtil MMR options): created with the first history, hidden while
// reloading.
export function MmrHistoryChart(props: MmrHistoryChartProps) {
  const { prefix, history, parameters } = props;
  // Legacy created the chart (and its zoom control) with the first history.
  const [created, setCreated] = useState(false);
  if (history !== null && !created) setCreated(true);
  if (!created)
    return (
      <div className="container-chart-outer">
        <div className="container-chart-components" />
        {/* Legacy: an empty canvas until the first load hides it. The page
            keeps its legacy height while the browser scrolls to the tab pane
            that legacy startup puts in the URL. */}
        <div
          id={`${prefix}-chart-container`}
          className={classNames(
            "container-chart",
            parameters !== null && "d-none",
          )}
        >
          <canvas id={`${prefix}-chart`} className="c-chart" />
        </div>
      </div>
    );
  return <LoadedMmrHistoryChart {...props} />;
}

function LoadedMmrHistoryChart({
  prefix,
  keys,
  teamNameHeader,
  history,
  parameters,
  complete,
  patches: loadedPatches,
  teamName,
  region,
  onHoverPoint,
}: MmrHistoryChartProps) {
  const formats = useFormats();
  const timeAxis = useSetting(keys.timeAxis);
  const zoom = useSetting(keys.zoom);
  const tierThresholdsSetting = useSetting(keys.tierThresholds);
  const seasonsSetting = useSetting(keys.seasons);
  const patchesSetting = useSetting(keys.patches);
  const tooltipLayout = useSetting(CHART_MMR_TOOLTIP_LAYOUT);
  const yAxis = parameters?.yAxis ?? "mmr";
  const topPercent = yAxis === "percent-region";
  const tierThresholds = tierThresholdsSetting && topPercent;

  const data: MmrChartData<number | string> | null = useMemo(
    () =>
      history === null
        ? null
        : mmrChartData<number | string>(history.shown, {
            yAxis,
            teamName,
            rowHeader: timeAxis
              ? (timestamp) => timestamp * 1000
              : (timestamp) => formats.dateTime.format(timestamp * 1000),
          }),
    [history, yAxis, teamName, timeAxis, formats],
  );
  const seasons = useSeasonMarks(region, seasonsSetting && timeAxis);
  const patchMarks = usePatchMarks(
    loadedPatches,
    region,
    patchesSetting && timeAxis,
  );
  const points = useMemo(
    () =>
      data !== null && parameters?.showLeagues === true
        ? leaguePoints(data)
        : [],
    [data, parameters?.showLeagues],
  );
  const annotations = useCallback(
    (chart: Parameters<typeof mmrAnnotations>[0]) =>
      mmrAnnotations(chart, {
        tierThresholds,
        seasons,
        patches: patchMarks,
        leaguePoints: points,
        yReversed: topPercent,
      }),
    [tierThresholds, seasons, patchMarks, points, topPercent],
  );
  const lineStyle: LineStyle = useMemo(
    () => ({
      borderWidth: tierThresholds
        ? THICK_LINE_BORDER_WIDTH
        : THIN_LINE_BORDER_WIDTH,
      pointRadius: 0,
    }),
    [tierThresholds],
  );
  const spec: ChartSpec = useMemo(
    () => ({
      kind: "line",
      stacked: false,
      xType: timeAxis ? "time" : "category",
      zoom: "xy",
      xTitle: "Date",
      yTitle: "MMR",
      fast: true,
    }),
    [timeAxis],
  );
  const tooltip: CustomChartTooltip = useMemo(
    () => ({
      layout: tooltipLayout,
      render: (state) =>
        data === null ? null : (
          <MmrTooltipTable
            state={state}
            data={data}
            complete={complete}
            headers={[teamNameHeader, ...TOOLTIP_HEADERS]}
            layout={tooltipLayout}
            formats={formats}
          />
        ),
    }),
    [tooltipLayout, data, complete, teamNameHeader, formats],
  );

  return (
    <Chart
      // The x scale type is fixed per chart instance.
      key={spec.xType}
      id={prefix}
      spec={spec}
      table={data?.table ?? null}
      containerClassName={history === null ? "d-none" : undefined}
      // Legacy "Zoom" means a y axis fitting the data, not starting at zero.
      beginAtZero={!zoom}
      yRange={topPercent && !zoom ? { min: 0, max: 100 } : undefined}
      yReversed={topPercent}
      yGrid={!tierThresholds}
      lineStyle={lineStyle}
      annotations={annotations}
      tooltip={tooltip}
      onHoverPoints={(rows) => {
        const hovered = (rows ?? [])
          .map((row) => data?.points[row.datasetIndex]?.[row.dataIndex])
          .filter((point) => point != null);
        onHoverPoint(
          hovered.find((point) => !isCompletePoint(point, complete)) ?? null,
        );
      }}
    />
  );
}

/** Legacy `data-chart-tooltip-table-headers` after the team header. */
const TOOLTIP_HEADERS = [
  "Season",
  "League",
  "MMR",
  "Games/W%",
  "Global Rank",
  "Region rank",
  "League rank",
] as const;

function useSeasonMarks(region: string, enabled: boolean): TimeMark[] {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const { data } = useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
    enabled,
  });
  return useMemo(() => {
    if (!enabled || data === undefined || data.length === 0) return [];
    const regionSeasons = indexSeasons(data).byRegion.get(region);
    return [...(regionSeasons?.values() ?? [])].flatMap(([season]) =>
      season === undefined
        ? []
        : [
            {
              name: String(season.pulseSeasonId),
              x: parseIsoDateOrDateTime(season.start).getTime(),
            },
          ],
    );
  }, [enabled, data, region]);
}

function usePatchMarks(
  patches: readonly LadderPatch[] | null,
  region: string,
  enabled: boolean,
): TimeMark[] {
  return useMemo(() => {
    if (!enabled || patches === null) return [];
    return patches
      .flatMap(({ patch, releases }) => {
        if (
          patch == null ||
          patch.build < PATCH_ANNOTATION_BUILD_MIN ||
          patch.versus !== true
        )
          return [];
        const release =
          releases?.[region] ?? Object.values(releases ?? {})[0] ?? null;
        return [
          {
            name: patch.version,
            x: release === null ? Number.NaN : Date.parse(release),
          },
        ];
      })
      .sort((a, b) => a.x - b.x);
  }, [enabled, patches, region]);
}

interface MmrTooltipTableProps {
  state: ChartTooltipState;
  data: MmrChartData<number | string>;
  complete: CompletePoints;
  headers: readonly string[];
  layout: "vertical" | "horizontal";
  formats: Formats;
}

// Legacy `appendVerticalTooltipData`/`appendHorizontalTooltipData` with
// `MmrHistory.getAdditionalHistoryData` lines.
function MmrTooltipTable({
  state,
  data,
  complete,
  headers,
  layout,
  formats,
}: MmrTooltipTableProps) {
  const columns = state.rows.map((row) => {
    const point = data.points[row.datasetIndex]?.[row.dataIndex] ?? null;
    return {
      key: `${String(row.datasetIndex)}-${String(row.dataIndex)}`,
      color: row.color,
      lines: [
        row.label,
        ...(point === null ? [] : tooltipLines(point, complete, formats)),
      ],
    };
  });
  if (layout === "horizontal")
    return (
      <>
        <thead>
          <tr>
            <th scope="row">L</th>
            {headers.map((header) => (
              <th key={header} scope="row">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.key}>
              <td>
                <LegendColor color={column.color} />
              </td>
              {column.lines.map((line, index) => (
                <td key={index}>{line}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </>
    );
  const lineCount = columns[0]?.lines.length ?? 0;
  return (
    <>
      <thead>
        <tr>
          {headers.length === lineCount && <th scope="row">L</th>}
          {columns.map((column) => (
            <th key={column.key} scope="row">
              <LegendColor color={column.color} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: lineCount }, (_, index) => (
          <tr key={index}>
            {headers.length > 0 && <th scope="row">{headers[index]}</th>}
            {columns.map((column) => (
              <td key={column.key}>{column.lines[index]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </>
  );
}

function tooltipLines(
  point: HistoryPoint,
  complete: CompletePoints,
  formats: Formats,
): ReactNode[] {
  const value = (column: (typeof COLUMN)[keyof typeof COLUMN]) =>
    pointValue(point, column, complete);
  // Legacy `value || "-"`: 0 shows the placeholder too.
  const text = (column: (typeof COLUMN)[keyof typeof COLUMN]) => {
    const columnValue = value(column);
    return columnValue === null || columnValue === 0
      ? PLACEHOLDER
      : columnValue;
  };
  const leagueType = value(COLUMN.LEAGUE_TYPE);
  return [
    text(COLUMN.SEASON),
    leagueType === null ? (
      PLACEHOLDER
    ) : (
      <LeagueIcons
        league={enumOfId(leagueType, LEAGUE)}
        tierType={value(COLUMN.TIER_TYPE)}
      />
    ),
    text(COLUMN.RATING),
    <Games key="games" games={value(COLUMN.GAMES)} wins={value(COLUMN.WINS)} />,
    <Rank
      key="global"
      rank={value(COLUMN.GLOBAL_RANK)}
      teamCount={value(COLUMN.GLOBAL_TEAM_COUNT)}
      formats={formats}
    />,
    <Rank
      key="region"
      rank={value(COLUMN.REGION_RANK)}
      teamCount={value(COLUMN.REGION_TEAM_COUNT)}
      formats={formats}
    />,
    <Rank
      key="league"
      rank={value(COLUMN.LEAGUE_RANK)}
      teamCount={value(COLUMN.LEAGUE_TEAM_COUNT)}
      formats={formats}
    />,
  ];
}

// Legacy `createHistoryGames`.
function Games({ games, wins }: { games: number | null; wins: number | null }) {
  if (games === null)
    return <TwoLines first={PLACEHOLDER} second={PLACEHOLDER} />;
  return (
    <TwoLines
      first={games}
      second={
        wins === null
          ? PLACEHOLDER
          : `${String(Math.round((wins / games) * 100))}%`
      }
    />
  );
}

// Legacy `createHistoryRank`.
function Rank({
  rank,
  teamCount,
  formats,
}: {
  rank: number | null;
  teamCount: number | null;
  formats: Formats;
}) {
  if (rank === null || teamCount === null)
    return (
      <TwoLines
        className="tooltip-mmr-rank"
        first={PLACEHOLDER}
        second={PLACEHOLDER}
      />
    );
  return (
    <TwoLines
      className="tooltip-mmr-rank"
      first={`${formats.number.format(rank)}/${formats.number.format(teamCount)}`}
      second={`(${formats.decimal.format((rank / teamCount) * 100)}%)`}
    />
  );
}

function TwoLines({
  first,
  second,
  className,
}: {
  first: ReactNode;
  second: ReactNode;
  className?: string;
}) {
  return (
    <span className={className}>
      {first}
      <br />
      {second}
    </span>
  );
}
