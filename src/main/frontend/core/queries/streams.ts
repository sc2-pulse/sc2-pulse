import type { components, paths } from "@generated/api-schema";
import type { ApiClient } from "../api/client";
import { ApiError } from "../api/errors";
import { SYSTEM_CLOCK, type Clock } from "../time/clock";
import type { QueryDefinition } from "./query";

export type StreamParameters = Readonly<
  NonNullable<paths["/api/streams"]["get"]["parameters"]["query"]>
>;
export type CommunityStreamResult =
  components["schemas"]["CommunityStreamResult"];
export type LadderVideoStream = components["schemas"]["LadderVideoStream"];
export type StreamTeam = NonNullable<LadderVideoStream["team"]>;

export interface LoadedStreams {
  readonly result: CommunityStreamResult;
  /** Epoch milliseconds; stream teams are current relative to it. */
  readonly loadedAt: number;
}

/**
 * Live streams with ladder data. A 500 holds the streams of the services
 * that answered and the failed services (legacy accepted 200 and 500).
 */
export function streamsQuery(
  client: ApiClient,
  parameters: StreamParameters,
  clock: Clock = SYSTEM_CLOCK,
): QueryDefinition<LoadedStreams> {
  return {
    queryKey: ["streams", parameters],
    queryFn: async () => {
      const { data, error, response } = await client.GET("/api/streams", {
        params: { query: parameters },
      });
      const loadedAt = clock.now();
      if (response.status === 200 && data !== undefined)
        return { result: data, loadedAt };
      // Other server errors have other bodies.
      if (response.status === 500 && error?.streams != null)
        return { result: error, loadedAt };
      throw new ApiError(response.status, response.statusText, error);
    },
  };
}
