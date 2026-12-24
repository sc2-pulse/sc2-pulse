import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { groupSearchParams, NO_GROUP_IDS } from "../../../core/domain/group";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { clanHistoryPageQuery } from "../clanHistory";
import type { ClanHistoryRow } from "../model";
import { ClanHistoryTable } from "./ClanHistoryTable";
import type { GroupTabProps } from "./tabProps";

/**
 * The "Clan" tab pane `#group-clan` (legacy `GroupUtil.updateClanHistory`):
 * pages of the clan membership events of the group's characters, loaded
 * while the loading indicator is near the viewport.
 */
export function GroupClanHistoryTab({
  ids: loadedIds,
  status: groupStatus,
}: GroupTabProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const active = useIsActiveTabPane(ref);
  const client = useApiClient();
  const queryClient = useQueryClient();
  const ids = loadedIds ?? NO_GROUP_IDS;
  const {
    items,
    status: pagesStatus,
    observeIndicator,
  } = useCursorPages<ClanHistoryRow>({
    key: groupSearchParams(ids).toString(),
    enabled: active && loadedIds !== undefined,
    loadPage: (after) =>
      queryClient.query({
        ...clanHistoryPageQuery(client, ids, after),
        staleTime: 0,
      }),
  });
  const status = loadedIds === undefined ? groupStatus : pagesStatus;
  return (
    <>
      <div>
        <h3 ref={ref}>Clan history</h3>
        {/* One text node per legacy one: split nodes render differently. */}
        <p className="text-warning font-weight-bold">
          {"Clan history of inactive players can lag behind(up to "}
          <span>{SERVER_CONSTANTS.clanMemberInactiveAfterWords}</span>
          {")"}
        </p>
        <ClanHistoryTable id="clan-history-group" rows={items} />
      </div>
      <LoadingIndicator ref={observeIndicator} status={status} />
    </>
  );
}
