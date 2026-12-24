import type { LoadingStatus } from "../../../core/domain/enums";
import type { LadderTeamMember } from "../../../core/queries/characters";

export interface CharacterTabProps {
  /** Undefined until the character is loaded. */
  member: LadderTeamMember | undefined;
  /** The character's request; the tab shows it until the character is loaded. */
  status: LoadingStatus;
  /** When the view was opened (epoch millis): the tab loads its data once. */
  openedAt: number;
}
