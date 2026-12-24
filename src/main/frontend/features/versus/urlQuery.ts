import type { ApiClient } from "../../core/api/client";
import { parseVersusParams, type VersusParams } from "../../core/domain/versus";
import type { LadderMatch } from "../../core/queries/matches";
import type { QueryDefinition } from "../../core/queries/query";
import {
  versusMatchesQuery,
  versusQuery,
  type Versus,
} from "../../core/queries/versus";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import { checkTeamStates } from "../matches";

/** A page of the versus' matches. */
export interface VersusMatches {
  /** Newest first. */
  readonly matches: readonly LadderMatch[];
  /** The size of the last loaded page: there may be more after a full one. */
  readonly lastPageSize: number;
}

export interface VersusShown extends VersusMatches {
  /** What the versus was loaded with. */
  readonly params: VersusParams;
  readonly versus: Versus;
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
        ...matchesPage(versus.matches.result),
        loadedAt: SYSTEM_CLOCK.now(),
      };
    },
  };
}

/** The matches after the shown ones; null without any. */
export function nextVersusMatchesQuery(
  client: ApiClient,
  { params, matches }: VersusShown,
): QueryDefinition<VersusMatches> | null {
  const last = matches.at(-1);
  if (last === undefined) return null;
  const { queryKey, queryFn } = versusMatchesQuery(client, params, last);
  return {
    queryKey,
    queryFn: async () => matchesPage((await queryFn()).result),
  };
}

function matchesPage(
  matches: readonly LadderMatch[] | null | undefined,
): VersusMatches {
  const page = matches ?? [];
  // A broken response fails the request, before anything renders.
  checkTeamStates(page);
  return { matches: page, lastPageSize: page.length };
}
