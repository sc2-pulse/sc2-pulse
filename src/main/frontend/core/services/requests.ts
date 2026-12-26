// User-initiated requests: the app shows its loading status while one runs and
// its error dialog when one fails.

/**
 * Runs `task` as a user request. Never rejects: a failure is shown by the
 * app. Resolves true if the task succeeded. The task may tell that the views
 * show its content before it ends.
 */
export type RunRequest = (
  task: (contentShown: () => void) => Promise<void>,
) => Promise<boolean>;
