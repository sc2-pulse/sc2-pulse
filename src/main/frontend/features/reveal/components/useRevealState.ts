import { useStoreState } from "../../../ui/useStoreState";
import type { RevealController, RevealState } from "../controller";

export function useRevealState(controller: RevealController): RevealState {
  return useStoreState(controller);
}
