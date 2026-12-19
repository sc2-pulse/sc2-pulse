// User-initiated requests (legacy `Session.setGeneratingStatus` and
// `Session.onPersonalException`): the app shows its loading status while one
// runs and its error dialog when one fails (plan §11.3).

/**
 * Runs `task` as a user request. Never rejects: a failure is shown by the
 * app. Resolves true if the task succeeded.
 */
export type RunRequest = (task: () => Promise<void>) => Promise<boolean>;
