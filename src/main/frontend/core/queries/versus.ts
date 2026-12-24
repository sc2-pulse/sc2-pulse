import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { versusApiQuery, type VersusParams } from "../domain/versus";
import type { LadderMatch, MatchPage } from "./matches";
import type { QueryDefinition } from "./query";

/** The first element of the versus' query keys. */
export const VERSUS_RESOURCE = "versus";

/** The groups' clans and teams, their summary and the first matches. */
export type Versus = components["schemas"]["Versus"];

const EMPTY_VERSUS: Versus = {
  clansGroup1: [],
  teamsGroup1: [],
  clansGroup2: [],
  teamsGroup2: [],
  summary: { matches: 0, wins: 0, losses: 0 },
  matches: { navigation: {}, result: [] },
};

const EMPTY_PAGE: MatchPage = { navigation: {}, result: [] };

/** Legacy `VersusUtil.updateVersusModel`. */
export function versusQuery(
  client: ApiClient,
  params: VersusParams,
): QueryDefinition<Versus> {
  const query = versusApiQuery(params);
  return {
    queryKey: [VERSUS_RESOURCE, query],
    queryFn: async () =>
      (await unwrap(client.GET("/api/versus/common", { params: { query } }))) ??
      EMPTY_VERSUS,
  };
}

/**
 * Legacy `VersusUtil.loadNextMatchesModel`: the matches after `last`, the
 * last loaded one, newest first.
 */
export function versusMatchesQuery(
  client: ApiClient,
  params: VersusParams,
  last: LadderMatch,
): QueryDefinition<MatchPage> {
  const { date, type, mapId, region, discriminator } = last.match;
  const query = {
    ...versusApiQuery(params),
    dateCursor: date,
    typeCursor: type,
    mapCursor: mapId,
    regionCursor: region,
    discriminatorCursor: discriminator,
  };
  return {
    queryKey: [VERSUS_RESOURCE, "matches", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/versus/matches", { params: { query } }),
      )) ?? EMPTY_PAGE,
  };
}
