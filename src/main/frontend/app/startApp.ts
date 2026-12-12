import { createBrowserApi } from "../core/api/browserClient";
import { getCsrfToken } from "../core/browser/cookies";
import { findIslandRoots } from "../core/browser/islands";
import { browserRateLimiterApis } from "../core/browser/rateLimiterApis";
import { readRuntimeConfig } from "../core/browser/runtimeConfig";
import { createBrowserSettingsStore } from "../core/settings/browserSettings";
import { createCharacterSearchController } from "../features/character-search";
import { createClanSearchController } from "../features/clan";
import { createOnlineController } from "../features/online";
import { createStatsController } from "../features/stats";
import { createTeamSearchController } from "../features/team";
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
  const characterSearch = createCharacterSearchController(queryClient, client);
  const clanSearch = createClanSearchController(queryClient, client);
  const online = createOnlineController(queryClient, client);
  const stats = createStatsController(
    queryClient,
    client,
    config.applicationVersion,
    Date.now,
  );
  const teamSearch = createTeamSearchController(queryClient, client, Date.now);
  // Before legacy startup restores the URL's view (jQuery ready).
  exposeReactApi({
    showOnline: (search) => online.showUrl(search),
    showStats: (formParams) =>
      stats.showParams(new URLSearchParams(formParams)),
    showCharacterSearch: (search) => characterSearch.showParams(search),
    showClanSearch: (search) => clanSearch.showUrl(search),
    showTeamSearch: (search) => teamSearch.showUrl(search),
  });
  mountIslands(roots, {
    config,
    settings: createBrowserSettingsStore(),
    queryClient,
    api: client,
    characterSearch,
    clanSearch,
    online,
    stats,
    teamSearch,
  });
}
