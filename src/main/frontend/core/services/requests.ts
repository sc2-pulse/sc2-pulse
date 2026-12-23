// User-initiated requests (legacy `Session.setGeneratingStatus` and
// `Session.onPersonalException`): the app shows its loading status while one
// runs and its error dialog when one fails (plan §11.3).

import { ApiVersionChangedError } from "../api/errors";

/**
 * Runs `task` as a user request. Never rejects: a failure is shown by the
 * app. Resolves true if the task succeeded.
 */
export type RunRequest = (task: () => Promise<void>) => Promise<boolean>;

/**
 * The result of a request a newer one can supersede: undefined if it isn't
 * current anymore, also if it failed, so its error isn't shown over the newer
 * result. A changed server version always rejects: the page must reload.
 *
 * @param request resolves to anything but undefined
 */
export async function ifCurrent<T>(
  request: Promise<T>,
  isCurrent: () => boolean,
): Promise<T | undefined> {
  try {
    const result = await request;
    return isCurrent() ? result : undefined;
  } catch (error) {
    if (isCurrent() || error instanceof ApiVersionChangedError) throw error;
    return undefined;
  }
}
