import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { streamsQuery } from "../../../core/queries/streams";
import { useApiClient } from "../../../ui/api";
import { useIsDisplayed } from "../../../ui/useIsDisplayed";
import {
  filterSecondaryPlayerStreams,
  ratingRangeError,
  STREAM_REFRESH_MILLIS,
  streamParameters,
} from "../model";
import { StreamCard } from "./StreamCard";
import { useStreamFilterValues } from "./useStreamFilterValues";

export interface FeaturedStreamsProps {
  /** The island root, the `.streams-featured` container; none on the server. */
  container?: Element | undefined;
}

// Legacy `CommunityUtil.enhanceFeaturedStreams`: streams of the featured
// filters (settings tab) in the desktop side column, refreshed every minute
// while the page is visible.
export function FeaturedStreams({ container }: FeaturedStreamsProps) {
  const containerRef = useRef(container ?? null);
  // Deviation: legacy also loaded them for screens without the side column.
  const displayed = useIsDisplayed(containerRef);
  const values = useStreamFilterValues("featured");
  const parameters = useMemo(() => streamParameters(values), [values]);
  const query = useQuery({
    ...streamsQuery(useApiClient(), parameters),
    // Deviation: legacy sent invalid ranges, the server rejects them.
    enabled:
      displayed &&
      ratingRangeError(values.ratingMin, values.ratingMax) === null,
    refetchInterval: STREAM_REFRESH_MILLIS,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
  const streams = useMemo(
    () => filterSecondaryPlayerStreams(query.data?.result.streams ?? []),
    [query.data],
  );
  return streams.map((stream) => (
    <StreamCard
      key={`${stream.stream?.service ?? ""}-${stream.stream?.id ?? ""}`}
      stream={stream}
      featured={true}
      loadedAt={query.data?.loadedAt ?? 0}
    />
  ));
}
