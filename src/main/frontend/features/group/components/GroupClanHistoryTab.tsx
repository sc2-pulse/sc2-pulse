import { useRef } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import type { GroupController } from "../controller";
import type { ClanHistoryRow } from "../model";
import { ClanHistoryTable } from "./ClanHistoryTable";
import { useGroupState } from "./useGroupState";

export interface GroupClanHistoryTabProps {
  controller: GroupController;
}

/**
 * The "Clan" tab pane `#group-clan` (legacy `GroupUtil.updateClanHistory`):
 * pages of the clan membership events of the group's characters, loaded
 * while the loading indicator is near the viewport.
 */
export function GroupClanHistoryTab({ controller }: GroupClanHistoryTabProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useGroupState(controller);
  const ids = shown?.ids ?? NO_GROUP_IDS;
  const { items, status, observeIndicator } = useCursorPages<ClanHistoryRow>({
    key: String(shown?.openId),
    enabled: active && shown !== null,
    loadPage: (after) => controller.loadClanHistory(ids, after),
  });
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
