import { useSyncExternalStore } from "react";
import type { RevealController, RevealState } from "../controller";

export function useRevealState(controller: RevealController): RevealState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
}
