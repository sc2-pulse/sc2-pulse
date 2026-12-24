// Public API of the character feature: the character view, an overlay route.
export {
  CHARACTER_DEFAULT_TAB,
  CharacterOverlay,
} from "./components/CharacterOverlay";
export { createCharacterActions, type CharacterActions } from "./actions";
// Page heads, shared with the server.
export { characterHead } from "./model";
export { characterUrlQuery } from "./urlQuery";
