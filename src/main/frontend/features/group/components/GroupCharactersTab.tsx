import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import { groupCharactersQuery } from "../../../core/queries/group";
import { useApiClient } from "../../../ui/api";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { loadedSince, queryReloadStatus } from "../../../ui/queryStatus";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { CharacterTable } from "../../character-search";
import type { GroupTabProps } from "./tabProps";

/**
 * The "Characters" tab pane `#group-characters` (legacy
 * `GroupUtil.updateCharacters`): every character of the group, loaded when
 * the tab (or the Links tab, which needs them too) is shown.
 */
export function GroupCharactersTab({
  ids,
  status: groupStatus,
  openedAt,
}: GroupTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const client = useApiClient();
  const query = useQuery({
    ...loadedSince(groupCharactersQuery(client, ids ?? NO_GROUP_IDS), openedAt),
    enabled: active && ids !== undefined,
  });
  const status = ids === undefined ? groupStatus : queryReloadStatus(query);
  const characters = query.isError ? undefined : query.data;
  return (
    <div ref={ref} className="position-relative">
      {characters !== undefined && <FloatingLoadingIndicator status={status} />}
      <CharacterTable
        id="group-characters-table"
        className="table-character table-selectable-row"
        caption="Characters"
        characters={characters ?? []}
      />
      {characters === undefined && <LoadingIndicator status={status} />}
    </div>
  );
}
