import { useSyncExternalStore } from "react";
import type { ReportsController, ReportsState } from "../controller";

export function useReportsState(controller: ReportsController): ReportsState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
}
