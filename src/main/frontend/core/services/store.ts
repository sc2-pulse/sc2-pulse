/**
 * The read side of a state store (`zustand/vanilla`). Services and features'
 * actions expose it and keep the store's `setState` to themselves; components
 * read it with `ui/useStoreState`.
 */
export interface ReadonlyStore<T> {
  readonly getState: () => T;
  /** Calls the listener after every change; returns its removal. */
  readonly subscribe: (listener: () => void) => () => void;
}
