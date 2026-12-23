import type { ApiClient } from "../../core/api/client";
import type { QueryDefinition } from "../../core/queries/query";
import {
  seasonStateQuery,
  type LadderSeasonState,
} from "../../core/queries/seasonState";
import { onlineParamsOfUrl } from "./model";

export const ONLINE_PATH = "/stats/online";

/**
 * The season states of the route's URL; null for the bare route, which opens
 * the default period's URL.
 *
 * @throws InvalidUrlParamsError
 */
export function onlineUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<readonly LadderSeasonState[]> | null {
  const params = onlineParamsOfUrl(search);
  return params === null
    ? null
    : seasonStateQuery(client, params.to, params.period);
}
