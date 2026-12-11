import { useSyncExternalStore } from "react";
import type { Clan } from "../../../core/queries/clans";
import {
  isClanInLegacyBuffer,
  subscribeLegacyBuffer,
  toggleLegacyClanBuffer,
} from "../../../legacy-bridge/legacyBuffer";

export interface ClanBufferToggleProps {
  clan: Clan;
}

/**
 * Legacy `BufferUtil.createToggleElement` of the clan buffer: "+" adds the
 * clan to the compare buffer, "-" removes it.
 */
export function ClanBufferToggle({ clan }: ClanBufferToggleProps) {
  const { id } = clan;
  const buffered = useSyncExternalStore(
    subscribeLegacyBuffer,
    () => id != null && isClanInLegacyBuffer(id),
    () => false,
  );
  const toggle = () => {
    toggleLegacyClanBuffer(clan);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={buffered ? "Remove from buffer" : "Add to buffer"}
      aria-pressed={buffered}
      className={
        buffered
          ? "table-image table-image-square background-cover team-buffer-toggle d-inline-block remove"
          : "table-image table-image-square background-cover team-buffer-toggle d-inline-block add"
      }
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggle();
      }}
    />
  );
}
