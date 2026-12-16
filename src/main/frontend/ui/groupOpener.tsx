import { createContext, useContext, type ReactNode } from "react";
import type { GroupIds } from "../core/domain/group";

/** Opens the group view of a group. */
export type GroupOpener = (ids: GroupIds) => void;

// Without a provider (server rendering, isolated component tests) links do nothing.
const GroupOpenerContext = createContext<GroupOpener>(() => undefined);

export interface GroupOpenerProviderProps {
  open: GroupOpener;
  children?: ReactNode;
}

/**
 * Group links of every feature (clan tags, the character view's group, the
 * entity buffer) open the group view through it.
 */
export function GroupOpenerProvider({
  open,
  children,
}: GroupOpenerProviderProps) {
  return <GroupOpenerContext value={open}>{children}</GroupOpenerContext>;
}

export function useGroupOpener(): GroupOpener {
  return useContext(GroupOpenerContext);
}
