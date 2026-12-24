import type { LoadingStatus } from "../../../core/domain/enums";
import type { GroupIds } from "../../../core/domain/group";

export interface GroupTabProps {
  /** Undefined until the group is loaded. */
  ids: GroupIds | undefined;
  /** The group's request; the tab shows it until the group is loaded. */
  status: LoadingStatus;
  /** When the view was opened (epoch millis): the tab loads its data once. */
  openedAt: number;
}
