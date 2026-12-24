import { useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { urlSearchParamsOf, type UrlSearch } from "../core/domain/urlSearch";
import { useStoreState } from "../ui/useStoreState";
import type { AppRouteData, SectionId } from "./routeData";
import type { RequestStatus } from "./services/requestStatus";

/** The matched route's static data. */
export function useRouteData(): AppRouteData {
  return useMatches({ select: (matches) => matches.at(-1)?.staticData ?? {} });
}

export interface SectionTab {
  /**
   * The route's tab while the section is shown, its last one otherwise (the
   * section stays mounted under other sections and overlays); undefined for
   * a bare route.
   */
  readonly tab: string | undefined;
  /** The route shows the section (not another one or an overlay). */
  readonly shown: boolean;
}

export function useSectionTab(id: SectionId): SectionTab {
  const { section, tab } = useRouteData();
  const shown = section === id;
  const [last, setLast] = useState<string | undefined>(shown ? tab : undefined);
  if (shown && tab !== last) setLast(tab);
  return { tab: shown ? tab : last, shown };
}

export interface MatchedUrl {
  readonly params: Readonly<Record<string, string>>;
  readonly search: string;
}

// The matched route's path parameters and search (with "?").
export function useMatchedUrl(): MatchedUrl {
  return useMatches({
    select: (matches) => {
      const match = matches.at(-1);
      const search =
        match === undefined
          ? ""
          : urlSearchParamsOf(match.search as UrlSearch).toString();
      return {
        params: (match?.params ?? {}) as Readonly<Record<string, string>>,
        search: search === "" ? "" : `?${search}`,
      };
    },
    structuralSharing: true,
  });
}

/**
 * The route's search (with "?") while the section is shown, its last one
 * otherwise.
 */
export function useSectionSearch(shown: boolean): string {
  const { search } = useMatchedUrl();
  const [last, setLast] = useState(shown ? search : "");
  if (shown && search !== last) setLast(search);
  return shown ? search : last;
}

/**
 * The URL whose data the views show: the previous one until the requests of a
 * new one end.
 */
export function useLoadedUrl(requestStatus: RequestStatus): string {
  const url = useMatches({
    select: (matches) => {
      const match = matches.at(-1);
      if (match === undefined) return "";
      const search = urlSearchParamsOf(match.search as UrlSearch);
      return `${match.pathname}?${search.toString()}`;
    },
  });
  const loading = useStoreState(requestStatus, ({ pending }) => pending > 0);
  const [loaded, setLoaded] = useState(url);
  if (!loading && url !== loaded) setLoaded(url);
  return loading ? loaded : url;
}
