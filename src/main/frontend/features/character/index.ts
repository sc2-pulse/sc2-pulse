// Public API of the character feature: the character view in the legacy
// modal `#player-info` (Phase 5; the modal and its tab nav stay legacy until
// the router takeover, plan §7.1).
export { CharacterFooter } from "./components/CharacterFooter";
export { CharacterLinksTab } from "./components/CharacterLinksTab";
export { CharacterMmrTab } from "./components/CharacterMmrTab";
export {
  CharacterLinkedTab,
  CharacterMatchesTab,
  CharacterTeamsTab,
} from "./components/CharacterPanes";
export { CharacterReports } from "./components/CharacterReports";
export { CharacterTitle } from "./components/CharacterTitle";
export {
  createCharacterController,
  type CharacterController,
  type CharacterState,
} from "./controller";
