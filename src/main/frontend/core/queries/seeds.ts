// Query data the server embedded in the page (plan §11.4 route data): the
// bodies it loaded for the head tags, which the page's first load requests
// anyway.

import { hashKey, type QueryClient, type QueryKey } from "@tanstack/query-core";
import type { QueryDefinition } from "./query";

const seeds = new WeakMap<QueryClient, Set<string>>();

/**
 * Puts server data in the cache. Queries that always refetch take it once
 * ({@link seededStaleTime}).
 *
 * @param updatedAt epoch millis of the server's load
 */
export function seedQuery<T>(
  queryClient: QueryClient,
  definition: QueryDefinition<T>,
  data: T,
  updatedAt: number,
): void {
  queryClient.setQueryData<T>(definition.queryKey, data, { updatedAt });
  let keys = seeds.get(queryClient);
  if (keys === undefined) {
    keys = new Set();
    seeds.set(queryClient, keys);
  }
  keys.add(hashKey(definition.queryKey));
}

/**
 * The stale time of a load that refetches every time (`staleTime: 0`): the
 * seeded data serves the first load of its key, the page's own, which the
 * server just loaded; later loads refetch.
 */
export function seededStaleTime(
  queryClient: QueryClient,
  queryKey: QueryKey,
): number {
  return seeds.get(queryClient)?.delete(hashKey(queryKey)) === true
    ? Infinity
    : 0;
}
