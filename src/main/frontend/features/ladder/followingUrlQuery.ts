import type { ApiClient } from "../../core/api/client";
import type { QueryDefinition } from "../../core/queries/query";
import type { LadderFilter } from "../../core/queries/stats";
import {
  followingLadderQuery,
  type LadderTeam,
} from "../../core/queries/teams";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import { ladderFilterOfUrl, ladderFilterUrlParams } from "./filter";

/** The following ladder's route: a personal tab, signed in only. */
export const FOLLOWING_LADDER_PATH = "/personal/ladder";
/** The first element of the following ladder's query keys. */
export const FOLLOWING_LADDER_RESOURCE = "following-ladder";

export interface FollowingLadder {
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The teams of the following ladder's URL; null for the bare route, which opens
 * the current season's URL.
 *
 * @throws InvalidUrlParamsError
 */
export function followingLadderUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<FollowingLadder> | null {
  const filter = ladderFilterOfUrl(search);
  return filter === null ? null : followingLadderFilterQuery(client, filter);
}

export function followingLadderFilterQuery(
  client: ApiClient,
  filter: LadderFilter,
): QueryDefinition<FollowingLadder> {
  const { regions, leagues, ...rest } = filter;
  const { queryFn } = followingLadderQuery(client, {
    ...rest,
    region: [...regions],
    league: [...leagues],
  });
  return {
    queryKey: [
      FOLLOWING_LADDER_RESOURCE,
      ladderFilterUrlParams(filter).toString(),
    ],
    queryFn: async () => ({
      teams: await queryFn(),
      loadedAt: SYSTEM_CLOCK.now(),
    }),
  };
}
