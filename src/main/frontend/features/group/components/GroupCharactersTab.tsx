import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import { groupCharactersQuery } from "../../../core/queries/group";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { perOpen, queryLoadingStatus } from "../../../ui/queryStatus";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { CharacterTable } from "../../character-search";
import type { GroupController } from "../controller";
import { useGroupState } from "./useGroupState";

export interface GroupCharactersTabProps {
  controller: GroupController;
}

/**
 * The "Characters" tab pane `#group-characters` (legacy
 * `GroupUtil.updateCharacters`): every character of the group, loaded when
 * the tab (or the Links tab, which needs them too) is shown.
 */
export function GroupCharactersTab({ controller }: GroupCharactersTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useGroupState(controller);
  const client = useApiClient();
  const characters = useQuery({
    ...perOpen(
      groupCharactersQuery(client, shown?.ids ?? NO_GROUP_IDS),
      shown?.openId ?? 0,
    ),
    enabled: active && shown !== null,
  });
  return (
    <>
      <CharacterTable
        id="group-characters-table"
        className="table-character table-selectable-row"
        caption="Characters"
        characters={characters.data ?? []}
      />
      <LoadingIndicator ref={ref} status={queryLoadingStatus(characters)} />
    </>
  );
}
