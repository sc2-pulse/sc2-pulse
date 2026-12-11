import { createBrowserApi } from "../core/api/browserClient";
import { getCsrfToken } from "../core/browser/cookies";
import { findIslandRoots } from "../core/browser/islands";
import { browserRateLimiterApis } from "../core/browser/rateLimiterApis";
import { readRuntimeConfig } from "../core/browser/runtimeConfig";
import { createBrowserSettingsStore } from "../core/settings/browserSettings";
import { createOnlineController, parseOnlineParams } from "../features/online";
import { createStatsController, parseLadderFilter } from "../features/stats";
import { reportLegacyError } from "../legacy-bridge/legacyRequests";
import { exposeReactApi } from "../legacy-bridge/reactApi";
import { mountIslands } from "./islands";
import { createAppQueryClient } from "./queryClient";

/** Mounts the React islands of the page; pages without islands do nothing. */
export function startApp(): void {
  const roots = findIslandRoots();
  if (roots.length === 0) return;
  const config = readRuntimeConfig();
  const queryClient = createAppQueryClient(reportLegacyError);
  const { client } = createBrowserApi(
    config,
    browserRateLimiterApis(),
    getCsrfToken,
  );
  const online = createOnlineController(queryClient, client);
  const stats = createStatsController(
    queryClient,
    client,
    config.applicationVersion,
    Date.now,
  );
  // Before legacy startup restores the URL's view (jQuery ready).
  exposeReactApi({
    showOnline: (search) => {
      const params = parseOnlineParams(search);
      return params === null ? Promise.resolve() : online.show(params);
    },
    showStats: (formParams) => {
      const filter = parseLadderFilter(new URLSearchParams(formParams));
      return filter === null ? Promise.resolve() : stats.show(filter);
    },
  });
  mountIslands(roots, {
    config,
    settings: createBrowserSettingsStore(),
    queryClient,
    api: client,
    online,
    stats,
  });
}
