// The app's route tree. Routes carry what they show as static data; the layout
// renders the section panes and overlays (they stay mounted across routes), so
// routes have no components of their own.

import {
  createRootRouteWithContext,
  createRoute,
  redirect,
  type AnyRoute,
  type ParsedLocation,
} from "@tanstack/react-router";
import {
  urlSearchOf,
  urlSearchParamsOf,
  type UrlSearch,
} from "../core/domain/urlSearch";
import type { ApiClient } from "../core/api/client";
import type { LadderFilter } from "../core/queries/stats";
import {
  CHARACTER_RESOURCE,
  CHARACTER_SEARCH_RESOURCE,
} from "../core/queries/characters";
import { GROUP_ENTITIES_RESOURCE } from "../core/queries/group";
import type {
  InfiniteQueryDefinition,
  QueryDefinition,
} from "../core/queries/query";
import { SEASON_STATE_RESOURCE } from "../core/queries/seasonState";
import { loadUrlPages, loadUrlQuery } from "../core/queries/urlQuery";
import { VERSUS_RESOURCE } from "../core/queries/versus";
import { characterUrlQuery } from "../features/character";
import { characterSearchUrlQuery } from "../features/character-search";
import {
  CLAN_SEARCH_RESOURCE,
  clanSearchRedirect,
  clanSearchUrlQuery,
} from "../features/clan";
import { groupUrlQuery } from "../features/group";
import {
  defaultLadderSearch,
  FOLLOWING_LADDER_RESOURCE,
  followingLadderUrlQuery,
  LADDER_RESOURCE,
  ladderFilterOfUrl,
  ladderParamsOfUrl,
  ladderRedirect,
  ladderUrlQuery,
  rememberedLadderFilterSearch,
  rememberedLadderSearch,
} from "../features/ladder";
import {
  defaultOnlineSearch,
  onlineUrlQuery,
  rememberedOnlineSearch,
} from "../features/online";
import {
  LADDER_STATS_RESOURCE,
  ladderStatsQuery,
  type LadderStats,
} from "../features/stats";
import {
  defaultTeamSearch,
  TEAM_SEARCH_RESOURCE,
  teamSearchUrlQuery,
} from "../features/team";
import { TEAM_MMR_RESOURCE, teamMmrUrlQuery } from "../features/team-mmr";
import { versusUrlQuery } from "../features/versus";
import { VOD_SEARCH_RESOURCE, vodSearchUrlPages } from "../features/vod";
import { AppLayout } from "./AppLayout";
import {
  isBareSearch,
  normalizedSearch,
  type CanonicalRoute,
} from "./canonicalSearch";
import { legacyHashPath } from "./legacyHashes";
import { loadedSeasons, loadSeasons } from "./loadedSeasons";
import type { AppContext } from "./AppProviders";
import { keepScrollState } from "./services/navigation";
import {
  CHARACTER_TABS,
  GROUP_TABS,
  TEAM_HISTORY_TABS,
  type AppRouteData,
} from "./routeData";

