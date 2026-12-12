import { useSyncExternalStore } from "react";
import type { LadderTeam } from "../../../core/queries/teams";
import {
  isTeamInLegacyBuffer,
  subscribeLegacyBuffer,
  toggleLegacyTeamBuffer,
} from "../../../legacy-bridge/legacyBuffer";
import { BufferToggle } from "./BufferToggle";

export interface TeamBufferToggleProps {
  team: LadderTeam;
}

/** The team's toggle of the compare buffer. */
export function TeamBufferToggle({ team }: TeamBufferToggleProps) {
  const { id } = team;
  const buffered = useSyncExternalStore(
    subscribeLegacyBuffer,
    () => id != null && isTeamInLegacyBuffer(id),
    () => false,
  );
  return (
    <BufferToggle
      buffered={buffered}
      onToggle={() => {
        toggleLegacyTeamBuffer(team);
      }}
    />
  );
}
