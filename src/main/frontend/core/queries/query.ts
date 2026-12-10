import type { QueryKey } from "@tanstack/query-core";

/**
 * A query's key and function (plan §6.3): framework-agnostic, used with
 * `QueryClient.fetchQuery` and React's `useQuery`.
 */
export interface QueryDefinition<T, K extends QueryKey = QueryKey> {
  readonly queryKey: K;
  readonly queryFn: () => Promise<T>;
}
