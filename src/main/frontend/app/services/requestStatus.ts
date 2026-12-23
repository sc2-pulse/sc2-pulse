import { createStore } from "zustand/vanilla";
import { ApiVersionChangedError } from "../../core/api/errors";
import { errorMessage } from "../../core/api/errorMessages";
import type { RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";

export interface RequestStatusState {
  /** User requests running. */
  readonly pending: number;
  /** Those without an indicator of their own: the loading overlay shows. */
  readonly blocking: number;
  /** The error dialog's text; null when the dialog is closed. */
  readonly error: string | null;
  /** The server runs a newer version: the page reloads (legacy). */
  readonly versionChanged: boolean;
}

/** The app's user requests (legacy `Session.setGeneratingStatus`). */
export interface RequestStatus extends ReadonlyStore<RequestStatusState> {
  readonly run: RunRequest;
  /** {@link run} without the overlay: the view shows its own indicator. */
  readonly runInView: RunRequest;
  /** Shows a failure that happened outside {@link run}. */
  readonly showError: (error: unknown) => void;
  readonly dismissError: () => void;
}

/**
 * @param onError every shown failure, e.g. to mark the page (legacy
 * `Session.onError`)
 */
export function createRequestStatus(
  onError: (error: unknown) => void = () => undefined,
): RequestStatus {
  const store = createStore<RequestStatusState>(() => ({
    pending: 0,
    blocking: 0,
    error: null,
    versionChanged: false,
  }));
  const showError = (error: unknown) => {
    // Not an error: legacy shows the update dialog and reloads.
    if (error instanceof ApiVersionChangedError) {
      store.setState({ versionChanged: true });
      return;
    }
    onError(error);
    store.setState({ error: errorMessage(error) });
  };

  const count = (pending: number, blocking: number) => {
    const state = store.getState();
    store.setState({
      pending: state.pending + pending,
      blocking: state.blocking + blocking,
    });
  };
  const runner =
    (blocking: 0 | 1): RunRequest =>
    async (task) => {
      count(1, blocking);
      try {
        await task();
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        count(-1, -blocking);
      }
    };

  return {
    run: runner(1),
    runInView: runner(0),
    showError,
    dismissError: () => {
      store.setState({ error: null });
    },
    getState: store.getState,
    subscribe: store.subscribe,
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