export const rootRoute = createRootRouteWithContext<AppContext>()({
  component: AppLayout,
  // Unknown paths match the `$` route (the layout's not-found view); a
  // thrown `notFound` renders nothing over the layout.
  notFoundComponent: () => null,
  // A legacy tab hash becomes its route (the server's 301 keeps fragments).
  beforeLoad: ({ location }) => {
    const hash = location.hash.replace(/^#/, "");
    if (hash === "") return;
    const path = legacyHashPath(location.pathname, hash);
    if (path === null) return;
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect protocol
    throw redirect({
      to: path,
      search: location.search,
      hash: "",
      replace: true,
    });
  },
});

/**
 * Shows a route's URL: validates and loads it, reporting invalid parameters,
 * see {@link showUrlQuery}.
 */
type ShowUrl = (
  context: AppContext,
  search: URLSearchParams,
  params: Readonly<Record<string, string>>,
) => Promise<void>;

/** Loads a part of the data a URL shows. */
type LoadUrl = (
  context: AppContext,
  search: URLSearchParams,
  redirectTo: (search: URLSearchParams) => void,
) => Promise<void>;

interface LoadUrlOptions<T> {
  /** The search to show instead of the loaded one; null to stay. */
  readonly redirect?: (data: T) => URLSearchParams | null;
  /** Why the data is incomplete; it's reported, the next load retries. */
  readonly failure?: (data: T) => Error | undefined;
}

interface UrlQueryOptions<T> extends LoadUrlOptions<T> {
  /**
   * `runInView` if the view shows the query's loading status; the loading
   * overlay covers the page otherwise.
   */
  readonly run?: "run" | "runInView";
}

/**
 * Loads the query of the route's URL; the view reads it with `useUrlQuery`.
 *
 * @param resource the first element of the resource's query keys
 */
function urlQueryLoad<T>(
  resource: string,
  urlQuery: (
    client: ApiClient,
    search: URLSearchParams,
  ) => QueryDefinition<T> | null,
  { redirect = () => null, failure = () => undefined }: LoadUrlOptions<T> = {},
): LoadUrl {
  return async ({ queryClient, api }, search, redirectTo) => {
    const data = await loadUrlQuery(queryClient, resource, () =>
      urlQuery(api, search),
    );
    if (data === undefined) return;
    const reason = failure(data);
    if (reason !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: [resource],
        refetchType: "none",
      });
      throw reason;
    }
    const target = redirect(data);
    if (target !== null) redirectTo(target);
  };
}

/** Shows the data of every load as one user request. */
function showUrlLoads(
  run: "run" | "runInView",
  loads: readonly LoadUrl[],
): ShowUrl {
  return async (context, search) => {
    const redirectTo = context.navigation.prepareRedirect();
    await context.requestStatus[run](async () => {
      await Promise.all(loads.map((load) => load(context, search, redirectTo)));
    });
  };
}

/** Shows the data of a single query, see {@link urlQueryLoad}. */
function showUrlQuery<T>(
  resource: string,
  urlQuery: (
    client: ApiClient,
    search: URLSearchParams,
  ) => QueryDefinition<T> | null,
  { run = "run", ...options }: UrlQueryOptions<T> = {},
): ShowUrl {
  return showUrlLoads(run, [urlQueryLoad(resource, urlQuery, options)]);
}

/** Shows the pages of a list in the view; it reads them with `useUrlPages`. */
function showUrlPages<TPage>(
  resource: string,
  urlPages: (
    client: ApiClient,
    search: URLSearchParams,
  ) => InfiniteQueryDefinition<TPage>,
): ShowUrl {
  return showUrlLoads("runInView", [
    async ({ queryClient, api }, search) => {
      await loadUrlPages(queryClient, resource, () => urlPages(api, search));
    },
  ]);
}

/** A route's URL: how it's shown and its canonical form. */
interface RouteUrl {
  readonly show: ShowUrl;
  /** Routes with URL parameters; the others have none. */
  readonly canonical?: CanonicalRoute;
  /**
   * The search the bare route opens, replacing its URL: required parameters
   * are always written. Null if it isn't known: {@link loadDefaults} loads what
   * it needs. Left out if the bare URL is a search itself or shows the form
   * only.
   */
  readonly defaultSearch?: (context: AppContext) => URLSearchParams | null;
  /** Loads the data of {@link defaultSearch}, e.g. the current season. */
  readonly loadDefaults?: (context: AppContext) => Promise<unknown>;
  /** See {@link AppRouteData.rememberedSearch}. */
  readonly rememberedSearch?: AppRouteData["rememberedSearch"];
}

/** Every route's search: form-encoded strings. */
function validateSearch(search: Record<string, unknown>): UrlSearch {
  return urlSearchOf(urlSearchParamsOf(search));
}

/** The bare route's default search; other parameters stay. */
function openedSearch(
  route: CanonicalRoute,
  defaults: URLSearchParams,
  search: URLSearchParams,
): URLSearchParams {
  return normalizedSearch(route, new URLSearchParams([...defaults, ...search]));
}

