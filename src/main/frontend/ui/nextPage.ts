import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";

/** The next page of an infinite query, requested by a button. */
export interface NextPage {
  /** In progress while the next page loads, an error if it failed. */
  readonly status: LoadingStatus;
  /** Requests the page; one request at a time. */
  readonly show: () => void;
}

/** @param showError shows a failure; the loaded pages stay */
export function nextPageOf(
  query: {
    readonly isFetching: boolean;
    readonly isFetchingNextPage: boolean;
    readonly isFetchNextPageError: boolean;
    readonly fetchNextPage: (options: {
      readonly throwOnError: true;
    }) => Promise<unknown>;
  },
  showError: (error: unknown) => void,
): NextPage {
  let status: LoadingStatus = LOADING_STATUS.NONE;
  if (query.isFetchingNextPage) status = LOADING_STATUS.IN_PROGRESS;
  else if (query.isFetchNextPageError) status = LOADING_STATUS.ERROR;
  return {
    status,
    show: () => {
      if (query.isFetching) return;
      // Cancelled for another URL, it doesn't fail.
      query.fetchNextPage({ throwOnError: true }).catch(showError);
    },
  };
}
