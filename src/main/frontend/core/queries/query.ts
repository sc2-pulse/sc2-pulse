import type { QueryKey } from "@tanstack/query-core";

/**
 * A query's key and function: framework-agnostic, used with
 * `QueryClient.fetchQuery` and React's `useQuery`.
 */
export interface QueryDefinition<T, K extends QueryKey = QueryKey> {
  readonly queryKey: K;
  readonly queryFn: () => Promise<T>;
}

/**
 * A list loaded page by page, used with `QueryClient.infiniteQuery` and React's
 * `useInfiniteQuery`.
 */
export interface InfiniteQueryDefinition<
  TPage,
  TCursor = string | null,
  K extends QueryKey = QueryKey,
> {
  readonly queryKey: K;
  readonly queryFn: (context: {
    readonly pageParam: TCursor;
  }) => Promise<TPage>;
  readonly initialPageParam: TCursor;
  /** The next page's cursor; null after the last page. */
  readonly getNextPageParam: (lastPage: TPage) => TCursor | null;
}
