import {
  skipToken,
  useQueries,
  useQuery,
  useQueryClient,
  type UndefinedInitialDataOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LOADING_STATUS,
  type LoadingStatus,
  type TeamHistoryHistoryColumn,
} from "../../../core/domain/enums";
import type { QueryDefinition } from "../../../core/queries/query";
import type { MmrHistorySettings } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { perOpen, queryLoadingStatus } from "../../../ui/queryStatus";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useDebouncedValue } from "../../../ui/useDebouncedValue";
import {
  filterHistories,
  historyTimestamp,
  isCompletePoint,
  mergeCompletePoints,
  parseDepth,
  requiredHistoryColumns,
  type CompletePoints,
  type HistoryFilters,
  type HistoryPoint,
} from "../model/history";
import type { SummaryRow } from "../model/summary";
import {
  completeYearQuery,
  mmrHistoriesQuery,
  mmrSummariesQuery,
  type MmrHistories,
  type MmrQueueData,
} from "../queries";

/** Legacy `ElementUtil.INPUT_TIMEOUT`: depth input changes apply after it. */
export const DEPTH_INPUT_TIMEOUT_MILLIS = 1000;
/** Legacy `MMR_HISTORY_COMPLETE_POINT_TIMEOUT`. */
export const COMPLETE_POINT_TIMEOUT_MILLIS = 100;

const NO_COMPLETE_POINTS: CompletePoints = new Map();

export interface MmrHistoryView {
  readonly filters: HistoryFilters;
  /** Filtered; null before the first load, while loading and after failures. */
  readonly history: MmrHistories | null;
  readonly historyStatus: LoadingStatus;
  readonly summary: readonly SummaryRow[] | null;
  readonly summaryStatus: LoadingStatus;
  /** Tooltip points fetched with all columns. */
  readonly complete: CompletePoints;
  /** A hovered point; incomplete ones are completed after a delay. */
  readonly hoverPoint: (point: HistoryPoint | null) => void;
}

/**
 * The MMR history of the teams by the form's settings (legacy MmrHistory.js).
 * Its queries' keys have everything a request depends on, so an outdated
 * answer never replaces a newer one; settings that need no other data only
 * filter. The query client reports failures.
 *
 * @param teams null if there are none (yet)
 * @param enabled false while nothing should be loaded, e.g. an inactive tab;
 * loaded data stays
 */
export function useMmrHistory(
  keys: MmrHistorySettings,
  teams: MmrQueueData | null,
  enabled: boolean,
): MmrHistoryView {
  const queryClient = useQueryClient();
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const yAxis = useSetting(keys.yAxis);
  const endOfSeason = useSetting(keys.endOfSeason);
  const showLeagues = useSetting(keys.leagues);
  const bestRaceOnly = useSetting(keys.bestRace);
  const filters: HistoryFilters = useMemo(
    () => ({ yAxis, endOfSeason, showLeagues, bestRaceOnly }),
    [yAxis, endOfSeason, showLeagues, bestRaceOnly],
  );
  const depth = useDepth(keys);
  const columns = useHistoryColumns(filters);
  const histories = useQuery({
    ...loadOptions(
      teams,
      (shown) => mmrHistoriesQuery(client, shown, depth, columns),
      "histories",
    ),
    enabled,
  });
  const summaries = useQuery({
    ...loadOptions(
      teams,
      (shown) =>
        mmrSummariesQuery(
          queryClient,
          client,
          applicationVersion,
          shown,
          depth,
        ),
      "summaries",
    ),
    enabled,
  });
  const loaded = histories.data;
  const history = useMemo(
    () =>
      loaded === undefined
        ? null
        : { ...loaded, histories: filterHistories(loaded.histories, filters) },
    [loaded, filters],
  );
  return {
    filters,
    history,
    historyStatus: loadStatus(histories),
    summary: summaries.data ?? null,
    summaryStatus: loadStatus(summaries),
    ...useCompletePoints(teams?.legacyUids ?? [], loaded?.loadedAt ?? 0),
  };
}

function loadOptions<T>(
  teams: MmrQueueData | null,
  query: (teams: MmrQueueData) => QueryDefinition<T>,
  part: string,
): UndefinedInitialDataOptions<T> {
  if (teams === null)
    return { queryKey: ["no-mmr-history", part], queryFn: skipToken };
  return teams.openId === undefined
    ? { ...query(teams), staleTime: 0 }
    : perOpen(query(teams), teams.openId);
}

/** In progress for every request, also while older data is shown. */
function loadStatus(query: UseQueryResult): LoadingStatus {
  return query.isFetching
    ? LOADING_STATUS.IN_PROGRESS
    : queryLoadingStatus(query);
}

/** The valid depth in days, null for all time; invalid input keeps the last. */
function useDepth(keys: MmrHistorySettings): number | null {
  const input = parseDepth(
    useDebouncedValue(useSetting(keys.depth), DEPTH_INPUT_TIMEOUT_MILLIS),
  );
  const [depth, setDepth] = useState(input ?? "");
  if (input !== null && input !== depth) setDepth(input);
  return depth === "" ? null : depth;
}

/** The filters' columns; loaded ones stay if they have all of them. */
function useHistoryColumns(
  filters: HistoryFilters,
): readonly TeamHistoryHistoryColumn[] {
  const required = requiredHistoryColumns(filters);
  const [columns, setColumns] = useState(required);
  if (required.some((column) => !columns.includes(column)))
    setColumns(required);
  return columns;
}

/** Complete points of a loaded history, by the years hovered so far. */
function useCompletePoints(
  legacyUids: readonly string[],
  loadedAt: number,
): Pick<MmrHistoryView, "complete" | "hoverPoint"> {
  const queryClient = useQueryClient();
  const client = useApiClient();
  const [years, setYears] = useState<readonly number[]>([]);
  // Only read here: hovering requests a year, again after a failure.
  const loaded = useQueries({
    queries: years.map((year) => ({
      ...completeYearQuery(client, legacyUids, loadedAt, year),
      enabled: false,
    })),
    combine: loadedYears,
  });
  const complete = useMemo(
    () => loaded.reduce(mergeCompletePoints, NO_COMPLETE_POINTS),
    [loaded],
  );
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timeout.current);
    },
    [],
  );
  const hoverPoint = (point: HistoryPoint | null) => {
    clearTimeout(timeout.current);
    if (point === null || isCompletePoint(point, complete)) return;
    const year = new Date(
      historyTimestamp(point.history, point.index) * 1000,
    ).getFullYear();
    timeout.current = setTimeout(() => {
      setYears((shown) => (shown.includes(year) ? shown : [...shown, year]));
      queryClient
        .query({
          ...completeYearQuery(client, legacyUids, loadedAt, year),
          staleTime: Infinity,
        })
        .catch(() => undefined);
    }, COMPLETE_POINT_TIMEOUT_MILLIS);
  };
  return { complete, hoverPoint };
}

function loadedYears(
  results: readonly UseQueryResult<CompletePoints>[],
): CompletePoints[] {
  return results.flatMap(({ data }) => (data === undefined ? [] : [data]));
}
