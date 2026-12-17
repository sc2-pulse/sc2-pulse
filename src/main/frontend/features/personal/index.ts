// Public API of the personal feature: the personal tab ("My") of the legacy
// page (Phase 6; its tabs stay legacy until the router takeover, plan §7.1).
export { FollowingCharacters } from "./components/FollowingCharacters";
export { PersonalAccount } from "./components/PersonalAccount";
export { PersonalCharacters } from "./components/PersonalCharacters";
export { PersonalLogin } from "./components/PersonalLogin";
export { PersonalTabName } from "./components/PersonalTabName";
export {
  createPersonalController,
  type PersonalController,
} from "./controller";
