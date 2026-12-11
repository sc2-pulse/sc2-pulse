import { QueryCache, QueryClient } from "@tanstack/react-query";

/**
 * Legacy fetched on demand only: no retries, no background refetches.
 * `onError` gets every failed query, including background refreshes.
 */
export function createAppQueryClient(
  onError?: (error: Error) => void,
): QueryClient {
  return new QueryClient({
    ...(onError === undefined
      ? {}
      : { queryCache: new QueryCache({ onError }) }),
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  });
}
