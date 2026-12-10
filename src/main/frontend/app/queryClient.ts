import { QueryClient } from "@tanstack/react-query";

/** Legacy fetched on demand only: no retries, no background refetches. */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    },
  });
}
