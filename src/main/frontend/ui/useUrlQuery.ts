import {
  skipToken,
  useInfiniteQuery,
  useQuery,
  type UndefinedInitialDataOptions,
} from "@tanstack/react-query";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import type {
  InfiniteQueryDefinition,
  QueryDefinition,
} from "../core/queries/query";
import { nextPageOf, type NextPage } from "./nextPage";
import { loadedData, queryReloadStatus } from "./queryStatus";
import { useShownWhileLoading } from "./useShownWhileLoading";

export interface UrlQueryResult<T> {
  /**
   * The previous URL's data stays while the new one loads; undefined without
   * data: nothing loaded yet, a failed request (also if older data of the URL
   * is cached), a bare route or invalid parameters (the loader reports them).
   * Data from before one of these doesn't come back.
   */
  readonly data: T | undefined;
  /** In progress for every request, also while older data is shown. */
  readonly status: LoadingStatus;
}

/**
 * The data of a route's URL, which the route's loader requests
 * (`core/queries/urlQuery`).
 *
 * @param urlQuery the loader's query: null for a bare route, throws for
 * invalid parameters
 */
export function useUrlQuery<T>(
  urlQuery: () => QueryDefinition<T> | null,
): UrlQueryResult<T> {
  const { data, status } = useUrlEntity(urlQuery);
  // Not `keepPreviousData`: it brings back data from before a failure.
  const shown = useShownWhileLoading(data ?? null, status);
  return { data: shown ?? undefined, status };
}

/**
 * The entity of the URL (a character), see {@link useUrlQuery}: never the
 * previous URL's, its view starts empty.
 */
export function useUrlEntity<T>(
  urlQuery: () => QueryDefinition<T> | null,
): UrlQueryResult<T> {
  const query = useQuery<T>(observed(validQuery(urlQuery)));
  return { data: loadedData(query), status: queryReloadStatus(query) };
}

/**
 * The data of the URL itself, never the previous one's: what the page is, e.g.
 * its title. Undefined until it's loaded.
 *
 * @param urlQuery see {@link useUrlQuery}
 */
export function useUrlData<T>(
  urlQuery: () => QueryDefinition<T> | null,
): T | undefined {
  return useUrlEntity(urlQuery).data;
}

/** The pages of a route's URL, see {@link useUrlQuery}. */
export interface UrlPagesResult<TPage> extends UrlQueryResult<
  readonly TPage[]
> {
  /** After the loaded pages; the route doesn't know about it. */
  readonly nextPage: NextPage;
}

/**
 * The loaded pages of a route's URL, whose first ones the route's loader
 * requests (`loadUrlPages`).
 *
 * @param showError shows a failed next page
 */
export function useUrlPages<TPage>(
  urlPages: () => InfiniteQueryDefinition<TPage> | null,
  showError: (error: unknown) => void,
): UrlPagesResult<TPage> {
  const definition = validQuery(urlPages);
  const query = useInfiniteQuery({
    queryKey: definition?.queryKey ?? ["no-url-pages"],
    queryFn: definition?.queryFn ?? skipToken,
    initialPageParam: definition?.initialPageParam ?? null,
    getNextPageParam: definition?.getNextPageParam ?? (() => null),
    enabled: false,
  });
  // A next page or its failure leaves the loaded ones.
  const isNextPage = query.isFetchingNextPage || query.isFetchNextPageError;
  const status = isNextPage
    ? LOADING_STATUS.COMPLETE
    : queryReloadStatus(query);
  const loaded = isNextPage ? query.data : loadedData(query);
  const shown = useShownWhileLoading(loaded?.pages ?? null, status);
  return {
    data: shown ?? undefined,
    status,
    nextPage: nextPageOf(query, showError),
  };
}

/** Options that only read the query: the route's loader requests it. */
function observed<T>(
  query: QueryDefinition<T> | null,
): UndefinedInitialDataOptions<T> {
  return {
    queryKey: query?.queryKey ?? ["no-url-query"],
    queryFn: query?.queryFn ?? skipToken,
    enabled: false,
  };
}

function validQuery<Q>(urlQuery: () => Q | null): Q | null {
  try {
    return urlQuery();
  } catch {
    return null;
  }
}
