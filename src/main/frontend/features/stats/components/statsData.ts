import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { seasonsQuery } from "../../../core/queries/seasons";
import { useApiClient } from "../../../ui/api";
import { useFormats } from "../../../ui/formats";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { linkTabPaneHeights } from "../../../core/browser/tabPaneHeights";
import { statsSeasons, type StatsSeasons } from "../model/seasons";
import type { LadderStats } from "../urlQuery";

/**
 * The seasons as of the stats, undefined without them: the charts stay empty
 * then, like legacy. The route's loader requests them.
 */
export function useStatsSeasons({
  loadedAt,
}: LadderStats): StatsSeasons | undefined {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const { data: seasons } = useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
    retryOnMount: false,
  });
  const { monthDate } = useFormats();
  return useMemo(
    () =>
      seasons === undefined
        ? undefined
        : statsSeasons(seasons, loadedAt, monthDate),
    [seasons, loadedAt, monthDate],
  );
}

/**
 * Links the tab pane heights when the chart tab is shown with new stats,
 * like legacy chart tabs (not if the tab's stats failed to load).
 */
export function useLinkedTabHeight(
  stats: LadderStats,
  loaded: boolean,
): RefObject<HTMLHeadingElement | null> {
  const ref = useRef<HTMLHeadingElement>(null);
  const active = useIsActiveTabPane(ref);
  useEffect(() => {
    const pane = ref.current?.closest(".tab-pane");
    if (active && loaded && pane != null) linkTabPaneHeights(pane);
  }, [active, loaded, stats]);
  return ref;
}
