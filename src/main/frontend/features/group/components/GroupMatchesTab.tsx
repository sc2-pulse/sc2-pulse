import { useMemo, useRef } from "react";
import { groupSearchParams, NO_GROUP_IDS } from "../../../core/domain/group";
import {
  GROUP_MATCH_TYPE,
  GROUP_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useSetting } from "../../../ui/settings";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { matchesPageQuery, MatchesSection } from "../../matches";
import { isMainGroupParticipant } from "../model";
import type { GroupTabProps } from "./tabProps";

/**
 * The "Matches" tab pane `#group-matches` (legacy `GroupUtil.updateMatches`):
 * pages of the group's matches, loaded while the loading indicator is near
 * the viewport. Another type replaces the shown matches once its first page is
 * loaded.
 */
export function GroupMatchesTab({
  ids: loadedIds,
  status: groupStatus,
}: GroupTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const type = useSetting(GROUP_MATCH_TYPE);
  const ids = loadedIds ?? NO_GROUP_IDS;
  const client = useApiClient();
  const {
    items,
    isReplacing,
    status: pagesStatus,
    observeIndicator,
  } = useCursorPages({
    key: groupSearchParams(ids).toString(),
    enabled: active && loadedIds !== undefined,
    pageQuery: (after) => matchesPageQuery(client, ids, type, after),
  });
  const status = loadedIds === undefined ? groupStatus : pagesStatus;
  const isMainParticipant = useMemo(() => isMainGroupParticipant(ids), [ids]);
  return (
    <>
      <MatchesSection
        suffix="-group"
        matches={items}
        isReplacing={isReplacing}
        isMainParticipant={isMainParticipant}
        historicalSetting={GROUP_MATCHES_HISTORICAL_MMR}
        typeSetting={GROUP_MATCH_TYPE}
      />
      <div ref={ref} className={`container-loading ${status.className}`}>
        <LoadingIndicator ref={observeIndicator} status={status} />
      </div>
    </>
  );
}
