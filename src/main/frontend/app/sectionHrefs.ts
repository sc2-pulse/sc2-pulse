import { useRouter, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import type { AppContext } from "./AppProviders";
import type { AppRouteData } from "./routeData";
import { useRouteData } from "./routeHooks";

/** A shown URL and what its tab remembers of its search. */
interface ShownUrl {
  /** The router's href, without the context path. */
  readonly href: string;
  readonly rememberedSearch: AppRouteData["rememberedSearch"];
}

/**
 * From the router's resolved location: `location` changes when a navigation
 * starts, the matched route when it's loaded.
 */
function useShownUrl(): ShownUrl {
  const { rememberedSearch } = useRouteData();
  const href = useRouterState({
    select: (state) => (state.resolvedLocation ?? state.location).href,
  });
  return { href, rememberedSearch };
}

function rememberedHref(
  { href, rememberedSearch }: ShownUrl,
  context: AppContext,
): string {
  if (rememberedSearch === undefined) return href;
  const [path = "", query] = href.split("?");
  const search = rememberedSearch(
    new URLSearchParams(query),
    context,
  ).toString();
  return search === "" ? path : `${path}?${search}`;
}

/**
 * The last URL of every tab: a tab leads back to where it was, like legacy
 * tabs restored their section's parameters (`Session.sectionParams`), except
 * for values of the moment (`AppRouteData.rememberedSearch`).
 *
 * @param activeId the shown tab, undefined if none of these
 * @returns the remembered href of a tab with the context path, like the
 * features' URLs, or its fallback; with the defaults at the time of the call
 */
export function useRememberedHrefs<K extends string>(
  activeId: K | undefined,
): (id: K, fallback: string) => string {
  const { context } = useRouter().options;
  const shown = useShownUrl();
  const [urls, setUrls] = useState<ReadonlyMap<K, ShownUrl>>(() => new Map());
  if (activeId !== undefined) {
    const last = urls.get(activeId);
    if (
      last?.href !== shown.href ||
      last.rememberedSearch !== shown.rememberedSearch
    )
      setUrls(new Map(urls).set(activeId, shown));
  }
  return (id, fallback) => {
    const url = urls.get(id);
    return url === undefined
      ? fallback
      : context.config.contextPath + rememberedHref(url, context);
  };
}
