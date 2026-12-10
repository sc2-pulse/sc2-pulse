import { createContext, useContext, type ReactNode } from "react";
import type { ApiClient } from "../core/api/client";

const ApiClientContext = createContext<ApiClient | null>(null);

export interface ApiClientProviderProps {
  client: ApiClient;
  children?: ReactNode;
}

/** The page's API client (plan §6.4) for query functions. */
export function ApiClientProvider({
  client,
  children,
}: ApiClientProviderProps) {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);
  if (client === null)
    throw new Error("useApiClient needs an ApiClientProvider");
  return client;
}
