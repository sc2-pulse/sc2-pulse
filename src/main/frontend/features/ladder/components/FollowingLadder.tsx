import { useSyncExternalStore } from "react";
import { scrollIntoViewById } from "../../../core/browser/legacyDom";
import { TeamTable } from "../../team";
import type { FollowingLadderController } from "../controller";
import { LadderForm } from "./LadderForm";

const TABLE_ID = "following-ladder";

export interface FollowingLadderControllerProps {
  controller: FollowingLadderController;
}

// Legacy `#form-following-ladder` (the personal tab's ladder filters).
export function FollowingLadderFilters({
  controller,
}: FollowingLadderControllerProps) {
  const filter = useSyncExternalStore(
    controller.subscribe,
    controller.getFormFilter,
    controller.getFormFilter,
  );
  return (
    <LadderForm
      idPrefix="form-following-ladder"
      label="Personal ladder filters"
      filter={filter}
      onSubmit={(fields) => {
        void controller.showForm(fields).then(() => {
          scrollIntoViewById(TABLE_ID);
        });
      }}
    />
  );
}

// Legacy `#following-ladder`: teams of the followed players, hidden until
// the first search. Top% is the position among them (legacy page meta).
export function FollowingLadderTable({
  controller,
}: FollowingLadderControllerProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  return (
    <TeamTable
      containerId="following-ladder-container"
      id={TABLE_ID}
      className={shown === null ? "d-none" : undefined}
      teams={shown?.teams ?? []}
      loadedAt={shown?.loadedAt ?? 0}
      rankTopPercentage="position"
    />
  );
}
