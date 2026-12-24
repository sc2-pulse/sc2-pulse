// Public API of the matches feature: the match list shared by the VOD search,
// the character, group and versus views.
export {
  MatchesHeader,
  MatchesSection,
  type MatchesHeaderProps,
  type MatchesSectionProps,
} from "./components/MatchesSection";
export { MatchTypeSelect } from "./components/MatchTypeSelect";
export { matchesPageQuery } from "./matchesPage";
export { useMoreMatches } from "./useMoreMatches";
export { MatchTable, type MatchTableProps } from "./components/MatchTable";
export {
  checkTeamStates,
  MissingTeamStateError,
  type IsMainParticipant,
  type MatchParticipantRef,
} from "./model";
