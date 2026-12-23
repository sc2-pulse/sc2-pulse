import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import {
  LOADING_STATUS,
  type LoadingStatus,
  type TeamFormat,
  type TeamHistoryHistoryColumn,
} from "../../core/domain/enums";
import type { LadderPatch } from "../../core/domain/patches";
import type { ReadonlyStore } from "../../core/services/store";
import type { MmrHistorySettings } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { DAY_MILLIS } from "../../core/time/clock";
import {
  teamHistoriesQuery,
  teamHistorySummariesQuery,
} from "../../core/queries/teamHistories";
import { legacyUidTeamsQuery } from "../../core/queries/teams";
import {
  COMPLETE_HISTORY_COLUMNS,
  completePoints,
  filterHistories,
  historyTimestamp,
  isCompletePoint,
  mergeCompletePoints,
  requiredHistoryColumns,
  toTeamHistoryData,
  type CompletePoints,
  type HistoryFilters,
  type HistoryPoint,
  type TeamHistoryData,
} from "./model/history";
import { SUMMARY_COLUMNS, summaryRows, type SummaryRow } from "./model/summary";

/** The teams of a section. */
export interface MmrQueueData {
  readonly legacyUids: readonly string[];
  /**
   * Chart and table names by legacy uid (legacy `getTeamNameFn`). Histories
   * or summaries of other uids fail their part of the load.
   */
  readonly teamNames: ReadonlyMap<string, string>;
  /** The character tab's team format; none for team MMR history. */
  readonly queue?: TeamFormat | undefined;
}

/** A history or summary of a team the section has no name for. */
export class UnknownTeamError extends Error {
  constructor(legacyUids: readonly string[]) {
    super(`No team for teamLegacyUid: ${legacyUids.join(", ")}`);
    this.name = "UnknownTeamError";
  }
}

/** Legacy `mmrHistory.parameters`: fixed per load, filters change later. */
export interface MmrHistoryParameters extends HistoryFilters {
  /** Epoch millis; null for all time. */
  readonly from: number | null;
  readonly to: number | null;
  readonly queueData: MmrQueueData;
}

export interface LoadedHistory {
  readonly columns: ReadonlySet<TeamHistoryHistoryColumn>;
  readonly original: readonly TeamHistoryData[];
  /** Filtered by the parameters. */
  readonly shown: readonly TeamHistoryData[];
}

export interface MmrHistoryState {
  readonly parameters: MmrHistoryParameters | null;
  /** Legacy `#<prefix>-history-all-loading`. */
  readonly allStatus: LoadingStatus;
  readonly historyStatus: LoadingStatus;
  readonly summaryStatus: LoadingStatus;
  readonly history: LoadedHistory | null;
  readonly summary: readonly SummaryRow[] | null;
  /** Tooltip points fetched with all columns. */
  readonly complete: CompletePoints;
  /** Game patches, loaded while the patches setting is on. */
  readonly patches: readonly LadderPatch[] | null;
}

const INITIAL_STATE: MmrHistoryState = Object.freeze({
  parameters: null,
  allStatus: LOADING_STATUS.NONE,
  historyStatus: LOADING_STATUS.NONE,
  summaryStatus: LOADING_STATUS.NONE,
  history: null,
  summary: null,
  complete: new Map(),
  patches: null,
});

/** Legacy `ElementUtil.INPUT_TIMEOUT`: depth input changes apply after it. */
export const DEPTH_INPUT_TIMEOUT_MILLIS = 1000;
/** Legacy `MMR_HISTORY_COMPLETE_POINT_TIMEOUT`. */
export const COMPLETE_POINT_TIMEOUT_MILLIS = 100;
const DEPTH_MAX = 10000;

/** "" or a day count 1-10000 (the input's range); null for others. */
export function parseDepth(raw: string): number | "" | null {
  if (raw === "") return "";
  if (!/^\d+$/.test(raw)) return null;
  const days = Number(raw);
  return days >= 1 && days <= DEPTH_MAX ? days : null;
}

export interface MmrHistoryControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly settings: SettingsStore;
  readonly keys: MmrHistorySettings;
  readonly now: () => number;
  /** The current season id (legacy `Session.currentSeasons[0]`). */
  readonly currentSeason: () => Promise<number>;
  /** Failures that aren't failed queries (the query client reports those). */
  readonly reportError: (error: Error) => void;
  /** Legacy `MetaUtil.loadPatchesIfNeeded`. */
  readonly loadPatches: () => Promise<readonly LadderPatch[]>;
  /**
   * Failures without a place on the page (patches): the error dialog, legacy
   * `Session.onPersonalException`.
   */
  readonly showError: (error: Error) => void;
}

/**
 * The MMR history section (legacy MmrHistory.js): loads histories and
 * summaries of teams and follows the form's settings, reloading or
 * refiltering like legacy. Failures set their part's status and are
 * reported; failed queries by the query client.
 */
