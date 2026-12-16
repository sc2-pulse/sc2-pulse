import type { GroupController } from "../controller";
import { groupHeaderText } from "../model";
import { useGroupState } from "./useGroupState";

export interface GroupTitleProps {
  controller: GroupController;
}

/** The modal title `#group-title` (legacy `GroupUtil.createHeaderText`). */
export function GroupTitle({ controller }: GroupTitleProps) {
  const { shown } = useGroupState(controller);
  return shown === null ? null : groupHeaderText(shown.entities);
}
