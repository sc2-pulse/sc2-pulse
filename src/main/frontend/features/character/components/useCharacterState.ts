import { useSyncExternalStore } from "react";
import type { CharacterController, CharacterState } from "../controller";

export function useCharacterState(
  controller: CharacterController,
): CharacterState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
}
