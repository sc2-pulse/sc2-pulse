import { useQuery } from "@tanstack/react-query";
import {
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from "react";
import type { QueryDefinition } from "../../../core/queries/query";
import { seasonsQuery } from "../../../core/queries/seasons";
import { useApiClient } from "../../../ui/api";
import { useFormats } from "../../../ui/formats";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { linkTabPaneHeights } from "../../../core/browser/tabPaneHeights";
import type { StatsController, StatsShown } from "../controller";
import { statsSeasons, type StatsSeasons } from "../model/seasons";

export function useStatsShown(controller: StatsController): StatsShown | null {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
}

/**
 * Data the controller loaded before showing; never refetched here. Failed
 * requests stay empty (legacy kept the tables empty).
 */
export function useLoaded<T>(definition: QueryDefinition<T>): T | undefined {
  return useQuery({ ...definition, staleTime: Infinity, retryOnMount: false })
    .data;
}

export function useStatsSeasons(shown: StatsShown): StatsSeasons | undefined {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const seasons = useLoaded(seasonsQuery(client, applicationVersion));
  const { monthDate } = useFormats();
  return useMemo(
    () =>
      seasons === undefined
        ? undefined
        : statsSeasons(seasons, shown.shownAt, monthDate),
    [seasons, shown.shownAt, monthDate],
  );
}

/**
 * Links the tab pane heights when the chart tab is shown with new stats,
 * like legacy chart tabs (not if the tab's stats failed to load).
 */
export function useLinkedTabHeight(
  shown: StatsShown,
  loaded: boolean,
): RefObject<HTMLHeadingElement | null> {
  const ref = useRef<HTMLHeadingElement>(null);
  const active = useIsActiveTabPane(ref);
  useEffect(() => {
    const pane = ref.current?.closest(".tab-pane");
    if (active && loaded && pane != null) linkTabPaneHeights(pane);
  }, [active, loaded, shown]);
  return ref;
}
