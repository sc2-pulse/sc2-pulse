// Public API of the group feature: the group view in the legacy modal `#group`
// (Phase 6; the modal and its tab nav stay legacy until the router takeover,
// plan §7.1).
export { GroupCharactersTab } from "./components/GroupCharactersTab";
export { GroupClanHistoryTab } from "./components/GroupClanHistoryTab";
export { GroupEntitiesTab } from "./components/GroupEntitiesTab";
export { GroupLinksTab } from "./components/GroupLinksTab";
export { GroupMatchesTab } from "./components/GroupMatchesTab";
export { GroupTeamsTab } from "./components/GroupTeamsTab";
export { GroupTitle } from "./components/GroupTitle";
export {
  createGroupController,
  type GroupController,
  type GroupState,
} from "./controller";
export { accountName } from "./model";
