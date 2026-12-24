// Promise.allSettled helpers.

import { LOADING_STATUS } from "./enums";
import type { LoadingStatus } from "./enums";

export function getAllSettledLoadingStatus(
  results: readonly PromiseSettledResult<unknown>[],
  fulfilledStatus: LoadingStatus = LOADING_STATUS.COMPLETE,
): LoadingStatus {
  return results.some((result) => result.status === "rejected")
    ? LOADING_STATUS.ERROR
    : fulfilledStatus;
}

/** Throws the first rejection reason, wrapped (`new Error(reason)`). */
export function throwFirstSettledError(
  results: readonly PromiseSettledResult<unknown>[],
): void {
  for (const result of results)
    if (result.status === "rejected" && result.reason != null)
      throw new Error(String(result.reason), { cause: result.reason });
}
