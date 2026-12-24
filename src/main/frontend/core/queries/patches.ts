import { unwrap, type ApiClient } from "../api/client";
import { PatchCache, type LadderPatch } from "../domain/patches";
import type { KeyValueStorage } from "../settings/storage";
import type { Clock } from "../time/clock";
import type { QueryDefinition } from "./query";

/** Game patches, cached in storage. */
export function createPatchCache(
  client: ApiClient,
  storage: KeyValueStorage,
  clock: Clock,
  patchLastBuild: number,
): PatchCache {
  return new PatchCache({
    storage,
    clock,
    patchLastBuild,
    fetchPatches: async (buildMin) =>
      (await unwrap(
        client.GET("/api/patches", { params: { query: { buildMin } } }),
      )) ?? [],
  });
}

/** The game patches; empty without patches. */
export function patchesQuery(
  cache: PatchCache,
): QueryDefinition<readonly LadderPatch[]> {
  return {
    queryKey: ["patches"],
    queryFn: async () => (await cache.loadIfNeeded()) ?? [],
  };
}