/**
 * Shows the bare route: its default search once the data for it is loaded. The
 * route stays at its form, also without a default search.
 */
async function showBareRoute(
  context: AppContext,
  search: URLSearchParams,
  route: CanonicalRoute,
  { defaultSearch, loadDefaults }: RouteUrl,
): Promise<void> {
  const redirectTo = context.navigation.prepareRedirect(false);
  await context.requestStatus.runInView(async () => {
    await loadDefaults?.(context);
    const defaults = defaultSearch?.(context) ?? null;
    if (defaults !== null) redirectTo(openedSearch(route, defaults, search));
  });
}

function route(path: string, staticData: AppRouteData, url?: RouteUrl) {
  const canonical = url?.canonical;
  const show = url?.show;
  return createRoute({
    getParentRoute: () => rootRoute,
    path,
    staticData:
      url?.rememberedSearch === undefined
        ? staticData
        : { ...staticData, rememberedSearch: url.rememberedSearch },
    validateSearch,
    // A valid non-canonical URL becomes the canonical one before anything
    // loads; invalid parameters stay for the loader's error.
    ...(canonical === undefined
      ? {}
      : {
          beforeLoad: ({
            context,
            location,
          }: {
            context: AppContext;
            location: ParsedLocation;
          }) => {
            const search = new URLSearchParams(location.searchStr);
            const defaults = isBareSearch(canonical, search)
              ? (url?.defaultSearch?.(context) ?? null)
              : null;
            const normalized =
              defaults === null
                ? normalizedSearch(canonical, search)
                : openedSearch(canonical, defaults, search);
            if (normalized.toString() === search.toString()) return;
            // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect protocol
            throw redirect({
              to: location.pathname,
              search: urlSearchOf(normalized),
              hash: location.hash,
              replace: true,
              // The bare route stays at its form.
              ...(defaults === null ? {} : { state: keepScrollState() }),
            });
          },
        }),
    loaderDeps: ({ search }) => ({ search }),
    // Not awaited: the section renders at once with its loading status, like
    // legacy pages loading their URL after rendering.
    ...(show === undefined
      ? {}
      : {
          loader: ({
            context,
            deps,
            params,
          }: {
            context: AppContext;
            deps: { search: UrlSearch };
            params: Readonly<Record<string, string>>;
          }) => {
            const search = urlSearchParamsOf(deps.search);
            if (
              canonical !== undefined &&
              url?.loadDefaults !== undefined &&
              isBareSearch(canonical, search)
            )
              void showBareRoute(context, search, canonical, url);
            else void show(context, search, params);
          },
        }),
  });
}

/** Tab routes of one section or overlay: path suffix → tab pane id. */
function tabRoutes(
  basePath: string,
  data: Omit<AppRouteData, "tab">,
  tabs: Readonly<Record<string, string>>,
  url?: (segment: string) => RouteUrl | undefined,
  scrollTo: Readonly<Record<string, string>> = {},
): AnyRoute[] {
  return Object.entries(tabs).map(([segment, tab]) => {
    const target = scrollTo[segment];
    return route(
      `${basePath}/${segment}`,
      { ...data, tab, ...(target === undefined ? {} : { scrollTo: target }) },
      url?.(segment),
    );
  });
}

/** Legacy results of the ladder and the stats (`generated-info-all`). */
const LADDER_RESULTS = "generated-info-all";
/** The search tools' results (legacy `HistoryUtil.restoreState`). */
const SEARCH_RESULTS: Readonly<Record<string, string>> = {
  players: "search-result-all",
  clans: "search-result-clan-all",
  teams: "team-search-container",
  vods: "search-result-vod-all",
};

