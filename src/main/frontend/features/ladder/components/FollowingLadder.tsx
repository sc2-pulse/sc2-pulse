import { scrollIntoViewById } from "../../../core/browser/legacyDom";
import { useStoreState } from "../../../ui/useStoreState";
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
  const filter = useStoreState(controller, (state) => state.formFilter);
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
  const shown = useStoreState(controller, (state) => state.shown);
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
