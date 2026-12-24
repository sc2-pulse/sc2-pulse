import type { ApiClient } from "../../core/api/client";
import {
  parseVersusParams,
  versusApiQuery,
  type VersusParams,
} from "../../core/domain/versus";
import type { LadderMatch } from "../../core/queries/matches";
import type {
  InfiniteQueryDefinition,
  QueryDefinition,
} from "../../core/queries/query";
import {
  VERSUS_RESOURCE,
  versusMatchesQuery,
  versusQuery,
  type Versus,
} from "../../core/queries/versus";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import { checkTeamStates } from "../matches";

export interface VersusShown {
  /** What the versus was loaded with. */
  readonly params: VersusParams;
  readonly versus: Versus;
  /** The first ones, newest first. */
  readonly matches: readonly LadderMatch[];
  /** Epoch millis; "last played" of the teams is relative to it. */
  readonly loadedAt: number;
}

/**
 * The versus of the view's URL with its first matches.
 *
 * @throws InvalidUrlParamsError for invalid parameters or an empty group
 */
export function versusUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<VersusShown> {
  const params = parseVersusParams(search);
  const { queryKey, queryFn } = versusQuery(client, params);
  return {
    queryKey,
    queryFn: async () => {
      const versus = await queryFn();
      return {
        params,
        versus,
        matches: checkedMatches(versus.matches.result),
        loadedAt: SYSTEM_CLOCK.now(),
      };
    },
  };
}

/**
 * The matches of a loaded versus: a list of its own, which starts with the
 * versus' first ones. A versus that is loaded again starts another list.
 *
 * @param batchSize the size of a full page: there may be more after it
 */
export function versusMatchesPages(
  client: ApiClient,
  { params, loadedAt }: VersusShown,
  batchSize: number,
): InfiniteQueryDefinition<readonly LadderMatch[], LadderMatch | null> {
  return {
    // The resource's: the route's loader cancels it for another URL.
    queryKey: [VERSUS_RESOURCE, "matches", versusApiQuery(params), loadedAt],
    queryFn: async ({ pageParam: last }) => {
      if (last === null) throw new Error("The versus has the first matches");
      return checkedMatches(
        (await versusMatchesQuery(client, params, last).queryFn()).result,
      );
    },
    initialPageParam: null,
    getNextPageParam: (page) =>
      page.length < batchSize ? null : (page.at(-1) ?? null),
  };
}

function checkedMatches(
  matches: readonly LadderMatch[] | null | undefined,
): readonly LadderMatch[] {
  const checked = matches ?? [];
  // A broken response fails the request, before anything renders.
  checkTeamStates(checked);
  return checked;
}
