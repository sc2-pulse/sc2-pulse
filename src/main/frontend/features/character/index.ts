// Public API of the character feature: the character view, an overlay route
// (plan §11.3).
export {
  CHARACTER_DEFAULT_TAB,
  CharacterOverlay,
} from "./components/CharacterOverlay";
export {
  createCharacterController,
  type CharacterController,
  type CharacterState,
} from "./controller";
// Page heads, shared with the server (plan §11.2).
export { characterHead } from "./model";
