import type { ApiClient } from "../../core/api/client";
import type { GroupIds } from "../../core/domain/group";
import {
  groupMatchesQuery,
  type LadderMatch,
  type MatchType,
} from "../../core/queries/matches";
import type { QueryDefinition } from "../../core/queries/query";
import type { CursorPage } from "../../ui/useCursorPages";

/**
 * A page of the group's matches.
 *
 * @param typeSetting the match type setting: "all" or a match type
 */
export function matchesPageQuery(
  client: ApiClient,
  ids: GroupIds,
  typeSetting: string,
  after: string | null,
): QueryDefinition<CursorPage<LadderMatch>> {
  const type = typeSetting === "all" ? null : (typeSetting as MatchType);
  const { queryKey, queryFn } = groupMatchesQuery(client, ids, type, after);
  return {
    queryKey,
    queryFn: async () => {
      const { result, navigation } = await queryFn();
      return { items: result ?? [], after: navigation.after ?? null };
    },
  };
}
