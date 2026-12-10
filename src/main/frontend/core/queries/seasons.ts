import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type Season = components["schemas"]["Season"];

/**
 * Seasons of every region. The response is cached until the current season
 * ends; `v` (the application version, not part of the API) keeps responses of
 * other versions out, and it is the URL legacy requests, so both share the
 * browser's cached response.
 */
export function seasonsQuery(
  client: ApiClient,
  applicationVersion: string,
): QueryDefinition<readonly Season[]> {
  return {
    queryKey: ["seasons", applicationVersion],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/seasons", {
          querySerializer: () =>
            new URLSearchParams({ v: applicationVersion }).toString(),
        }),
      )) ?? [],
  };
}
