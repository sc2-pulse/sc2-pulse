import { useMemo, useRef } from "react";
import { RaceChartIcon } from "../../../ui/ChartIcons";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { MmrHistorySection } from "../../mmr-history";
import { CHARACTER_MMR_HISTORY, type CharacterController } from "../controller";
import { characterMmrQueueData, legacyUidRace, MMR_QUEUES } from "../model";
import { useCharacterState } from "./useCharacterState";

export interface CharacterMmrTabProps {
  controller: CharacterController;
}

const renderRace = (legacyUid: string) => (
  <RaceChartIcon race={legacyUidRace(legacyUid)} />
);

/**
 * The "MMR" tab pane `#player-stats-mmr` (legacy `CharacterUtil.MMR_HISTORY`):
 * the MMR history of the character's teams of a format, loaded when the tab
 * is shown, once per open.
 */
export function CharacterMmrTab({ controller }: CharacterMmrTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const state = useCharacterState(controller);
  const { shown } = state;
  const teams = useMemo(
    () =>
      shown === null
        ? null
        : {
            ...characterMmrQueueData(shown.character.members, state.mmrQueue),
            openId: shown.openId,
          },
    [shown, state.mmrQueue],
  );
  return (
    <div ref={ref}>
      <MmrHistorySection
        // Another character starts empty: the chart names races only.
        key={shown?.openId}
        id="mmr-history"
        prefix="mmr"
        keys={CHARACTER_MMR_HISTORY}
        teams={teams}
        enabled={active}
        teamNameHeader="Race"
        size="s"
        fullscreenTargetId="mmr-history"
        queueSelect={{
          value: state.mmrQueue,
          options: MMR_QUEUES,
          onChange: controller.changeMmrQueue,
        }}
        renderTeamName={renderRace}
      />
    </div>
  );
}
