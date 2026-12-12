import { useSyncExternalStore } from "react";
import type { Clan } from "../../../core/queries/clans";
import {
  isClanInLegacyBuffer,
  subscribeLegacyBuffer,
  toggleLegacyClanBuffer,
} from "../../../legacy-bridge/legacyBuffer";
import { BufferToggle } from "./BufferToggle";

export interface ClanBufferToggleProps {
  clan: Clan;
}

/** The clan's toggle of the compare buffer. */
export function ClanBufferToggle({ clan }: ClanBufferToggleProps) {
  const { id } = clan;
  const buffered = useSyncExternalStore(
    subscribeLegacyBuffer,
    () => id != null && isClanInLegacyBuffer(id),
    () => false,
  );
  return (
    <BufferToggle
      buffered={buffered}
      onToggle={() => {
        toggleLegacyClanBuffer(clan);
      }}
    />
  );
}
