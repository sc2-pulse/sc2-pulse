import { useSyncExternalStore } from "react";
import type { GroupController, GroupState } from "../controller";

export function useGroupState(controller: GroupController): GroupState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
}
