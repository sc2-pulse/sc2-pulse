import { useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { urlSearchParamsOf, type UrlSearch } from "../core/domain/urlSearch";
import type { AppRouteData, SectionId } from "./routeData";

/** The matched route's static data (plan §11.3). */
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
