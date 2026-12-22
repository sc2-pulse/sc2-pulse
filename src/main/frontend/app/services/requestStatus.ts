import { ApiVersionChangedError } from "../../core/api/errors";
import { errorMessage } from "../../core/api/errorMessages";
import type { RunRequest } from "../../core/services/requests";

export interface RequestStatusState {
  /** User requests running; the loading status shows while any runs. */
  readonly pending: number;
  /** The error dialog's text; null when the dialog is closed. */
  readonly error: string | null;
  /** The server runs a newer version: the page reloads (legacy). */
  readonly versionChanged: boolean;
}

/** The app's user requests (legacy `Session.setGeneratingStatus`). */
export interface RequestStatus {
  readonly run: RunRequest;
  /** Shows a failure that happened outside {@link run}. */
  readonly showError: (error: unknown) => void;
  readonly dismissError: () => void;
  readonly getState: () => RequestStatusState;
  readonly subscribe: (listener: () => void) => () => void;
}

/**
 * @param onError every shown failure, e.g. to mark the page (legacy
 * `Session.onError`)
 */
export function createRequestStatus(
  onError: (error: unknown) => void = () => undefined,
): RequestStatus {
  let state: RequestStatusState = {
    pending: 0,
    error: null,
    versionChanged: false,
  };
  const listeners = new Set<() => void>();
  const update = (next: Partial<RequestStatusState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  const showError = (error: unknown) => {
    // Not an error: legacy shows the update dialog and reloads.
    if (error instanceof ApiVersionChangedError) {
      update({ versionChanged: true });
      return;
    }
    onError(error);
    update({ error: errorMessage(error) });
  };

  return {
    run: async (task) => {
      update({ pending: state.pending + 1 });
      try {
        await task();
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        update({ pending: state.pending - 1 });
      }
    },
    showError,
    dismissError: () => {
      update({ error: null });
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Runs `task` once no request is pending (the route's content is loaded);
 * returns its cancellation.
 */
export function afterRequests(
  requestStatus: RequestStatus,
  task: () => void,
): () => void {
  if (requestStatus.getState().pending === 0) {
    task();
    return () => undefined;
  }
  const unsubscribe = requestStatus.subscribe(() => {
    if (requestStatus.getState().pending !== 0) return;
    unsubscribe();
    task();
  });
  return unsubscribe;
}
