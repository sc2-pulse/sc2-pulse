import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import type { PageParams } from "../../core/domain/pagination";
import type { LadderFilter } from "../../core/queries/stats";
import {
  followingLadderQuery,
  ladderQuery,
  type LadderTeam,
} from "../../core/queries/teams";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import {
  LADDER_FILTER_PARAMS,
  ladderFilterUrlParams,
  parseLadderFilter,
} from "./filter";
import {
  DEFAULT_LADDER_SORT,
  followingLadderUrlParams,
  isBareLadderSearch,
  ladderRequest,
  ladderUrlParams,
  parseLadderParams,
  showLadderPage,
  type LadderParams,
  type LadderShown,
} from "./model";

/** The ladder's route; its tabs share the filter (plan §11.1). */
export const LADDER_PATH = "/ladder";
/** The following ladder's route. */
export const FOLLOWING_LADDER_PATH = "/personal/ladder";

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

const sameFilter = (a: LadderFilter, b: LadderFilter | null | undefined) =>
  b != null &&
  ladderFilterUrlParams(a).toString() === ladderFilterUrlParams(b).toString();

/** Whether the URL has any filter parameter (a bare route has none). */
const hasFilter = (search: URLSearchParams) =>
  LADDER_FILTER_PARAMS.some((name) => search.has(name));

/**
 * The shown ladder page and the stats of its filter (`features/stats`),
 * from the routes' URLs, the form and the pagination.
 */
export interface LadderController {
  /**
   * The ladder route's URL (filter, cursor, sort): loads and shows its page
   * and the stats, unless it's the shown page. Invalid parameters and
   * failures are shown as an error, without a page. The bare route shows the
   * form only.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /**
   * A stats tab's URL (the filter only): the filter's first page and stats,
   * unless the filter is shown (its page stays). A failed URL shows no page.
   */
  readonly showFilterUrl: (search: URLSearchParams) => Promise<void>;
  /**
   * The form's fields: the first page and the stats, then the URL of the
   * current tab (the ladder's on the bare stats route).
   */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  /** A page of the shown ladder (pagination), then its URL; not the stats. */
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
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
  /** Loads and shows the stats of a filter (`features/stats`). */
  readonly showStats: (filter: LadderFilter) => Promise<void>;
}

export function createLadderController({
  queryClient,
  client,
  now,
  runRequest,
  navigation,
  showStats,
}: LadderControllerOptions): LadderController {
  let shown: LadderShown | null = null;
  let formFilter: LadderFilter | null = null;
  // Loads started; an older page is dropped.
  let loads = 0;
  const store = createStore();

  // Loads and shows the page; false if it was superseded.
  async function loadPage(
    params: LadderParams,
    navigating: boolean,
  ): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every page refetches, like legacy.
    const page = await queryClient.query(
      ladderQuery(client, ladderRequest(params)),
    );
    if (current !== loads) return false;
    shown = showLadderPage(shown, params, page, now(), navigating);
    store.notify();
    return true;
  }

  // Loads and shows the page and the stats; false if it was superseded.
  async function load(
    params: LadderParams,
    navigating = false,
  ): Promise<boolean> {
    formFilter = params.filter;
    store.notify();
    const page = loadPage(params, navigating);
    const current = loads;
    await Promise.all([page, showStats(params.filter)]);
    return current === loads;
  }

  // Whether the shown page's filter is the last requested one. Otherwise the
  // stats may be another filter's, or still loading: they load again.
  const isShownFilterRequested = () =>
    shown !== null && sameFilter(shown.params.filter, formFilter);

  const firstPage = (filter: LadderFilter): LadderParams => ({
    filter,
    cursor: {},
    sort: DEFAULT_LADDER_SORT,
  });

  // Shows a URL's page unless it's shown. A failed URL shows no page, not the
  // previous one's; its own page stays if only the stats failed.
  async function showRoute(
    parse: () => LadderParams,
    isShown: (params: LadderParams) => boolean,
  ): Promise<void> {
    // Drops older loads: the URL is the newest request.
    loads++;
    let isRouteShown = () => false;
    const request = runRequest(async () => {
      const params = parse();
      isRouteShown = () => isShown(params);
      if (!isRouteShown() || !isShownFilterRequested()) await load(params);
    });
    const current = loads;
    if ((await request) || current !== loads || isRouteShown()) return;
    shown = null;
    store.notify();
  }

  // The form keeps the shown tab: the stats tabs' URLs have the filter only.
  function formPath(): string {
    const path = navigation.currentPath();
    return path === "/" ? LADDER_PATH : path;
  }

  return {
    showUrl: async (search) => {
      if (isBareLadderSearch(search)) return;
      await showRoute(
        () => parseLadderParams(search),
        (params) =>
          shown !== null &&
          ladderUrlParams(params).toString() ===
            ladderUrlParams(shown.params).toString(),
      );
    },
    showFilterUrl: async (search) => {
      if (!hasFilter(search)) return;
      await showRoute(
        () => firstPage(parseLadderFilter(search)),
        (params) => sameFilter(params.filter, shown?.params.filter),
      );
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = firstPage(parseLadderFilter(fields));
        if (!(await load(params))) return;
        const path = formPath();
        recordUrl(
          path,
          path === LADDER_PATH
            ? ladderUrlParams(params)
            : ladderFilterUrlParams(params.filter),
        );
      });
    },
    showPage: async (cursor) => {
      const current = shown;
      if (current === null) return;
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = { ...current.params, cursor };
        const isShown = isShownFilterRequested()
          ? await loadPage(params, true)
          : await load(params, true);
        if (isShown && shown !== null)
          recordUrl(LADDER_PATH, ladderUrlParams(shown.params));
      });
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

/** The shown following ladder (the personal tab), from its URL or form. */
export interface FollowingLadderController {
  /**
   * The route's URL: loads and shows its filter, unless it's shown or the
   * URL has none (the bare route shows the form only). A failed URL shows no
   * teams.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields, then their URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => FollowingLadderShown | null;
  /** The last valid requested filter; the form follows it. */
  readonly getFormFilter: () => LadderFilter | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface FollowingLadderControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly now: () => number;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createFollowingLadderController({
  queryClient,
  client,
  now,
  runRequest,
  navigation,
}: FollowingLadderControllerOptions): FollowingLadderController {
  let shown: FollowingLadderShown | null = null;
  let formFilter: LadderFilter | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const store = createStore();

  // Loads and shows the teams; false if it was superseded.
  async function load(filter: LadderFilter): Promise<boolean> {
    formFilter = filter;
    store.notify();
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
    if (current !== loads) return false;
    shown = { filter, teams, loadedAt: now() };
    store.notify();
    return true;
  }

  return {
    showUrl: async (search) => {
      if (!hasFilter(search)) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const filter = parseLadderFilter(search);
        if (!sameFilter(filter, shown?.filter)) {
          await load(filter);
          return;
        }
        formFilter = filter;
        store.notify();
      });
      const current = loads;
      // A failed URL shows no teams, not the previous one's.
      if ((await request) || current !== loads) return;
      shown = null;
      store.notify();
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const filter = parseLadderFilter(fields);
        if (await load(filter))
          recordUrl(FOLLOWING_LADDER_PATH, followingLadderUrlParams(filter));
      });
    },
    getShown: () => shown,
    getFormFilter: () => formFilter,
    subscribe: store.subscribe,
  };
}