const characterUrl: RouteUrl = {
  show: (context, search, params) =>
    showUrlQuery(
      CHARACTER_RESOURCE,
      (client) => characterUrlQuery(client, params["id"] ?? ""),
      { run: "runInView" },
    )(context, search, params),
};
const groupUrl: RouteUrl = {
  show: showUrlQuery(GROUP_ENTITIES_RESOURCE, groupUrlQuery, {
    run: "runInView",
  }),
  canonical: "group",
};
const teamHistoryUrl: RouteUrl = {
  show: showUrlQuery(TEAM_MMR_RESOURCE, teamMmrUrlQuery, { run: "runInView" }),
  canonical: "teamHistory",
};

/** Loads the stats tabs of the URL's filter; the charts need the seasons. */
function ladderStatsLoads(
  filterOf: (search: URLSearchParams) => LadderFilter | null,
): readonly LoadUrl[] {
  return [
    urlQueryLoad<LadderStats>(
      LADDER_STATS_RESOURCE,
      (client, search) => {
        const filter = filterOf(search);
        return filter === null ? null : ladderStatsQuery(client, filter);
      },
      { failure: (stats) => stats.failure },
    ),
    async (context) => {
      await loadSeasons(context);
    },
  ];
}

const ladderDefaults: Pick<RouteUrl, "defaultSearch" | "loadDefaults"> = {
  defaultSearch: (context) => defaultLadderSearch(loadedSeasons(context)),
  loadDefaults: loadSeasons,
};
const ladderUrl: RouteUrl = {
  show: showUrlLoads("runInView", [
    urlQueryLoad(LADDER_RESOURCE, ladderUrlQuery, {
      redirect: ladderRedirect,
    }),
    // Loaded with the ladder: its tabs show them at once.
    ...ladderStatsLoads((search) => ladderParamsOfUrl(search)?.filter ?? null),
  ]),
  canonical: "ladder",
  ...ladderDefaults,
  rememberedSearch: (search, context) =>
    rememberedLadderSearch(search, loadedSeasons(context)),
};
const ladderFilterUrl: RouteUrl = {
  show: showUrlLoads("runInView", ladderStatsLoads(ladderFilterOfUrl)),
  canonical: "ladderFilter",
  ...ladderDefaults,
  rememberedSearch: (search, context) =>
    rememberedLadderFilterSearch(search, loadedSeasons(context)),
};
const isSignedIn = ({ accountData }: AppContext) => accountData !== null;
const showFollowingLadder = showUrlQuery(
  FOLLOWING_LADDER_RESOURCE,
  followingLadderUrlQuery,
  { run: "runInView" },
);
// Signed out, the route shows the login only.
const followingLadderUrl: RouteUrl = {
  show: async (context, search, params) => {
    if (isSignedIn(context)) await showFollowingLadder(context, search, params);
  },
  canonical: "ladderFilter",
  defaultSearch: (context) =>
    isSignedIn(context) ? defaultLadderSearch(loadedSeasons(context)) : null,
  loadDefaults: async (context) => {
    if (isSignedIn(context)) await loadSeasons(context);
  },
  rememberedSearch: ladderFilterUrl.rememberedSearch,
};
const onlineUrl: RouteUrl = {
  show: showUrlQuery(SEASON_STATE_RESOURCE, onlineUrlQuery, {
    run: "runInView",
  }),
  canonical: "online",
  defaultSearch: defaultOnlineSearch,
  rememberedSearch: rememberedOnlineSearch,
};
const SEARCH_URLS: Readonly<Record<string, RouteUrl>> = {
  players: {
    show: showUrlQuery(CHARACTER_SEARCH_RESOURCE, characterSearchUrlQuery, {
      run: "runInView",
    }),
    canonical: "players",
    rememberedSearch: () => new URLSearchParams(),
  },
  clans: {
    show: showUrlQuery(CLAN_SEARCH_RESOURCE, clanSearchUrlQuery, {
      run: "runInView",
      redirect: clanSearchRedirect,
    }),
    canonical: "clans",
  },
  teams: {
    show: showUrlQuery(TEAM_SEARCH_RESOURCE, teamSearchUrlQuery, {
      run: "runInView",
    }),
    canonical: "teams",
    defaultSearch: defaultTeamSearch,
  },
  vods: {
    show: showUrlPages(VOD_SEARCH_RESOURCE, vodSearchUrlPages),
    canonical: "vods",
  },
};

