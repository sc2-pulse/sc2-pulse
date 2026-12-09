import type { RuntimeConfig } from "../config/runtimeConfig";
import { createApiClient } from "./client";
import type { ApiClient } from "./client";
import { RequestRateLimiter } from "./rateLimiter";
import type { RateLimiterEnvironment } from "./rateLimiter";

export interface BrowserApi {
  readonly client: ApiClient;
  readonly rateLimiter: RequestRateLimiter;
}

/**
 * The page's API client: requests go through the cross-tab rate limiter
 * shared with legacy code. Create once per page; the app entry passes the
 * core/browser parts.
 */
export function createBrowserApi(
  config: Pick<RuntimeConfig, "contextPath" | "applicationVersion">,
  rateLimiterApis: Omit<RateLimiterEnvironment, "fetch">,
  getCsrfToken: () => string | undefined,
): BrowserApi {
  const rateLimiter = new RequestRateLimiter({
    ...rateLimiterApis,
    fetch: (request) => fetch(request),
  });
  const client = createApiClient({
    contextPath: config.contextPath,
    applicationVersion: config.applicationVersion,
    getCsrfToken,
    fetch: rateLimiter.fetch,
  });
  return { client, rateLimiter };
}
