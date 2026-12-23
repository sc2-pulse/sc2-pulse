import { useSyncExternalStore } from "react";
import type { ReadonlyStore } from "../core/services/store";

/** The store's current state; re-renders when it changes. */
export function useStoreState<S>(store: ReadonlyStore<S>): S;
/**
 * The selected part of the store's current state; re-renders when it changes.
 *
 * @param selector returns a part of the state or a primitive, never a new
 * object: that would re-render endlessly
 */
export function useStoreState<S, T>(
  store: ReadonlyStore<S>,
  selector: (state: S) => T,
): T;
export function useStoreState<S, T>(
  store: ReadonlyStore<S>,
  selector?: (state: S) => T,
): S | T {
  const read = () => {
    const state = store.getState();
    return selector === undefined ? state : selector(state);
  };
  // The server renders the current state too, unlike Zustand's `useStore`,
  // which renders the initial one: data loaded before rendering is shown.
  return useSyncExternalStore(store.subscribe, read, read);
}
