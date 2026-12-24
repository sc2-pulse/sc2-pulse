// The page's head on client navigation: the matched route's title and
// description, the same texts the server rendered for a direct load, and the
// page views analytics get.

import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  currentLocation,
  dispatchPageShown,
  setDocumentHead,
} from "../core/browser/documentHead";
import { SERVER_CONSTANTS } from "../core/config/serverConstants";
import {
  documentTitle,
  viewHead,
  type AppViewId,
  type PageHead,
} from "../core/domain/pageHead";
import { seasonsQuery } from "../core/queries/seasons";
import { SYSTEM_CLOCK } from "../core/time/clock";
import { characterHead, characterUrlQuery } from "../features/character";
import {
  groupHead,
  groupUrlQuery,
  isEmptyGroupEntities,
} from "../features/group";
import { ladderHead } from "../features/ladder";
import { onlineHead } from "../features/online";
import { teamMmrHead, teamMmrUrlQuery } from "../features/team-mmr";
import { useUrlData } from "../ui/useUrlQuery";
import type { AppContext } from "./AppProviders";
import { isBareSearch } from "./canonicalSearch";
import type { AppRouteData } from "./routeData";
import { useMatchedUrl, useRouteData } from "./routeHooks";

const LADDER_VIEWS: ReadonlySet<string> = new Set([
  "ladder-top",
  "stats-global",
  "stats-race",
  "stats-match-up",
  "stats-league",
  "stats-region",
  "stats-tier",
]);

function isAppViewId(id: string): id is AppViewId {
  return id in SERVER_CONSTANTS.appViews;
}

/** The view a route shows (Java `AppView`): its pane id. */
export function routeViewId({
  section,
  overlay,
  tab,
  notFound,
}: AppRouteData): AppViewId {
  let id: string;
  if (notFound === true) id = "not-found";
  else if (overlay === "character") id = tab ?? "player-stats-mmr";
  else if (overlay === "group") id = tab ?? "group-group";
  else if (overlay === "versus") id = "versus";
  else if (section === "team-mmr") id = tab ?? "team-mmr-history";
  else if (section === "search-all") id = tab ?? "search";
  else id = tab ?? section ?? "stats";
  return isAppViewId(id) ? id : "stats";
}

/** Re-renders when one of the stores changes. */
function useStores(context: AppContext): void {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const changed = () => {
      setVersion((version) => version + 1);
    };
    const unsubscribers = [
      context.versus.subscribe(changed),
      context.requestStatus.subscribe(changed),
    ];
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  }, [context]);
}

/**
 * The matched route's head; null while its data loads (the previous title
 * stays, like legacy, which updated it after loading).
 */
export function useRouteHead(context: AppContext): PageHead | null {
  const routeData = useRouteData();
  const { params, search: searchString } = useMatchedUrl();
  const search = new URLSearchParams(searchString);
  useStores(context);
  const view = routeViewId(routeData);
  const ladder = LADDER_VIEWS.has(view);
  const following =
    view === "personal-following" && context.account.getState().data !== null;
  // The month of an unfinished season: the page's, like the server's.
  const [now] = useState(() => SYSTEM_CLOCK.now());
  const seasons = useQuery({
    ...seasonsQuery(context.api, context.config.applicationVersion),
    staleTime: Infinity,
    enabled: ladder || following,
  });

  const teamMmr = useUrlData(() =>
    routeData.section === "team-mmr"
      ? teamMmrUrlQuery(context.api, search)
      : null,
  );

  const character = useUrlData(() =>
    routeData.overlay === "character"
      ? characterUrlQuery(context.api, params["id"] ?? "")
      : null,
  );

  const groupEntities = useUrlData(() =>
    routeData.overlay === "group" ? groupUrlQuery(context.api, search) : null,
  );

  const head = viewHead(view);
  let shown: PageHead | null;
  if (ladder) {
    if (seasons.isPending) return null;
    // The bare route opens the current season: one page view, with its title.
    const isLadder = view === "ladder-top";
    if (
      isBareSearch(isLadder ? "ladder" : "ladderFilter", search) &&
      (seasons.data ?? []).length > 0
    )
      return null;
    return ladderHead(head, search, isLadder, seasons.data, now);
  } else if (following) {
    // Like the bare ladder: one page view.
    const isOpening = seasons.isPending || (seasons.data ?? []).length > 0;
    return isBareSearch("ladderFilter", search) && isOpening ? null : head;
  } else if (view === "online") return onlineHead(head, search);
  else if (routeData.overlay === "character") {
    if (character === undefined) shown = null;
    else if (character === null) shown = viewHead("not-found");
    else shown = characterHead(character.members, head.title);
  } else if (routeData.overlay === "group") {
    if (groupEntities === undefined) shown = null;
    else if (isEmptyGroupEntities(groupEntities)) shown = viewHead("not-found");
    else shown = groupHead(groupEntities, head.title);
  } else if (routeData.overlay === "versus")
    shown = context.versus.head(search);
  else if (routeData.section === "team-mmr") {
    if (teamMmr === undefined) shown = null;
    else if (teamMmr.teams.length === 0) shown = viewHead("not-found");
    else shown = teamMmrHead(teamMmr.teams);
  } else return head;
  // A failed load keeps the previous data: the view's texts.
  if (shown === null && context.requestStatus.getState().pending === 0)
    return head;
  return shown;
}

/**
 * Keeps the document's title and description in sync with the route and
 * reports every page a client navigation shows, once its title is final.
 * The first page isn't reported: the analytics' own page view has the
 * server's title.
 */
export function useDocumentHead(context: AppContext): void {
  const head = useRouteHead(context);
  // Undefined during a navigation: the head may be the next URL's already.
  const href = useRouterState({
    select: ({ location, resolvedLocation }) =>
      resolvedLocation?.href === location.href ? location.href : undefined,
  });
  const shown = useRef<{ href: string | undefined; location: string } | null>(
    null,
  );
  const title = head?.title;
  const description = head?.description;
  useEffect(() => {
    if (title === undefined || description === undefined) return;
    if (href === undefined) return;
    setDocumentHead({ title, description });
    const last = shown.current;
    if (last?.href === href) return;
    const location = currentLocation();
    shown.current = { href, location };
    // Same-page rewrites (canonical URL, bare route, legacy hash) are
    // redirects: they resolve once, with the final URL.
    if (last === null) return;
    dispatchPageShown({
      location,
      referrer: last.location,
      title: documentTitle(title),
    });
  }, [title, description, href]);
}
