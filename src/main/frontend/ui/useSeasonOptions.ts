import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { LoadingStatus } from "../core/domain/enums";
import { indexSeasons, withSeasonMeta } from "../core/domain/seasons";
import { seasonsQuery } from "../core/queries/seasons";
import { useApiClient } from "./api";
import { useFormats } from "./formats";
import { queryLoadingStatus } from "./queryStatus";
import { useRuntimeConfig } from "./runtimeConfig";

function useSeasons() {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  return useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
  });
}

/** The loading status of the season list, e.g. for the current season. */
export function useSeasonsStatus(): LoadingStatus {
  return queryLoadingStatus(useSeasons());
}

export interface SeasonOption {
  /** The pulse season id. */
  readonly id: string;
  readonly name: string;
}

/**
 * Seasons of the region with the most seasons, newest first (legacy
 * `SeasonUtil.updateSeasons`, `.season-picker` options); names are as of
 * their loading.
 */
export function useSeasonOptions(): readonly SeasonOption[] {
  const formats = useFormats();
  const { data, dataUpdatedAt } = useSeasons();
  return useMemo(() => {
    if (data === undefined || data.length === 0) return [];
    return indexSeasons(data).seasons.map((season) => ({
      id: String(season.pulseSeasonId),
      name: withSeasonMeta(season, dataUpdatedAt, formats.monthDate)
        .descriptiveName,
    }));
  }, [data, dataUpdatedAt, formats]);
}
