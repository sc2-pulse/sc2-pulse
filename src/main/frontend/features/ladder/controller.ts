import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import type { PageParams } from "../../core/domain/pagination";
import type { LadderFilter } from "../../core/queries/stats";
import {
  followingLadderQuery,
  ladderQuery,
  type LadderTeam,
} from "../../core/queries/teams";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { ladderFilterUrlParams, parseLadderFilter } from "./filter";
import {
  DEFAULT_LADDER_SORT,
  followingLadderUrlParams,
  ladderRequest,
  ladderUrlParams,
  parseLadderParams,
  showLadderPage,
  type LadderParams,
  type LadderShown,
} from "./model";

interface Store {
  readonly subscribe: (listener: () => void) => () => void;
  readonly notify: () => void;
}

function createStore(): Store {
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify: () => {
      for (const listener of listeners) listener();
    },
  };
}

/** Reports invalid parameters like a failed request, without a request. */
function showInvalid(error: unknown): Promise<void> {
  return runLegacyRequest(() => Promise.reject(toError(error)));
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * The shown ladder page. Shared by the ladder form, its pagination and legacy
 * history restoration (`SC2PulseReact.showLadder`); the URL is written
 * through legacy history until the router takeover (plan §7.3). Invalid
 * parameters are reported like failed requests, without a request.
 */
export interface LadderController {
  /** A `?type=ladder` link: its page and the stats. */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields: the first page and the stats. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  /** A page of the shown ladder (pagination); not the stats. */
  readonly showPage: (cursor: PageParams) => Promise<void>;
  readonly getShown: () => LadderShown | null;
  /** The last valid requested filter; the form follows it. */
  readonly getFormFilter: () => LadderFilter | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface LadderControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly now: () => number;
  /** Loads and shows the stats of the form's parameters (`features/stats`). */
  readonly showStats: (formParams: URLSearchParams) => Promise<void>;
  /** The filter of every shown page (legacy titles read it). */
  readonly onShown?: (filter: LadderFilter) => void;
}

export function createLadderController({
  queryClient,
  client,
  now,
  showStats,
  onShown,
}: LadderControllerOptions): LadderController {
  let shown: LadderShown | null = null;
  let formFilter: LadderFilter | null = null;
  // Loads started; an older page is dropped.
  let loads = 0;
  const store = createStore();

  // The shown page's parameters: its URL.
  async function load(
    params: LadderParams,
    navigating: boolean,
  ): Promise<LadderParams> {
    const current = ++loads;
    // staleTime 0: every page refetches, like legacy.
    const page = await queryClient.query(
      ladderQuery(client, ladderRequest(params)),
    );
    if (current !== loads) return shown?.params ?? params;
    shown = showLadderPage(shown, params, page, now(), navigating);
    onShown?.(shown.params.filter);
    store.notify();
    return shown.params;
  }

  function loadPage(params: LadderParams, navigating: boolean) {
    return runLegacyRequest(
      () => load(params, navigating),
      (shownParams) => ({
        search: ladderUrlParams(shownParams),
        hash: "#ladder-top",
      }),
    );
  }

  async function show(getParams: () => LadderParams): Promise<void> {
    let params: LadderParams;
    try {
      params = getParams();
    } catch (error) {
      return showInvalid(error);
    }
    formFilter = params.filter;
    store.notify();
    await Promise.all([
      loadPage(params, false),
      showStats(ladderFilterUrlParams(params.filter)),
    ]);
  }

  return {
    showUrl: (search) => show(() => parseLadderParams(search)),
    showForm: (fields) =>
      show(() => ({
        filter: parseLadderFilter(fields),
        cursor: {},
        sort: DEFAULT_LADDER_SORT,
      })),
    showPage: (cursor) => {
      if (shown === null) return Promise.resolve();
      return loadPage({ ...shown.params, cursor }, true);
    },
    getShown: () => shown,
    getFormFilter: () => formFilter,
    subscribe: store.subscribe,
  };
}

/** A shown following ladder (legacy `VIEW.FOLLOWING_LADDER` model). */
export interface FollowingLadderShown {
  readonly filter: LadderFilter;
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The shown following ladder (the personal tab). Shared by its form and
 * legacy history restoration (`SC2PulseReact.showFollowingLadder`).
 */
export interface FollowingLadderController {
  /** A `?type=following-ladder` link. */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => FollowingLadderShown | null;
  /** The last valid requested filter; the form follows it. */
  readonly getFormFilter: () => LadderFilter | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createFollowingLadderController(
  queryClient: QueryClient,
  client: ApiClient,
  now: () => number,
): FollowingLadderController {
  let shown: FollowingLadderShown | null = null;
  let formFilter: LadderFilter | null = null;
  let loads = 0;
  const store = createStore();

  async function load(filter: LadderFilter): Promise<LadderFilter> {
    const current = ++loads;
    const { regions, leagues, ...rest } = filter;
    // staleTime 0: every search refetches, like legacy.
    const teams = await queryClient.query(
      followingLadderQuery(client, {
        ...rest,
        region: [...regions],
        league: [...leagues],
      }),
    );
    if (current !== loads) return shown?.filter ?? filter;
    shown = { filter, teams, loadedAt: now() };
    store.notify();
    return filter;
  }

  function show(getFilter: () => LadderFilter): Promise<void> {
    let filter: LadderFilter;
    try {
      filter = getFilter();
    } catch (error) {
      return showInvalid(error);
    }
    formFilter = filter;
    store.notify();
    return runLegacyRequest(
      () => load(filter),
      (shownFilter) => ({
        search: followingLadderUrlParams(shownFilter),
        hash: "#personal-following",
      }),
    );
  }

  return {
    showUrl: (search) => show(() => parseLadderFilter(search)),
    showForm: (fields) => show(() => parseLadderFilter(fields)),
    getShown: () => shown,
    getFormFilter: () => formFilter,
    subscribe: store.subscribe,
  };
}
