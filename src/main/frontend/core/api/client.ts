import createClient from "openapi-fetch";
import type { Client } from "openapi-fetch";
import type { paths } from "@generated/api-schema";
import { ApiError } from "./errors";
import {
  csrfMiddleware,
  parameterPathMiddleware,
  versionCheckMiddleware,
} from "./middleware";

export type ApiClient = Client<paths>;

export interface ApiClientConfig {
  /** Servlet context path without the trailing slash, "" for the root. */
  readonly contextPath: string;
  readonly applicationVersion: string;
  readonly getCsrfToken: () => string | undefined;
  /** Usually the cross-tab rate limiter's fetch. */
  readonly fetch: (request: Request) => Promise<Response>;
}

/** Typed client of the internal API (`@generated/api-schema`). */
export function createApiClient(config: ApiClientConfig): ApiClient {
  const client = createClient<paths>({
    baseUrl: config.contextPath,
    fetch: config.fetch,
    credentials: "same-origin",
  });
  client.use(
    parameterPathMiddleware(),
    csrfMiddleware(config.getCsrfToken),
    versionCheckMiddleware(config.applicationVersion),
  );
  return client;
}

export interface UnwrapOptions {
  /** Legacy semantics: other statuses fail even if they are 2xx. */
  readonly allowedStatuses?: readonly number[];
}

interface ClientResult<D> {
  readonly data?: D;
  readonly error?: unknown;
  readonly response: Response;
}

/**
 * Data of an allowed status, null if an allowed status has no data (e.g. an
 * allowed 404). Other statuses throw {@link ApiError}.
 */
export async function unwrap<D>(
  result: Promise<ClientResult<D>>,
  { allowedStatuses = [200] }: UnwrapOptions = {},
): Promise<D | null> {
  const { data, error, response } = await result;
  if (!allowedStatuses.includes(response.status))
    throw new ApiError(response.status, response.statusText, error);
  return data ?? null;
}
