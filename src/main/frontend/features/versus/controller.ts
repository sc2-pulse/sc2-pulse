import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import {
  matchTypesOfValue,
  parseVersusParams,
  VERSUS_PATH,
  versusMatchTypeValue,
  versusSearchParams,
  type VersusParams,
} from "../../core/domain/versus";
import { viewHead, type PageHead } from "../../core/domain/pageHead";
import type { LadderMatch } from "../../core/queries/matches";
import {
  versusMatchesQuery,
  versusQuery,
  type Versus,
} from "../../core/queries/versus";
import { VERSUS_MATCH_TYPE } from "../../core/settings/keys";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { checkTeamStates } from "../matches";
import { isMissingVersus, versusHead } from "./model";

export interface VersusShown {
  readonly params: VersusParams;
  readonly versus: Versus;
  /** The loaded matches, newest first. */
  readonly matches: readonly LadderMatch[];
  /** The last batch was full: there may be more matches. */
  readonly more: boolean;
  /** Epoch millis of the load; "last played" of the teams is relative to it. */
  readonly loadedAt: number;
}

export interface VersusState {
  readonly shown: VersusShown | null;
}

/**
 * The versus view (legacy `VersusUtil`), the overlay route `/versus`: opened
 * by versus links (match tables, the entity buffer; `open`) and its route
 * (`showUrl`). Failed loads show the error dialog and keep the shown versus
 * and URL.
 */
export interface VersusController extends ReadonlyStore<VersusState> {
  /** Loads the versus, then shows its route. Never rejects. */
  readonly open: (params: VersusParams) => Promise<void>;
  /**
   * The route's versus: loads it unless it's the shown one. Invalid
   * parameters are shown as an error.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The match type select's new value: the shown versus of that type. */
  readonly changeMatchType: (value: string) => Promise<void>;
  /** Appends the next matches ("More matches"); no history entry. */
  readonly loadMoreMatches: () => Promise<void>;
  /**
   * The page's title (legacy `VersusUtil.generateVersusTitle`) and
   * description of the URL's versus, the not-found texts if a side has no
   * clans or teams; null until it's loaded.
   *
   * @param search the route's search
   */
  readonly head: (search: URLSearchParams) => PageHead | null;
  /**
   * The route's versus was loaded and a side has no clans or teams (the
   * not-found view, plan §11.4 D3).
   */
  readonly isMissing: (search: URLSearchParams) => boolean;
}

export interface VersusControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly settings: SettingsStore;
  readonly matchBatchSize: number;
  readonly now: () => number;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createVersusController({
  queryClient,
  client,
  settings,
  matchBatchSize,
  now,
  runRequest,
  navigation,
}: VersusControllerOptions): VersusController {
  const store = createStore<VersusState>(() => ({ shown: null }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

  // Legacy `VersusUtil.updateVersus`; false if it failed or was superseded.
  async function load(params: VersusParams): Promise<boolean> {
    const loadId = ++loads;
    const loaded: { shown: VersusShown | null } = { shown: null };
    await runRequest(async () => {
      const versus = await ifCurrent(
        queryClient.query({
          ...versusQuery(client, params),
          staleTime: 0,
        }),
        () => loadId === loads,
      );
      if (versus === undefined) return;
      const matches = versus.matches.result ?? [];
      // A broken response fails the request, before anything renders.
      checkTeamStates(matches);
      loaded.shown = {
        params,
        versus,
        matches,
        more: matches.length >= matchBatchSize,
        loadedAt: now(),
      };
    });
    if (loaded.shown === null || loadId !== loads) return false;
    store.setState({ shown: loaded.shown });
    // Legacy: the select shows the shown type and stores it (`serializable`).
    settings.set(VERSUS_MATCH_TYPE, versusMatchTypeValue(params));
    return true;
  }

  async function open(params: VersusParams): Promise<void> {
    const recordUrl = navigation.prepareShow();
    if (await load(params)) recordUrl(VERSUS_PATH, versusSearchParams(params));
  }

  const paramsUrl = (params: VersusParams) =>
    versusSearchParams(params).toString();

  // The shown versus if it's the route's.
  function shownFor(search: URLSearchParams): VersusShown | null {
    const shown = store.getState().shown;
    if (shown === null) return null;
    try {
      return paramsUrl(parseVersusParams(search)) === paramsUrl(shown.params)
        ? shown
        : null;
    } catch {
      return null;
    }
  }

  return {
    open,
    showUrl: async (search) => {
      let params: VersusParams;
      try {
        params = parseVersusParams(search);
      } catch (error) {
        loads++;
        store.setState({ shown: null });
        await runRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      const shown = store.getState().shown;
      if (shown !== null && paramsUrl(params) === paramsUrl(shown.params)) {
        // Drops an older load that would replace the shown versus.
        loads++;
        return;
      }
      const loading = load(params);
      const loadId = loads;
      // The URL isn't the shown versus'.
      if (!(await loading) && loadId === loads) store.setState({ shown: null });
    },
    changeMatchType: async (value) => {
      const shown = store.getState().shown;
      if (shown === null) return;
      await open({ ...shown.params, matchType: matchTypesOfValue(value) });
    },
    loadMoreMatches: async () => {
      const shown = store.getState().shown;
      const last = shown?.matches.at(-1);
      if (shown === null || last === undefined) return;
      await runRequest(async () => {
        const page = await ifCurrent(
          queryClient.query({
            ...versusMatchesQuery(client, shown.params, last),
            staleTime: 0,
          }),
          () => store.getState().shown === shown,
        );
        if (page === undefined) return;
        const matches = page.result ?? [];
        checkTeamStates(matches);
        store.setState({
          shown: {
            ...shown,
            matches: [...shown.matches, ...matches],
            more: matches.length >= matchBatchSize,
          },
        });
      });
    },
    getState: store.getState,
    subscribe: store.subscribe,
    isMissing: (search) => {
      const shown = shownFor(search);
      return shown !== null && isMissingVersus(shown.versus);
    },
    head: (search) => {
      const shown = shownFor(search);
      if (shown === null) return null;
      return isMissingVersus(shown.versus)
        ? viewHead("not-found")
        : versusHead(shown.versus, shown.params);
    },
  };
}
