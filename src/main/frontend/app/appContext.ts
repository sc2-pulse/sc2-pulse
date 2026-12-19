import { createBrowserApi } from "../core/api/browserClient";
import type { ApiClient } from "../core/api/client";
import { createMyAccount } from "../core/auth/myAccount";
import { readAccountData } from "../core/browser/accountData";
import { getCsrfToken } from "../core/browser/cookies";
import { hasLocationSearchParam } from "../core/browser/environment";
import { browserRateLimiterApis } from "../core/browser/rateLimiterApis";
import { readRuntimeConfig } from "../core/browser/runtimeConfig";
import { createEntityBuffer } from "../core/buffer/entityBuffer";
import { createPatchCache, patchesQuery } from "../core/queries/patches";
import type { RuntimeConfig } from "../core/config/runtimeConfig";
import { createBrowserSettingsStore } from "../core/settings/browserSettings";
import type { SettingsStore } from "../core/settings/settingsStore";
import {
  browserLocalStorage,
  type KeyValueStorage,
} from "../core/settings/storage";
import { SYSTEM_CLOCK } from "../core/time/clock";
import { createCharacterController } from "../features/character";
import { createCharacterSearchController } from "../features/character-search";
import { createClanSearchController } from "../features/clan";
import { createGroupController } from "../features/group";
import {
  createFollowingLadderController,
  createLadderController,
} from "../features/ladder";
import { createOnlineController } from "../features/online";
import { createPersonalController } from "../features/personal";
import { createReportsController } from "../features/reports";
import { createRevealController } from "../features/reveal";
import { createStatsController } from "../features/stats";
import { createTeamSearchController } from "../features/team";
import { createTeamMmrController } from "../features/team-mmr";
import { createVersusController } from "../features/versus";
import { createVodSearchController } from "../features/vod";
import type { AppContext } from "./AppProviders";
import { createAppQueryClient } from "./queryClient";
import { createDialogs } from "./services/dialogs";
import { isOverlayPath } from "./routeData";
import { createRouterNavigation } from "./services/navigation";
import { createRequestStatus } from "./services/requestStatus";

export interface AppContextOptions {
  /** Failed requests outside a request's own error handling. */
  readonly reportError: (error: unknown) => void;
}

/** The page's services and feature controllers from the browser. */
export function createAppContext(options: AppContextOptions): AppContext {
  const config = readRuntimeConfig();
  return createAppContextFrom({
    ...options,
    config,
    client: createBrowserApi(config, browserRateLimiterApis(), getCsrfToken)
      .client,
    accountData: readAccountData(),
    settings: createBrowserSettingsStore(),
    storage: browserLocalStorage(),
    oauthError: hasLocationSearchParam("oauthError"),
    now: Date.now,
  });
}

export interface AppDependencies extends AppContextOptions {
  readonly config: RuntimeConfig;
  readonly client: ApiClient;
  readonly accountData: Parameters<typeof createMyAccount>[1];
  readonly settings: SettingsStore;
  /** The patch cache's storage. */
  readonly storage: KeyValueStorage;
  /** The login failed (the OAuth redirect's `oauthError` parameter). */
  readonly oauthError: boolean;
  readonly now: () => number;
}

/** The page's services and feature controllers (plan §6.3). */
export function createAppContextFrom({
  reportError,
  config,
  client,
  accountData,
  settings,
  storage,
  oauthError,
  now,
}: AppDependencies): AppContext {
  const queryClient = createAppQueryClient(reportError);
  const requestStatus = createRequestStatus(reportError);
  const dialogs = createDialogs();
  const navigation = createRouterNavigation(config.contextPath, isOverlayPath);
  const runRequest = requestStatus.run;
  const account = createMyAccount(client, accountData);
  const personal = createPersonalController({
    client,
    account,
    oauthError,
    runRequest,
    showError: requestStatus.showError,
  });
  const characterSearch = createCharacterSearchController({
    queryClient,
    client,
    runRequest,
    navigation,
  });
  const clanSearch = createClanSearchController({
    queryClient,
    client,
    runRequest,
    navigation,
  });
  const online = createOnlineController({
    queryClient,
    client,
    runRequest,
    navigation,
  });
  const stats = createStatsController(
    queryClient,
    client,
    config.applicationVersion,
    now,
  );
  const ladder = createLadderController({
    queryClient,
    client,
    now,
    runRequest,
    navigation,
    showStats: (filter) => stats.showFilter(filter),
  });
  const followingLadder = createFollowingLadderController({
    queryClient,
    client,
    now,
    runRequest,
    navigation,
  });
  const teamSearch = createTeamSearchController({
    queryClient,
    client,
    now,
    runRequest,
    navigation,
  });
  const vodSearch = createVodSearchController({
    queryClient,
    client,
    runRequest,
    navigation,
  });
  const patches = createPatchCache(
    client,
    storage,
    SYSTEM_CLOCK,
    config.patchLastBuild,
  );
  const loadPatches = () =>
    queryClient.query({ ...patchesQuery(patches), staleTime: Infinity });
  const teamMmr = createTeamMmrController({
    queryClient,
    client,
    settings,
    applicationVersion: config.applicationVersion,
    now,
    loadPatches,
    reportError,
    showError: requestStatus.showError,
    runRequest,
  });
  const character = createCharacterController({
    queryClient,
    client,
    account,
    settings,
    applicationVersion: config.applicationVersion,
    now,
    loadPatches,
    onEvidenceVotes: (votes) => {
      reports.updateEvidenceVotes(votes);
    },
    runRequest,
    navigation,
    reportError,
    showError: requestStatus.showError,
  });
  const reports = createReportsController({
    client,
    account,
    settings,
    shownCharacterId: () =>
      character.getState().shown?.character.members.character.id ?? null,
    onEvidenceVotes: (votes) => {
      character.updateEvidenceVotes(votes);
    },
    runRequest,
    closeReportForm: dialogs.closeReportForm,
    showMessage: dialogs.showMessage,
  });
  const reveal = createRevealController({
    client,
    shownCharacter: () => character.getState().shown?.character.members ?? null,
    showRevealed: (characterId) => character.open(characterId, "links"),
    closeRevealForm: dialogs.closeRevealForm,
    runRequest,
    showError: requestStatus.showError,
    reportError,
  });
  const group = createGroupController({
    queryClient,
    client,
    reportError,
    runRequest,
    navigation,
  });
  const versus = createVersusController({
    queryClient,
    client,
    settings,
    matchBatchSize: config.matchBatchSize,
    now,
    runRequest,
    navigation,
  });
  return {
    config,
    requestStatus,
    dialogs,
    navigation,
    settings,
    queryClient,
    api: client,
    account,
    buffer: createEntityBuffer(now),
    character,
    characterSearch,
    clanSearch,
    followingLadder,
    group,
    ladder,
    online,
    personal,
    reports,
    reveal,
    stats,
    teamSearch,
    teamMmr,
    versus,
    vodSearch,
  };
}
