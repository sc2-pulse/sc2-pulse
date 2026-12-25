import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { seasonsQuery } from "../../../core/queries/seasons";
import { useApiClient } from "../../../ui/api";
import { useFormats } from "../../../ui/formats";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { statsSeasons, type StatsSeasons } from "../model/seasons";
import type { LadderStats } from "../urlQuery";

/**
 * The seasons as of the stats, undefined without them: the charts stay empty
 * then. The route's loader requests them.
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
