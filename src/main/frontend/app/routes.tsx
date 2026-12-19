// The app's route tree (plan §11.1). Routes carry what they show as static
// data; the layout renders the section panes and overlays (they stay mounted
// across routes, plan §11.3), so routes have no components of their own.

import {
  createRootRouteWithContext,
  createRoute,
  redirect,
  type AnyRoute,
} from "@tanstack/react-router";
import {
  urlSearchOf,
  urlSearchParamsOf,
  type UrlSearch,
} from "../core/domain/urlSearch";
import { AppLayout } from "./AppLayout";
import { legacyHashPath } from "./legacyHashes";
import type { AppContext } from "./AppProviders";
import {
  CHARACTER_TABS,
  GROUP_TABS,
  TEAM_HISTORY_TABS,
  type AppRouteData,
} from "./routeData";

export const rootRoute = createRootRouteWithContext<AppContext>()({
  component: AppLayout,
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
 * Shows a route's URL: a feature controller validates and loads it (plan
 * §6.3 URL parameter rule), reporting invalid parameters itself.
 */
type ShowUrl = (
  context: AppContext,
  search: URLSearchParams,
  params: Readonly<Record<string, string>>,
) => Promise<void>;

/** Every route's search: form-encoded strings (decision log 2026-12-19). */
function validateSearch(search: Record<string, unknown>): UrlSearch {
  return urlSearchOf(urlSearchParamsOf(search));
}

function route(path: string, staticData: AppRouteData, show?: ShowUrl) {
  return createRoute({
    getParentRoute: () => rootRoute,
    path,
    staticData,
    validateSearch,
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
            void show(context, urlSearchParamsOf(deps.search), params);
          },
        }),
  });
}

/** Tab routes of one section or overlay: path suffix → tab pane id. */
function tabRoutes(
  basePath: string,
  data: Omit<AppRouteData, "tab">,
  tabs: Readonly<Record<string, string>>,
  show?: (segment: string) => ShowUrl | undefined,
  scrollTo: Readonly<Record<string, string>> = {},
): AnyRoute[] {
  return Object.entries(tabs).map(([segment, tab]) => {
    const target = scrollTo[segment];
    return route(
      `${basePath}/${segment}`,
      { ...data, tab, ...(target === undefined ? {} : { scrollTo: target }) },
      show?.(segment),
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

const showCharacter: ShowUrl = (context, _, params) =>
  context.character.showUrl(new URLSearchParams({ id: params["id"] ?? "" }));
const showGroup: ShowUrl = (context, search) => context.group.showUrl(search);
const showTeamHistory: ShowUrl = (context, search) =>
  context.teamMmr.showUrl(search);
const showLadder: ShowUrl = (context, search) => context.ladder.showUrl(search);
const showLadderFilter: ShowUrl = (context, search) =>
  context.ladder.showFilterUrl(search);
const SEARCH_SHOW_URLS: Readonly<Record<string, ShowUrl>> = {
  players: (context, search) => context.characterSearch.showUrl(search),
  clans: (context, search) => context.clanSearch.showUrl(search),
  teams: (context, search) => context.teamSearch.showUrl(search),
  vods: (context, search) => context.vodSearch.showUrl(search),
};

/**
 * A bare path that replaces its URL with its first tool's, keeping the query
 * (independent tools always have a segment, decision log 2026-12-19).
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
    showLadder,
  ),
  ...tabRoutes(
    "/ladder",
    { section: "stats", scrollTo: LADDER_RESULTS },
    LADDER_TABS,
    (segment) => (segment === "ladder" ? showLadder : showLadderFilter),
  ),
  replacedRoute("/stats", "/stats/online", { section: "online" }),
  route(
    "/stats/match-up",
    { section: "stats", tab: "stats-match-up", scrollTo: LADDER_RESULTS },
    showLadderFilter,
  ),
  route(
    "/stats/online",
    { section: "online", scrollTo: "online-data" },
    (context, search) => context.online.showUrl(search),
  ),
  replacedRoute("/search", "/search/players", { section: "search-all" }),
  ...tabRoutes(
    "/search",
    { section: "search-all" },
    SEARCH_TABS,
    (segment) => SEARCH_SHOW_URLS[segment],
    SEARCH_RESULTS,
  ),
  // Anonymous: the login section, no tab.
  replacedRoute(
    "/personal",
    "/personal/characters",
    { section: "personal" },
    (context) => context.account.getState().data !== null,
  ),
  ...tabRoutes(
    "/personal",
    { section: "personal" },
    PERSONAL_TABS,
    (segment) =>
      segment === "ladder"
        ? (context, search) => context.followingLadder.showUrl(search)
        : undefined,
    { ladder: "following-ladder" },
  ),
  route("/settings", { section: "settings" }),
  route("/character/$id", { overlay: "character" }, showCharacter),
  ...tabRoutes(
    "/character/$id",
    { overlay: "character" },
    CHARACTER_TABS,
    () => showCharacter,
  ),
  route("/group", { overlay: "group" }, showGroup),
  ...tabRoutes("/group", { overlay: "group" }, GROUP_TABS, () => showGroup),
  route("/versus", { overlay: "versus" }, (context, search) =>
    context.versus.showUrl(search),
  ),
  route(
    "/team/history",
    { section: "team-mmr", tab: "team-mmr-history" },
    showTeamHistory,
  ),
  ...tabRoutes(
    "/team/history",
    { section: "team-mmr" },
    TEAM_HISTORY_TABS,
    () => showTeamHistory,
  ),
]);
