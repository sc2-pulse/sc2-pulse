import type { ApiClient } from "../../core/api/client";
import type { GroupIds } from "../../core/domain/group";
import { clanHistoryQuery } from "../../core/queries/group";
import type { QueryDefinition } from "../../core/queries/query";
import type { CursorPage } from "../../ui/useCursorPages";
import { clanHistoryRows, type ClanHistoryRow } from "./model";

/**
 * A page of the group's clan membership events (the "Clan" tab). A page whose
 * events lack their character or clan fails.
 */
export function clanHistoryPageQuery(
  client: ApiClient,
  ids: GroupIds,
  after: string | null,
): QueryDefinition<CursorPage<ClanHistoryRow>> {
  const { queryKey, queryFn } = clanHistoryQuery(client, ids, after);
  return {
    queryKey,
    queryFn: async () => {
      const { result, navigation } = await queryFn();
      return {
        items: result == null ? [] : clanHistoryRows(result),
        after: navigation.after ?? null,
      };
    },
  };
}
