import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import {
  matchTypesOfValue,
  parseVersusParams,
  versusMatchTypeValue,
  type VersusParams,
} from "../../core/domain/versus";
import type { LadderMatch } from "../../core/queries/matches";
import {
  versusMatchesQuery,
  versusQuery,
  type Versus,
} from "../../core/queries/versus";
import { VERSUS_MATCH_TYPE } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { showLegacyModal } from "../../legacy-bridge/legacyCharacter";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { pushLegacyVersusHistory } from "../../legacy-bridge/legacyVersus";
import { checkTeamStates } from "../matches";
import { VERSUS_MODAL_ID, versusTitle } from "./model";

export interface VersusShown {
  readonly params: VersusParams;
  readonly versus: Versus;
  /** The loaded matches, newest first. */
  readonly matches: readonly LadderMatch[];
  /** The last batch was full: there may be more matches. */
  readonly more: boolean;
  /** Epoch millis of the load; "last played" of the teams is relative to it. */
  readonly loadedAt: number;
}

export interface VersusState {
  readonly shown: VersusShown | null;
}

/**
 * The versus view (legacy `VersusUtil`) in the legacy modal `#versus-modal`:
 * opened by versus links (match tables, the entity buffer) and
 * `?type=versus&…` links (`showUrl`). Failed loads show the legacy error
 * dialog and keep the shown versus.
 */
export interface VersusController {
  /** Never rejects. */
  readonly open: (params: VersusParams) => Promise<void>;
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The match type select's new value: the shown versus of that type. */
  readonly changeMatchType: (value: string) => Promise<void>;
  /** Appends the next matches ("More matches"); no history entry. */
  readonly loadMoreMatches: () => Promise<void>;
  readonly getState: () => VersusState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Legacy `VersusUtil.generateVersusTitle`. */
  readonly title: () => string;
}

export interface VersusControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly settings: SettingsStore;
  readonly matchBatchSize: number;
  readonly now: () => number;
}

export function createVersusController({
  queryClient,
  client,
  settings,
  matchBatchSize,
  now,
}: VersusControllerOptions): VersusController {
  let state: VersusState = { shown: null };
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();

  function update(shown: VersusShown): void {
    state = { shown };
    for (const listener of listeners) listener();
  }

  // Legacy `VersusUtil.updateVersus`: the versus, then history and the modal.
  async function open(params: VersusParams): Promise<void> {
    const load = ++loads;
    const loaded: { shown: VersusShown | null } = { shown: null };
    await runLegacyRequest(async () => {
      const versus = await queryClient.query({
        ...versusQuery(client, params),
        staleTime: 0,
      });
      const matches = versus.matches.result ?? [];
      // A broken response fails the request, before anything renders.
      checkTeamStates(matches);
      loaded.shown = {
        params,
        versus,
        matches,
        more: matches.length >= matchBatchSize,
        loadedAt: now(),
      };
    });
    // Failed or superseded.
    if (loaded.shown === null || load !== loads) return;
    update(loaded.shown);
    // Legacy: the select shows the shown type and stores it (`serializable`).
    settings.set(VERSUS_MATCH_TYPE, versusMatchTypeValue(params));
    pushLegacyVersusHistory(params);
    await showLegacyModal(VERSUS_MODAL_ID);
  }

  return {
    open,
    showUrl: async (search) => {
      let params: VersusParams;
      try {
        params = parseVersusParams(search);
      } catch (error) {
        await runLegacyRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      await open(params);
    },
    changeMatchType: async (value) => {
      const shown = state.shown;
      if (shown === null) return;
      await open({ ...shown.params, matchType: matchTypesOfValue(value) });
    },
    loadMoreMatches: async () => {
      const shown = state.shown;
      const last = shown?.matches.at(-1);
      if (shown === null || last === undefined) return;
      const load = loads;
      await runLegacyRequest(async () => {
        const page = await queryClient.query({
          ...versusMatchesQuery(client, shown.params, last),
          staleTime: 0,
        });
        const matches = page.result ?? [];
        checkTeamStates(matches);
        if (load !== loads || state.shown !== shown) return;
        update({
          ...shown,
          matches: [...shown.matches, ...matches],
          more: matches.length >= matchBatchSize,
        });
      });
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    title: () => versusTitle(state.shown?.versus ?? null),
  };
}
