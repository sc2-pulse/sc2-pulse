import { createContext, useContext, type ReactNode } from "react";
import type { VersusParams } from "../core/domain/versus";

/** Opens the versus view of a versus. */
export type VersusOpener = (params: VersusParams) => void;

// Without a provider (server rendering, isolated component tests) links do nothing.
const VersusOpenerContext = createContext<VersusOpener>(() => undefined);

export interface VersusOpenerProviderProps {
  open: VersusOpener;
  children?: ReactNode;
}

/**
 * Versus links of every feature (match tables, the entity buffer) open the
 * versus view through it.
 */
export function VersusOpenerProvider({
  open,
  children,
}: VersusOpenerProviderProps) {
  return <VersusOpenerContext value={open}>{children}</VersusOpenerContext>;
}

export function useVersusOpener(): VersusOpener {
  return useContext(VersusOpenerContext);
}
