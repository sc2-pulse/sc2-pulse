// What each route shows: the layout keeps visited section panes mounted and
// decides from the matched route's static data which pane, tab or overlay is
// active.

import type { AppContext } from "./AppProviders";

/** Pane ids of the app's sections; the main tabs are `<id>-tab`. */
export type SectionId =
  "stats" | "online" | "search-all" | "personal" | "settings" | "team-mmr";

/** Sections with a main tab, in tab order. */
export const MAIN_SECTIONS = [
  "stats",
  "online",
  "search-all",
  "personal",
  "settings",
] as const satisfies readonly SectionId[];

/** Views shown over the last section (embedded modal look). */
export type OverlayId = "character" | "group" | "versus";

export interface AppRouteData {
  /** The section pane the route shows. */
  readonly section?: SectionId;
  /** The view the route shows over the last section. */
  readonly overlay?: OverlayId;
  /** The section's or overlay's tab pane id, e.g. "stats-race". */
  readonly tab?: string;
  /**
   * The element a new URL of the route scrolls to once loaded (legacy
   * `HistoryUtil.restoreState` targets): the results the URL shows.
   */
  readonly scrollTo?: string;
  /**
   * What the route's tab remembers of a URL's search; all of it by default.
   * Values of the moment (a date, the season, a player's name) are never
   * remembered: required ones get their current default.
   */
  readonly rememberedSearch?: (
    search: URLSearchParams,
    context: AppContext,
  ) => URLSearchParams;
  /** No route has the path: the not-found view. */
  readonly notFound?: boolean;
}

declare module "@tanstack/react-router" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- declaration merging needs an interface
  interface StaticDataRouteOption extends AppRouteData {}
}

/** Where a main tab leads before its section was visited (router paths). */
export const SECTION_DEFAULT_PATHS: Readonly<Record<SectionId, string>> = {
  stats: "/",
  online: "/stats/online",
  "search-all": "/search/players",
  personal: "/personal",
  settings: "/settings",
  "team-mmr": "/team/history",
};

/** Overlay routes: `/character/{id}[/{tab}]`, `/group[/{tab}]`, `/versus`. */
export function isOverlayPath(path: string): boolean {
  return /^\/(character\/[^/]+|group|versus)(\/[^/]*)?$/.test(path);
}

/** Overlay tab segments → tab pane ids. */
export const CHARACTER_TABS: Readonly<Record<string, string>> = {
  mmr: "player-stats-mmr",
  teams: "player-stats-history",
  characters: "player-stats-characters",
  matches: "player-stats-matches",
  links: "player-stats-player",
};
export const GROUP_TABS: Readonly<Record<string, string>> = {
  group: "group-group",
  teams: "group-teams",
  characters: "group-characters",
  matches: "group-matches",
  "clan-history": "group-clan",
  links: "group-links",
};

/** A tab pane's segment; the default tab has none (entity view rule). */
export function tabSegment(
  tabs: Readonly<Record<string, string>>,
  tab: string,
  defaultTab: string,
): string {
  if (tab === defaultTab) return "";
  const segment = Object.keys(tabs).find((key) => tabs[key] === tab);
  return segment === undefined ? "" : `/${segment}`;
}
/** Team history tab segments → tab pane ids. */
export const TEAM_HISTORY_TABS: Readonly<Record<string, string>> = {
  history: "team-mmr-history",
  teams: "team-mmr-teams",
};
