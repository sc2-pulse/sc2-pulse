import { useSyncExternalStore } from "react";
import { isTouchDevice } from "../core/browser/environment";

const noSubscription = () => () => undefined;

/** False on the server. */
export function useIsTouchDevice(): boolean {
  return useSyncExternalStore(noSubscription, isTouchDevice, () => false);
}
