import {
  keepPreviousData,
  skipToken,
  useQuery,
  type UndefinedInitialDataOptions,
} from "@tanstack/react-query";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import type { QueryDefinition } from "../core/queries/query";
import { loadedData, queryReloadStatus } from "./queryStatus";

export interface UrlQueryResult<T> {
  /**
   * The previous URL's data stays while the new one loads; undefined without
   * data: nothing loaded yet, a failed request (also if older data of the URL
   * is cached), a bare route or invalid parameters (the loader reports them).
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
  const query = validQuery(urlQuery);
  const result = useQuery<T>({
    ...observed(query),
    placeholderData: keepPreviousData,
  });
  const { isFetching, isError } = result;
  const data = loadedData(result);
  if (query === null) return { data: undefined, status: LOADING_STATUS.NONE };
  let status: LoadingStatus = LOADING_STATUS.COMPLETE;
  if (isFetching) status = LOADING_STATUS.IN_PROGRESS;
  else if (isError) status = LOADING_STATUS.ERROR;
  else if (data === undefined) status = LOADING_STATUS.NONE;
  return { data, status };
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

function validQuery<T>(
  urlQuery: () => QueryDefinition<T> | null,
): QueryDefinition<T> | null {
  try {
    return urlQuery();
  } catch {
    return null;
  }
}
