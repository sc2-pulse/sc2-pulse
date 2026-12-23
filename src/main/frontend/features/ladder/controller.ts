import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import type { LadderFilter } from "../../core/queries/stats";
import {
  followingLadderQuery,
  type LadderTeam,
} from "../../core/queries/teams";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import {
  LADDER_FILTER_PARAMS,
  ladderFilterUrlParams,
  parseLadderFilter,
} from "./filter";
import { followingLadderUrlParams } from "./model";

/** The following ladder's route. */
export const FOLLOWING_LADDER_PATH = "/personal/ladder";

const sameFilter = (a: LadderFilter, b: LadderFilter | null | undefined) =>
  b != null &&
  ladderFilterUrlParams(a).toString() === ladderFilterUrlParams(b).toString();

/** Whether the URL has any filter parameter (a bare route has none). */
const hasFilter = (search: URLSearchParams) =>
  LADDER_FILTER_PARAMS.some((name) => search.has(name));

/** A shown following ladder (legacy `VIEW.FOLLOWING_LADDER` model). */
export interface FollowingLadderShown {
  readonly filter: LadderFilter;
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

export interface FollowingLadderState {
  readonly shown: FollowingLadderShown | null;
  /** The last valid requested filter; the form follows it. */
  readonly formFilter: LadderFilter | null;
}

/** The shown following ladder (the personal tab), from its URL or form. */
export interface FollowingLadderController extends ReadonlyStore<FollowingLadderState> {
  /**
   * The route's URL: loads and shows its filter, unless it's shown or the
   * URL has none (the bare route shows the form only). A failed URL shows no
   * teams.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields, then their URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
}

export interface FollowingLadderControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly now: () => number;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createFollowingLadderController({
  queryClient,
  client,
  now,
  runRequest,
  navigation,
}: FollowingLadderControllerOptions): FollowingLadderController {
  const store = createStore<FollowingLadderState>(() => ({
    shown: null,
    formFilter: null,
  }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

  // Loads and shows the teams; false if it was superseded.
  async function load(filter: LadderFilter): Promise<boolean> {
    store.setState({ formFilter: filter });
    const current = ++loads;
    const { regions, leagues, ...rest } = filter;
    // staleTime 0: every search refetches, like legacy.
    const teams = await ifCurrent(
      queryClient.query(
        followingLadderQuery(client, {
          ...rest,
          region: [...regions],
          league: [...leagues],
        }),
      ),
      () => current === loads,
    );
    if (teams === undefined) return false;
    store.setState({ shown: { filter, teams, loadedAt: now() } });
    return true;
  }

  return {
    showUrl: async (search) => {
      if (!hasFilter(search)) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const filter = parseLadderFilter(search);
        if (!sameFilter(filter, store.getState().shown?.filter)) {
          await load(filter);
          return;
        }
        store.setState({ formFilter: filter });
      });
      const current = loads;
      // A failed URL shows no teams, not the previous one's.
      if ((await request) || current !== loads) return;
      store.setState({ shown: null });
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const filter = parseLadderFilter(fields);
        if (await load(filter))
          recordUrl(FOLLOWING_LADDER_PATH, followingLadderUrlParams(filter));
      });
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
