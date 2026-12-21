// Public API of the team feature.
export { TeamSearchTab } from "./components/TeamSearchTab";
export {
  TeamRow,
  TeamTable,
  type TeamRowProps,
  type TeamTableProps,
} from "./components/TeamTable";
export {
  createTeamSearchController,
  type TeamSearchController,
} from "./controller";
export { canonicalTeamSearch, TEAM_SEARCH_URL_PARAMS } from "./model";
