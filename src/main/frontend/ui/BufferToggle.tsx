import { useSyncExternalStore } from "react";
import type { Clan } from "../core/queries/clans";
import type { LadderTeam } from "../core/queries/teams";
import { useEntityBuffer } from "./entityBuffer";

interface BufferToggleProps {
  buffered: boolean;
  onToggle: () => void;
}

/**
 * Legacy `BufferUtil.createToggleElement`: "+" adds the item to the compare
 * buffer, "-" removes it.
 */
function BufferToggle({ buffered, onToggle }: BufferToggleProps) {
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
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onToggle();
      }}
    />
  );
}

export interface TeamBufferToggleProps {
  team: LadderTeam;
}

/** The team's toggle of the entity buffer. */
export function TeamBufferToggle({ team }: TeamBufferToggleProps) {
  const buffer = useEntityBuffer();
  const { id } = team;
  // A boolean snapshot: only this row re-renders when its item changes.
  const buffered = useSyncExternalStore(
    buffer.subscribe,
    () => id != null && buffer.getState().teams.has(id),
    () => false,
  );
  return (
    <BufferToggle
      buffered={buffered}
      onToggle={() => {
        buffer.toggleTeam(team);
      }}
    />
  );
}

export interface ClanBufferToggleProps {
  clan: Clan;
}

/** The clan's toggle of the entity buffer. */
export function ClanBufferToggle({ clan }: ClanBufferToggleProps) {
  const buffer = useEntityBuffer();
  const { id } = clan;
  const buffered = useSyncExternalStore(
    buffer.subscribe,
    () => id != null && buffer.getState().clans.has(id),
    () => false,
  );
  return (
    <BufferToggle
      buffered={buffered}
      onToggle={() => {
        buffer.toggleClan(clan);
      }}
    />
  );
}
