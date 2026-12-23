import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { current1v1MapsQuery, type SC2Map } from "../../core/queries/matches";
import { seasonsQuery } from "../../core/queries/seasons";
import { useApiClient } from "../../ui/api";
import { useRuntimeConfig } from "../../ui/runtimeConfig";

export interface CurrentMaps {
  /** Undefined until loaded. */
  readonly data: readonly SC2Map[] | undefined;
  readonly isError: boolean;
}

/** The current season's 1v1 maps, loaded once `enabled`. */
export function useCurrentMaps(enabled: boolean): CurrentMaps {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const seasons = useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
    enabled,
  });
  const season = useMemo(() => {
    const ids = (seasons.data ?? []).flatMap((s) =>
      s.pulseSeasonId == null ? [] : [s.pulseSeasonId],
    );
    return ids.length === 0 ? null : Math.max(...ids);
  }, [seasons.data]);
  const maps = useQuery({
    ...current1v1MapsQuery(client, season ?? 0),
    staleTime: Infinity,
    enabled: enabled && season !== null,
  });
  return {
    data: maps.data,
    isError:
      seasons.isError || maps.isError || (seasons.isSuccess && season === null),
  };
}
