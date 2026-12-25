import { useMemo, useRef } from "react";
import { RaceChartIcon } from "../../../ui/ChartIcons";
import { mmrHistorySettings } from "../../../core/settings/keys";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useStoreState } from "../../../ui/useStoreState";
import { MmrHistorySection } from "../../mmr-history";
import type { CharacterActions } from "../actions";
import {
  characterMmrQueueData,
  compareRaceNames,
  legacyUidRace,
  MMR_QUEUES,
} from "../model";
import type { CharacterTabProps } from "./tabProps";

/** The character's MMR history settings. */
const CHARACTER_MMR_HISTORY = mmrHistorySettings("mmr");

export interface CharacterMmrTabProps extends CharacterTabProps {
  actions: CharacterActions;
}

const renderRace = (legacyUid: string) => (
  <RaceChartIcon race={legacyUidRace(legacyUid)} />
);

/**
 * The "MMR" tab pane `#player-stats-mmr`: the MMR history of the character's
 * teams of a format, loaded when the tab is shown, once per open.
 */
export function CharacterMmrTab({
  member,
  status,
  openedAt,
  actions,
}: CharacterMmrTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const { mmrQueue } = useStoreState(actions);
  const teams = useMemo(
    () =>
      member === undefined
        ? null
        : { ...characterMmrQueueData(member, mmrQueue), openedAt },
    [member, mmrQueue, openedAt],
  );
  return (
    <div ref={ref}>
      <MmrHistorySection
        id="mmr-history"
        prefix="mmr"
        keys={CHARACTER_MMR_HISTORY}
        teams={teams}
        teamsStatus={member === undefined ? status : undefined}
        enabled={active}
        teamNameHeader="Race"
        size="s"
        fullscreenTargetId="mmr-history"
        queueSelect={{
          value: mmrQueue,
          options: MMR_QUEUES,
          onChange: actions.changeMmrQueue,
        }}
        renderTeamName={renderRace}
        compareTeamNames={compareRaceNames}
      />
    </div>
  );
}
