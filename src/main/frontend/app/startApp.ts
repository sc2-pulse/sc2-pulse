import { createBrowserApi } from "../core/api/browserClient";
import { createMyAccount } from "../core/auth/myAccount";
import { readAccountData } from "../core/browser/accountData";
import { createEntityBuffer } from "../core/buffer/entityBuffer";
import { getCsrfToken } from "../core/browser/cookies";
import {
  hasLocationSearchParam,
  showLegacySignedInSections,
} from "../core/browser/environment";
import { findIslandRoots } from "../core/browser/islands";
import { browserRateLimiterApis } from "../core/browser/rateLimiterApis";
import { readRuntimeConfig } from "../core/browser/runtimeConfig";
import { createPatchCache, patchesQuery } from "../core/queries/patches";
import { createBrowserSettingsStore } from "../core/settings/browserSettings";
import { browserLocalStorage } from "../core/settings/storage";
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
import { notifyLegacyBufferChange } from "../legacy-bridge/legacyBuffer";
import { setLegacyLadderState } from "../legacy-bridge/legacyLadder";
import { setLegacyAccount } from "../legacy-bridge/legacyPersonal";
import { reportLegacyError } from "../legacy-bridge/legacyRequests";
import { onLegacyRevealModalShow } from "../legacy-bridge/legacyReveal";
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
  const account = createMyAccount(client, readAccountData());
  // Legacy reads it once its startup has waited for this module.
  setLegacyAccount(account.getState().data);
  account.subscribe(() => {
    setLegacyAccount(account.getState().data);
  });
  showLegacySignedInSections(account.getState().data !== null);
  const personal = createPersonalController(client, account, {
    oauthError: hasLocationSearchParam("oauthError"),
  });
  const characterSearch = createCharacterSearchController(queryClient, client);
  const clanSearch = createClanSearchController(queryClient, client);
  const online = createOnlineController(queryClient, client);
  const stats = createStatsController(
    queryClient,
    client,
    config.applicationVersion,
    Date.now,
  );
  const ladder = createLadderController({
    queryClient,
    client,
    now: Date.now,
    showStats: (formParams) => stats.showParams(formParams),
    onShown: setLegacyLadderState,
  });
  const followingLadder = createFollowingLadderController(
    queryClient,
    client,
    Date.now,
  );
  const teamSearch = createTeamSearchController(queryClient, client, Date.now);
  const vodSearch = createVodSearchController(queryClient, client);
  const settings = createBrowserSettingsStore();
  const patches = createPatchCache(
    client,
    browserLocalStorage(),
    SYSTEM_CLOCK,
    config.patchLastBuild,
  );
  const teamMmr = createTeamMmrController({
    queryClient,
    client,
    settings,
    applicationVersion: config.applicationVersion,
    now: Date.now,
    loadPatches: () =>
      queryClient.query({ ...patchesQuery(patches), staleTime: Infinity }),
  });
  const character = createCharacterController({
    queryClient,
    client,
    account,
    settings,
    applicationVersion: config.applicationVersion,
    now: Date.now,
    loadPatches: () =>
      queryClient.query({ ...patchesQuery(patches), staleTime: Infinity }),
    onEvidenceVotes: (votes) => {
      reports.updateEvidenceVotes(votes);
    },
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
  });
  const reveal = createRevealController({
    client,
    shownCharacter: () => character.getState().shown?.character.members ?? null,
    openCharacter: (characterId) =>
      character.open(characterId, { fullReload: false }),
    reportError: reportLegacyError,
  });
  onLegacyRevealModalShow(reveal.open);
  const group = createGroupController({
    queryClient,
    client,
    reportError: reportLegacyError,
  });
  const versus = createVersusController({
    queryClient,
    client,
    settings,
    matchBatchSize: config.matchBatchSize,
    now: Date.now,
  });
  const buffer = createEntityBuffer(Date.now);
  buffer.subscribe(notifyLegacyBufferChange);
  // Before legacy startup restores the URL's view (jQuery ready).
  exposeReactApi({
    showOnline: (search) => online.showUrl(search),
    showLadder: (search) => ladder.showUrl(search),
    showFollowingLadder: (search) => followingLadder.showUrl(search),
    showCharacterSearch: (search) => characterSearch.showParams(search),
    showClanSearch: (search) => clanSearch.showUrl(search),
    showTeamSearch: (search) => teamSearch.showUrl(search),
    showVodSearch: (search) => vodSearch.show(search),
    showTeamMmr: (search) => teamMmr.showUrl(search),
    teamMmrTitle: () => teamMmr.title(),
    teamMmrDescription: () => teamMmr.description(),
    openCharacter: (characterId, options) =>
      character.open(characterId, options),
    showCharacter: (search) => character.showUrl(search),
    characterTitle: () => character.title(),
    characterDescription: () => character.description(),
    showGroup: (search) => group.showUrl(search),
    groupTitle: () => group.title(),
    showVersus: (search) => versus.showUrl(search),
    versusTitle: () => versus.title(),
    toggleTeamBuffer: (team) => {
      buffer.toggleTeam(team);
    },
    toggleClanBuffer: (clan) => {
      buffer.toggleClan(clan);
    },
    isTeamBuffered: (teamId) => buffer.getState().teams.has(teamId),
    isClanBuffered: (clanId) => buffer.getState().clans.has(clanId),
  });
  mountIslands(roots, {
    config,
    settings,
    queryClient,
    api: client,
    account,
    buffer,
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
  });
}
