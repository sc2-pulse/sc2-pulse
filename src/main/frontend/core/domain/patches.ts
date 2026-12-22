// Port of legacy MetaUtil.js: game patches cached in
// localStorage, fetched incrementally (only builds newer than the cached
// ones) and dropped weekly. Users have stored data: keep the
// keys and the JSON format.

import { z } from "zod";
import type { KeyValueStorage } from "../settings/storage";
import type { Clock } from "../time/clock";
import { DAY_MILLIS } from "../time/clock";

export const PATCHES_KEY = "internal-meta-patches";
export const PATCHES_BUILD_LAST_KEY = "internal-meta-patches-build-last";
export const PATCHES_RESET_KEY = "internal-meta-patches-reset";
export const PATCH_RESET_PERIOD_MILLIS = 7 * DAY_MILLIS;

const storedPatchesSchema = z.array(
  z.looseObject({
    patch: z
      .looseObject({
        build: z.number(),
        id: z.number().nullish(),
        version: z.string(),
        versus: z.boolean().nullish(),
      })
      .nullish(),
    releases: z.record(z.string(), z.string()).nullish(),
  }),
);

/** API `LadderPatch`; unknown properties are kept. */
export type LadderPatch = z.infer<typeof storedPatchesSchema>[number];

export interface PatchCacheOptions {
  readonly storage: KeyValueStorage;
  readonly clock: Clock;
  /** Patches with build >= buildMin, newest first. */
  readonly fetchPatches: (buildMin: number) => Promise<LadderPatch[]>;
  /** Latest known build from the runtime config, 0 if there are none. */
  readonly patchLastBuild: number;
}

export class PatchCache {
  readonly #options: PatchCacheOptions;
  #patches: readonly LadderPatch[] = [];

  constructor(options: PatchCacheOptions) {
    this.#options = options;
  }

  /** Newest first; empty until loaded. */
  get patches(): readonly LadderPatch[] {
    return this.#patches;
  }

  /** Legacy `MetaUtil.loadPatchesIfNeeded`; undefined if there are none. */
  async loadIfNeeded(): Promise<readonly LadderPatch[] | undefined> {
    this.resetIfNeeded();
    const { storage, patchLastBuild } = this.#options;
    if (patchLastBuild === 0) return undefined;
    // Legacy compared the stored string with `<`: null and "" count as 0.
    if (Number(storage.getItem(PATCHES_BUILD_LAST_KEY) ?? 0) < patchLastBuild)
      return this.load();

    if (this.#patches.length === 0) this.#patches = this.#readStored() ?? [];
    return this.#patches;
  }

  /** Fetches builds newer than the cached ones and caches them. */
  async load(): Promise<readonly LadderPatch[]> {
    const { storage, fetchPatches } = this.#options;
    let patches = this.#readStored() ?? [];
    const buildLast = Number.parseInt(
      storage.getItem(PATCHES_BUILD_LAST_KEY) ?? "",
      10,
    );
    const newPatches = await fetchPatches(
      Number.isNaN(buildLast) ? 0 : buildLast + 1,
    );
    if (newPatches.length > 0) {
      patches = newPatches.concat(patches);
      storage.setItem(PATCHES_KEY, JSON.stringify(patches));
    }
    const newestBuild = patches[0]?.patch?.build;
    if (newestBuild != null)
      storage.setItem(PATCHES_BUILD_LAST_KEY, String(newestBuild));
    this.#patches = patches;
    return patches;
  }

  /** Drops the cache weekly, and when the cached data is invalid. */
  resetIfNeeded(): void {
    const { storage, clock } = this.#options;
    const lastReset = storage.getItem(PATCHES_RESET_KEY);
    if (
      lastReset !== null &&
      lastReset !== "" &&
      !(clock.now() - Number(lastReset) > PATCH_RESET_PERIOD_MILLIS) &&
      this.#readStored() !== undefined
    )
      return;

    this.#patches = [];
    storage.removeItem(PATCHES_BUILD_LAST_KEY);
    storage.removeItem(PATCHES_KEY);
    storage.setItem(PATCHES_RESET_KEY, String(clock.now()));
  }

  /** Cached patches, undefined if the cached data is invalid. */
  #readStored(): LadderPatch[] | undefined {
    const raw = this.#options.storage.getItem(PATCHES_KEY);
    if (raw === null || raw === "") return [];
    try {
      const parsed = storedPatchesSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  }
}
