import { createStore } from "zustand/vanilla";
import { ApiVersionChangedError } from "../../core/api/errors";
import { errorMessage } from "../../core/api/errorMessages";
import type { RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";

export interface RequestStatusState {
  /** User requests running. */
  readonly pending: number;
  /** Those whose content the views don't show yet. */
  readonly awaited: number;
  /** Those without an indicator of their own: the loading overlay shows. */
  readonly blocking: number;
  /** The error dialog's text; null when the dialog is closed. */
  readonly error: string | null;
  /** The server runs a newer version: the page reloads. */
  readonly versionChanged: boolean;
}

/** The app's user requests. */
export interface RequestStatus extends ReadonlyStore<RequestStatusState> {
  readonly run: RunRequest;
  /** {@link run} without the overlay: the view shows its own indicator. */
  readonly runInView: RunRequest;
  /** Shows a failure that happened outside {@link run}. */
  readonly showError: (error: unknown) => void;
  readonly dismissError: () => void;
}

/** @param onError every shown failure, e.g. to mark the page */
export function createRequestStatus(
  onError: (error: unknown) => void = () => undefined,
): RequestStatus {
  const store = createStore<RequestStatusState>(() => ({
    pending: 0,
    awaited: 0,
    blocking: 0,
    error: null,
    versionChanged: false,
  }));
  const showError = (error: unknown) => {
    // Not an error: the update dialog is shown and the page reloads.
    if (error instanceof ApiVersionChangedError) {
      store.setState({ versionChanged: true });
      return;
    }
    onError(error);
    store.setState({ error: errorMessage(error) });
  };

  const count = (pending: number, blocking: number, awaited: number) => {
    const state = store.getState();
    store.setState({
      pending: state.pending + pending,
      blocking: state.blocking + blocking,
      awaited: state.awaited + awaited,
    });
  };
  const runner =
    (blocking: 0 | 1): RunRequest =>
    async (task) => {
      count(1, blocking, 1);
      let awaited = 1;
      const contentShown = () => {
        if (awaited === 0) return;
        awaited = 0;
        count(0, 0, -1);
      };
      try {
        await task(contentShown);
        return true;
      } catch (error) {
        showError(error);
        return false;
      } finally {
        count(-1, -blocking, -awaited);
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
  return onceZero(requestStatus, "pending", task);
}

/**
 * Runs `task` once the views show the content of every request, before it's
 * painted; older content of a visited URL counts, its request may still run.
 * Returns its cancellation.
 */
export function afterContentShown(
  requestStatus: RequestStatus,
  task: () => void,
): () => void {
  return onceZero(requestStatus, "awaited", task);
}

function onceZero(
  requestStatus: RequestStatus,
  count: "pending" | "awaited",
  task: () => void,
): () => void {
  if (requestStatus.getState()[count] === 0) {
    task();
    return () => undefined;
  }
  const unsubscribe = requestStatus.subscribe(() => {
    if (requestStatus.getState()[count] !== 0) return;
    unsubscribe();
    task();
  });
  return unsubscribe;
}