/**
 * A bare path that replaces its URL with its first tool's, keeping the query:
 * independent tools always have a segment.
 */
function replacedRoute(
  path: string,
  to: string,
  data: AppRouteData,
  when: (context: AppContext) => boolean = () => true,
) {
  return createRoute({
    getParentRoute: () => rootRoute,
    path,
    staticData: data,
    beforeLoad: ({ context, search }) => {
      if (!when(context)) return;
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect protocol
      throw redirect({ to, search, replace: true });
    },
  });
}

const LADDER_TABS = {
  ladder: "ladder-top",
  activity: "stats-global",
  race: "stats-race",
  league: "stats-league",
  region: "stats-region",
  tier: "stats-tier",
};
const SEARCH_TABS = {
  players: "search",
  clans: "search-clan",
  teams: "search-team",
  streams: "search-stream",
  vods: "search-vod",
};
const PERSONAL_TABS = {
  characters: "personal-characters",
  ladder: "personal-following",
  following: "personal-following-characters",
  reports: "all-character-reports",
  account: "personal-account",
};
export const routeTree = rootRoute.addChildren([
  route("/", { section: "stats" }),
  route(
    "/ladder",
    { section: "stats", tab: "ladder-top", scrollTo: LADDER_RESULTS },
    ladderUrl,
  ),
  ...tabRoutes(
    "/ladder",
    { section: "stats", scrollTo: LADDER_RESULTS },
    LADDER_TABS,
    (segment) => (segment === "ladder" ? ladderUrl : ladderFilterUrl),
  ),
  replacedRoute("/stats", "/stats/online", { section: "online" }),
  route(
    "/stats/match-up",
    { section: "stats", tab: "stats-match-up", scrollTo: LADDER_RESULTS },
    ladderFilterUrl,
  ),
  route(
    "/stats/online",
    { section: "online", scrollTo: "online-data" },
    onlineUrl,
  ),
  replacedRoute("/search", "/search/players", { section: "search-all" }),
  ...tabRoutes(
    "/search",
    { section: "search-all" },
    SEARCH_TABS,
    (segment) => SEARCH_URLS[segment],
    SEARCH_RESULTS,
  ),
  // Anonymous: the login section, no tab.
  replacedRoute(
    "/personal",
    "/personal/characters",
    { section: "personal" },
    isSignedIn,
  ),
  ...tabRoutes(
    "/personal",
    { section: "personal" },
    PERSONAL_TABS,
    (segment) => (segment === "ladder" ? followingLadderUrl : undefined),
    { ladder: "following-ladder" },
  ),
  route("/settings", { section: "settings" }),
  route("/character/$id", { overlay: "character" }, characterUrl),
  ...tabRoutes(
    "/character/$id",
    { overlay: "character" },
    CHARACTER_TABS,
    () => characterUrl,
  ),
  route("/group", { overlay: "group" }, groupUrl),
  ...tabRoutes("/group", { overlay: "group" }, GROUP_TABS, () => groupUrl),
  route(
    "/versus",
    { overlay: "versus" },
    {
      show: showUrlQuery(VERSUS_RESOURCE, versusUrlQuery, {
        run: "runInView",
      }),
      canonical: "versus",
    },
  ),
  route(
    "/team/history",
    { section: "team-mmr", tab: "team-mmr-history" },
    teamHistoryUrl,
  ),
  ...tabRoutes(
    "/team/history",
    { section: "team-mmr" },
    TEAM_HISTORY_TABS,
    () => teamHistoryUrl,
  ),
  // Any other path: not found, like the server's 404. Without it, the router
  // would match a path's known prefix (/ladder/nope: /ladder) and load that
  // route.
  createRoute({
    getParentRoute: () => rootRoute,
    path: "$",
    staticData: { notFound: true },
  }),
]);
