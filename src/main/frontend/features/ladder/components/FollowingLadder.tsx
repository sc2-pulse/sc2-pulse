import type { LadderFilter } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useSeasonsStatus } from "../../../ui/useSeasonOptions";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import { TeamTable } from "../../team";
import {
  hasLadderFilter,
  ladderFilterOfUrl,
  ladderFilterUrlParams,
} from "../filter";
import {
  FOLLOWING_LADDER_PATH,
  followingLadderFilterQuery,
  followingLadderUrlQuery,
} from "../followingUrlQuery";
import { LadderForm, type LadderFormProps } from "./LadderForm";

/** The filter of the URL; null for the bare route or an invalid one. */
function urlFilter(search: string): LadderFilter | null {
  try {
    return ladderFilterOfUrl(new URLSearchParams(search));
  } catch {
    // The loader reports it.
    return null;
  }
}

export interface FollowingLadderTableProps {
  /** The query of the following ladder's URL (its last one while hidden). */
  search: string;
}

export interface FollowingLadderFiltersProps
  extends FollowingLadderTableProps, Pick<LadderFormProps, "showError"> {}

// Legacy `#form-following-ladder` (the personal tab's ladder filters).
export function FollowingLadderFilters({
  search,
  showError,
}: FollowingLadderFiltersProps) {
  const client = useApiClient();
  const form = useUrlForm(FOLLOWING_LADDER_PATH);
  return (
    <LadderForm
      idPrefix="form-following-ladder"
      label="Personal ladder filters"
      filter={urlFilter(search)}
      onSubmit={(filter) => {
        form.submit(
          ladderFilterUrlParams(filter),
          followingLadderFilterQuery(client, filter),
        );
      }}
      showError={showError}
    />
  );
}

// Legacy `#following-ladder`: teams of the followed players, hidden until
// they are loaded. Top% is the position among them (legacy page meta).
export function FollowingLadderTable({ search }: FollowingLadderTableProps) {
  const client = useApiClient();
  const { data: shown, status: queryStatus } = useUrlQuery(() =>
    followingLadderUrlQuery(client, new URLSearchParams(search)),
  );
  // The bare route waits for the current season, whose ladder it opens.
  const seasonsStatus = useSeasonsStatus();
  const status = hasLadderFilter(new URLSearchParams(search))
    ? queryStatus
    : seasonsStatus;
  return (
    <div
      className={classNames(
        "container-loading position-relative",
        status.className,
      )}
    >
      {shown === undefined ? (
        <LoadingIndicator status={status} />
      ) : (
        <FloatingLoadingIndicator status={status} />
      )}
      <TeamTable
        containerId="following-ladder-container"
        id="following-ladder"
        className={shown === undefined ? "d-none" : undefined}
        teams={shown?.teams ?? []}
        loadedAt={shown?.loadedAt ?? 0}
        rankTopPercentage="position"
      />
    </div>
  );
}
