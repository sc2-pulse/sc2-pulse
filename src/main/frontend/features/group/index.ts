// Public API of the group feature: the group view, an overlay route (plan
// §11.3).
export { GROUP_DEFAULT_TAB, GroupOverlay } from "./components/GroupOverlay";
export {
  createGroupController,
  type GroupController,
  type GroupState,
} from "./controller";
export { accountName, groupHead } from "./model";
