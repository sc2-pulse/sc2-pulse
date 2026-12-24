// Queries keyed by a route's URL: the route's loader requests the data, the
// view reads the query of its URL from the cache (`ui/useUrlQuery`). An answer
// belongs to its key, so a slow one can't replace the data of a newer URL.

import {
  CancelledError,
  notifyManager,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/query-core";
import type { InfiniteQueryDefinition, QueryDefinition } from "./query";
import { seededStaleTime } from "./seeds";

/**
 * Loads a URL's data into the cache. Data a view already shows isn't requested
 * again, unless it was invalidated (a resubmitted form); the server's data
 * serves the page's first load (`seeds`). Requests of the
 * resource's other URLs are cancelled: neither their data nor their errors are
 * wanted anymore.
 *
 * @param resource the first element of the resource's query keys
 * @param urlQuery the URL's query; null if the URL requests nothing (a bare
 * route). It may throw for invalid parameters: the promise rejects.
 * @returns the URL's data; undefined without a query or if it was cancelled
 */
export function loadUrlQuery<T>(
  queryClient: QueryClient,
  resource: string,
  urlQuery: () => QueryDefinition<T> | null,
): Promise<T | undefined> {
  return loadUrl(queryClient, resource, urlQuery, (query, staleTime) =>
    queryClient.query({ ...query, staleTime }),
  );
}

/**
 * {@link loadUrlQuery} for a list of pages. Returning to a URL refreshes every
 * loaded page, in order; a resubmitted form starts over with the first one. The
 * older pages stay until the new ones replace them at once.
 */
export function loadUrlPages<TPage>(
  queryClient: QueryClient,
  resource: string,
  urlPages: () => InfiniteQueryDefinition<TPage> | null,
): Promise<InfiniteData<TPage, string | null> | undefined> {
  return loadUrl(queryClient, resource, urlPages, async (query, staleTime) => {
    const { queryKey } = query;
    const isResubmitted =
      queryClient.getQueryState(queryKey)?.isInvalidated === true;
    if (!isResubmitted)
      return queryClient.infiniteQuery({ ...query, staleTime });
    // The request of a next page would be used for this one.
    await queryClient.cancelQueries({ queryKey, exact: true });
    return queryClient.infiniteQuery({ ...query, staleTime, pages: 1 });
  });
}

async function loadUrl<T, Q extends { readonly queryKey: QueryKey }>(
  queryClient: QueryClient,
  resource: string,
  urlQuery: () => Q | null,
  request: (query: Q, staleTime: number) => Promise<T>,
): Promise<T | undefined> {
  let query: Q | null = null;
  try {
    query = urlQuery();
  } finally {
    cancelOthers(queryClient, resource, query);
  }
  if (query === null) return undefined;
  const staleTime = seededStaleTime(queryClient, query.queryKey);
  if (isShown(queryClient, query))
    return queryClient.getQueryData<T>(query.queryKey);
  try {
    return await request(query, staleTime);
  } catch (error) {
    if (!(error instanceof CancelledError)) throw error;
    return undefined;
  } finally {
    // The request ends once the views show its result, e.g. to scroll to it.
    await viewsNotified();
  }
}

function cancelOthers(
  queryClient: QueryClient,
  resource: string,
  query: { readonly queryKey: QueryKey } | null,
): void {
  const current =
    query === null
      ? undefined
      : queryClient.getQueryCache().find({ queryKey: query.queryKey });
  void queryClient.cancelQueries({
    queryKey: [resource],
    predicate: (other) => other !== current,
  });
}

function isShown(
  queryClient: QueryClient,
  { queryKey }: { readonly queryKey: QueryKey },
): boolean {
  const query = queryClient.getQueryCache().find({ queryKey });
  return (
    query !== undefined &&
    query.getObserversCount() > 0 &&
    query.state.status === "success" &&
    !query.state.isInvalidated
  );
}

// The cache notifies its observers in scheduled batches, in order.
function viewsNotified(): Promise<void> {
  return new Promise((resolve) => {
    notifyManager.schedule(resolve);
  });
}
