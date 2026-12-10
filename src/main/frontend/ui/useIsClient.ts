import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

// False during server rendering and hydration, true afterwards: gates portals to document.body.
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
