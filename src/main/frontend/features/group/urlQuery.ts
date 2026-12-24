import type { ApiClient } from "../../core/api/client";
import { parseGroupParams } from "../../core/domain/group";
import {
  groupEntitiesQuery,
  type GroupEntities,
} from "../../core/queries/group";
import type { QueryDefinition } from "../../core/queries/query";

/**
 * The entities of the view's URL; empty if none of them exist
 * (`isEmptyGroupEntities`).
 *
 * @throws InvalidUrlParamsError for invalid ids or none
 */
export function groupUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<GroupEntities> {
  return groupEntitiesQuery(client, parseGroupParams(search));
}
