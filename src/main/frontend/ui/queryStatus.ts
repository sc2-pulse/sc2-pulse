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
 * A query's data, none after a failure: a query that fails to load again keeps
 * its older data. It stays hidden while the next request runs.
 */
export function loadedData<T>(query: {
  readonly data: T | undefined;
  readonly isError: boolean;
}): T | undefined {
  return query.isError ? undefined : query.data;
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