export interface MmrHistoryController extends ReadonlyStore<MmrHistoryState> {
  /** Loads the teams with new parameters; never rejects. */
  readonly load: (queueData: MmrQueueData) => Promise<void>;
  /** The character tab's team format filter. */
  readonly changeQueue: (queueData: MmrQueueData) => Promise<void>;
  /** Shows no teams, like before the first load; drops running loads. */
  readonly reset: () => void;
  /** A hovered point; incomplete ones are completed after a delay. */
  readonly hoverPoint: (point: HistoryPoint | null) => void;
}

export function createMmrHistoryController(
  options: MmrHistoryControllerOptions,
): MmrHistoryController {
  const { queryClient, client, settings, keys, now } = options;
  const store = createStore<MmrHistoryState>(() => INITIAL_STATE);
  // Only the latest load of each part may write its results.
  let allGeneration = 0;
  let historyGeneration = 0;
  let summaryGeneration = 0;
  let depthTimeout: ReturnType<typeof setTimeout> | undefined;
  let completeTimeout: ReturnType<typeof setTimeout> | undefined;
  const loadedCompleteYears = new Set<number>();

  function filters(): HistoryFilters {
    return {
      yAxis: settings.get(keys.yAxis),
      endOfSeason: settings.get(keys.endOfSeason),
      showLeagues: settings.get(keys.leagues),
      bestRaceOnly: settings.get(keys.bestRace),
    };
  }

  // Legacy `createParameters`: invalid depths keep the previous range.
  function createParameters(
    queueData: MmrQueueData,
    previous: MmrHistoryParameters | null,
  ): MmrHistoryParameters {
    const depth = parseDepth(settings.get(keys.depth));
    let range = { from: previous?.from ?? null, to: previous?.to ?? null };
    if (depth === "") range = { from: null, to: null };
    else if (depth !== null) {
      const to = now();
      range = { from: to - depth * DAY_MILLIS, to };
    }
    return { ...filters(), ...range, queueData };
  }

  // Legacy threw naming them; a loud failure instead of a silent fallback.
  function requireTeamNames(
    legacyUids: readonly string[],
    queueData: MmrQueueData,
  ): void {
    const unknown = legacyUids.filter((uid) => !queueData.teamNames.has(uid));
    if (unknown.length === 0) return;
    const error = new UnknownTeamError(unknown);
    options.reportError(error);
    throw error;
  }

  async function loadHistory(parameters: MmrHistoryParameters): Promise<void> {
    const generation = ++historyGeneration;
    loadedCompleteYears.clear();
    store.setState({
      historyStatus: LOADING_STATUS.IN_PROGRESS,
      history: null,
      complete: new Map(),
    });
    const columns = requiredHistoryColumns(parameters);
    try {
      const histories = await queryClient.query({
        ...teamHistoriesQuery(
          client,
          {
            legacyUids: parameters.queueData.legacyUids,
            from: parameters.from,
            to: parameters.to,
          },
          columns,
        ),
        staleTime: 0,
      });
      if (generation !== historyGeneration) return;
      const original = toTeamHistoryData(histories);
      requireTeamNames(
        original.map((history) => history.legacyUid),
        parameters.queueData,
      );
      store.setState({
        historyStatus: LOADING_STATUS.COMPLETE,
        history: {
          columns: new Set(columns),
          original,
          shown: filterHistories(
            original,
            store.getState().parameters ?? parameters,
          ),
        },
      });
    } catch (error) {
      if (generation === historyGeneration)
        store.setState({ historyStatus: LOADING_STATUS.ERROR });
      throw error;
    }
  }

  async function loadSummary(parameters: MmrHistoryParameters): Promise<void> {
    const generation = ++summaryGeneration;
    store.setState({
      summaryStatus: LOADING_STATUS.IN_PROGRESS,
      summary: null,
    });
    const range = {
      legacyUids: parameters.queueData.legacyUids,
      from: parameters.from,
      to: parameters.to,
    };
    try {
      const [summaries, teams] = await Promise.all([
        queryClient.query({
          ...teamHistorySummariesQuery(client, range, SUMMARY_COLUMNS),
          staleTime: 0,
        }),
        options.currentSeason().then((season) =>
          queryClient.query({
            ...legacyUidTeamsQuery(client, range.legacyUids, season),
            staleTime: 0,
          }),
        ),
      ]);
      if (generation !== summaryGeneration) return;
      const rows = summaryRows(summaries, teams);
      requireTeamNames(
        rows.map((row) => row.legacyUid),
        parameters.queueData,
      );
      store.setState({ summaryStatus: LOADING_STATUS.COMPLETE, summary: rows });
    } catch (error) {
      if (generation === summaryGeneration)
        store.setState({ summaryStatus: LOADING_STATUS.ERROR });
      throw error;
    }
  }

  // Legacy `updateHistoryAll`: both parts, then the overall status.
  async function loadAll(parameters: MmrHistoryParameters): Promise<void> {
    const generation = ++allGeneration;
    store.setState({ parameters, allStatus: LOADING_STATUS.IN_PROGRESS });
    loadPatchesIfShown();
    const results = await Promise.allSettled([
      loadHistory(parameters),
      loadSummary(parameters),
    ]);
    if (generation !== allGeneration) return;
    store.setState({
      allStatus: results.some((result) => result.status === "rejected")
        ? LOADING_STATUS.ERROR
        : LOADING_STATUS.COMPLETE,
    });
  }

  // Legacy `ChartUtil.loadPatches`: patches load once, while the setting is
  // on; a failure shows the error dialog and the next trigger retries.
  let patchesLoading = false;
  function loadPatchesIfShown(): void {
    if (
      patchesLoading ||
      store.getState().patches !== null ||
      !settings.get(keys.patches)
    )
      return;
    patchesLoading = true;
    options
      .loadPatches()
      .then((patches) => {
        store.setState({ patches });
      })
      .catch((error: unknown) => {
        options.showError(
          error instanceof Error ? error : new Error(String(error)),
        );
      })
      .finally(() => {
        patchesLoading = false;
      });
  }

  function reloadHistory(parameters: MmrHistoryParameters): void {
    store.setState({ parameters });
    loadHistory(parameters).catch(() => undefined);
  }

  function refilter(parameters: MmrHistoryParameters): void {
    const history = store.getState().history;
    store.setState({
      parameters,
      ...(history !== null && {
        history: {
          ...history,
          shown: filterHistories(history.original, parameters),
        },
      }),
    });
  }

  // Legacy form handlers, now driven by setting changes (also from other tabs).
  function onSettingChange(key: string | undefined): void {
    const parameters = store.getState().parameters;
    if (parameters === null || key === undefined) return;
    const changed = { ...parameters, ...filters() };
    const loaded = store.getState().history?.columns;
    const hasColumns = (columns: readonly TeamHistoryHistoryColumn[]) =>
      loaded !== undefined && columns.every((column) => loaded.has(column));
    switch (key) {
      case keys.yAxis.key:
      case keys.leagues.key:
      case keys.endOfSeason.key:
        if (hasColumns(requiredHistoryColumns(changed))) refilter(changed);
        else reloadHistory(changed);
        break;
      case keys.bestRace.key:
        refilter(changed);
        break;
      case keys.patches.key:
        loadPatchesIfShown();
        break;
      case keys.depth.key:
        clearTimeout(depthTimeout);
        depthTimeout = setTimeout(() => {
          if (parseDepth(settings.get(keys.depth)) === null) return;
          void loadAll(createParameters(parameters.queueData, null));
        }, DEPTH_INPUT_TIMEOUT_MILLIS);
        break;
    }
  }
  settings.subscribe(onSettingChange);

  async function completeYear(year: number): Promise<void> {
    const parameters = store.getState().parameters;
    if (parameters === null || loadedCompleteYears.has(year)) return;
    loadedCompleteYears.add(year);
    const generation = historyGeneration;
    const histories = await queryClient.query(
      teamHistoriesQuery(
        client,
        {
          legacyUids: parameters.queueData.legacyUids,
          from: new Date(year, 0).getTime(),
          to: new Date(year + 1, 0).getTime(),
        },
        COMPLETE_HISTORY_COLUMNS,
      ),
    );
    if (generation !== historyGeneration) return;
    store.setState({
      complete: mergeCompletePoints(
        store.getState().complete,
        completePoints(toTeamHistoryData(histories)),
      ),
    });
  }

  return {
    load: (queueData) =>
      loadAll(createParameters(queueData, store.getState().parameters)),
    changeQueue: (queueData) => {
      const parameters = store.getState().parameters;
      return parameters === null
        ? Promise.resolve()
        : loadAll({ ...parameters, queueData });
    },
    reset: () => {
      allGeneration++;
      historyGeneration++;
      summaryGeneration++;
      clearTimeout(depthTimeout);
      clearTimeout(completeTimeout);
      store.setState({ ...INITIAL_STATE, patches: store.getState().patches });
    },
    hoverPoint: (point) => {
      clearTimeout(completeTimeout);
      if (point === null || isCompletePoint(point, store.getState().complete))
        return;
      const year = new Date(
        historyTimestamp(point.history, point.index) * 1000,
      ).getFullYear();
      completeTimeout = setTimeout(() => {
        completeYear(year).catch(() => {
          loadedCompleteYears.delete(year);
        });
      }, COMPLETE_POINT_TIMEOUT_MILLIS);
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
