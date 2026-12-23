import { useStoreState } from "../../../ui/useStoreState";
import type { CharacterController, CharacterState } from "../controller";

export function useCharacterState(
  controller: CharacterController,
): CharacterState {
  return useStoreState(controller);
}
