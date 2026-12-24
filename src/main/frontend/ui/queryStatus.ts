import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";

/** A query's legacy loading status; disabled queries (inactive tabs): none. */
export function queryLoadingStatus(query: {
  readonly isError: boolean;
  readonly isSuccess: boolean;
  readonly isFetching: boolean;
}): LoadingStatus {
  if (query.isError) return LOADING_STATUS.ERROR;
  if (query.isSuccess) return LOADING_STATUS.COMPLETE;
  return query.isFetching ? LOADING_STATUS.IN_PROGRESS : LOADING_STATUS.NONE;
}

/** {@link queryLoadingStatus}, also in progress while older data is shown. */
export function queryReloadStatus(query: {
  readonly isError: boolean;
  readonly isSuccess: boolean;
  readonly isFetching: boolean;
}): LoadingStatus {
  return query.isFetching
    ? LOADING_STATUS.IN_PROGRESS
    : queryLoadingStatus(query);
}

/**
 * A tab's query of a view opened at the time: every open loads it again, once,
 * and shows its cached data until then.
 *
 * @param openedAt epoch millis
 */
export function loadedSince<
  Q extends { readonly queryKey: readonly unknown[] },
>(query: Q, openedAt: number) {
  return {
    ...query,
    staleTime: ({
      state,
    }: {
      readonly state: { readonly dataUpdatedAt: number };
    }) => (state.dataUpdatedAt >= openedAt ? Infinity : 0),
  };
}

/**
 * A tab's query of one open of the view: every open loads it again, like
 * legacy reset its tabs; within an open it's loaded once.
 */
export function perOpen<Q extends { readonly queryKey: readonly unknown[] }>(
  query: Q,
  openId: number,
): Q & { readonly staleTime: number } {
  return {
    ...query,
    queryKey: [...query.queryKey, "open", openId],
    staleTime: Infinity,
  };
}
