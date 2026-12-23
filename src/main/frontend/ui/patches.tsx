import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { LadderPatch } from "../core/domain/patches";
import type { QueryDefinition } from "../core/queries/query";

type PatchesQuery = QueryDefinition<readonly LadderPatch[]>;

const PatchesContext = createContext<PatchesQuery | null>(null);

export interface PatchesProviderProps {
  /** Loads the patches once per page. */
  query: PatchesQuery;
  children?: ReactNode;
}

/** Provides the game patches. */
export function PatchesProvider({ query, children }: PatchesProviderProps) {
  return <PatchesContext value={query}>{children}</PatchesContext>;
}

/**
 * The game patches, loaded once they're enabled; undefined until then. Enabling
 * them again retries a failed load.
 */
export function usePatches(
  enabled: boolean,
): readonly LadderPatch[] | undefined {
  const query = useContext(PatchesContext);
  if (query === null) throw new Error("usePatches needs a PatchesProvider");
  return useQuery({ ...query, staleTime: Infinity, enabled }).data;
}
