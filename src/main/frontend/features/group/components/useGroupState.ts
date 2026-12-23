import { useStoreState } from "../../../ui/useStoreState";
import type { GroupController, GroupState } from "../controller";

export function useGroupState(controller: GroupController): GroupState {
  return useStoreState(controller);
}
