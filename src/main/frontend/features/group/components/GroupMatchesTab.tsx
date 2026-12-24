import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { groupSearchParams, NO_GROUP_IDS } from "../../../core/domain/group";
import {
  groupMatchesQuery,
  type LadderMatch,
  type MatchType,
} from "../../../core/queries/matches";
import {
  GROUP_MATCH_TYPE,
  GROUP_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useSetting } from "../../../ui/settings";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { MatchesSection } from "../../matches";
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
  const setting = useSetting(GROUP_MATCH_TYPE);
  const type = setting === "all" ? null : (setting as MatchType);
  const ids = loadedIds ?? NO_GROUP_IDS;
  const client = useApiClient();
  const queryClient = useQueryClient();
  const {
    items,
    isReplacing,
    status: pagesStatus,
    observeIndicator,
  } = useCursorPages<LadderMatch>({
    key: groupSearchParams(ids).toString(),
    filter: setting,
    enabled: active && loadedIds !== undefined,
    loadPage: async (after) => {
      const page = await queryClient.query({
        ...groupMatchesQuery(client, ids, type, after),
        staleTime: 0,
      });
      return { items: page.result ?? [], after: page.navigation.after ?? null };
    },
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
