import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type Clan = components["schemas"]["Clan"];
export type ClanPage = components["schemas"]["CursorNavigableResultListClan"];
/** Filters, sort and cursor of the clan search. */
export type ClanCursorQuery = NonNullable<
  paths["/api/clans"]["get"]["parameters"]["query"]
>;
export type ClanSort = NonNullable<ClanCursorQuery["sort"]>;

const EMPTY_PAGE: ClanPage = { navigation: {}, result: [] };

/** A page of clans by stats filters, in cursor order. */
export function clanCursorSearchQuery(
  client: ApiClient,
  query: ClanCursorQuery,
): QueryDefinition<ClanPage> {
  return {
    queryKey: ["clan-search", "cursor", query],
    queryFn: async () =>
      (await unwrap(client.GET("/api/clans", { params: { query } }))) ??
      EMPTY_PAGE,
  };
}

/** Clans by tag or name. */
export function clanTextSearchQuery(
  client: ApiClient,
  query: string,
): QueryDefinition<readonly Clan[]> {
  return {
    queryKey: ["clan-search", "text", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/clans?query", { params: { query: { query } } }),
      )) ?? [],
  };
}
