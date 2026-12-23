import { useStoreState } from "../../../ui/useStoreState";
import type { ReportsController, ReportsState } from "../controller";

export function useReportsState(controller: ReportsController): ReportsState {
  return useStoreState(controller);
}
