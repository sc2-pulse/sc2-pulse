import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PATCH_RESET_PERIOD_MILLIS,
  PATCHES_BUILD_LAST_KEY,
  PATCHES_KEY,
  PATCHES_RESET_KEY,
  PatchCache,
} from "../../core/domain/patches";
import type { LadderPatch } from "../../core/domain/patches";
import { MemoryStorage } from "../../core/settings/storage";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import { LegacyStorage } from "./legacyStorage";
import { loadLegacyScripts } from "./loadLegacyScripts";

const NOW = Date.parse("2025-03-15T12:00:00Z");

function patch(build: number): LadderPatch {
  return {
    patch: { build, version: `5.0.${String(build)}`, versus: build % 2 === 0 },
    releases: { US: "2025-01-01T00:00:00Z" },
  };
}

/** The server: builds >= buildMin, newest first. */
function server(builds: readonly number[]) {
  const requests: number[] = [];
  const fetchPatches = (buildMin: number) => {
    requests.push(buildMin);
    return Promise.resolve(
      builds.filter((b) => b >= buildMin).map((b) => patch(b)),
    );
  };
  return { requests, fetchPatches };
}

interface LegacyMetaUtil {
  loadPatchesIfNeeded(): Promise<unknown>;
  PATCHES: unknown[];
}

async function runLegacy(
  items: Record<string, string>,
  builds: readonly number[],
  patchLastBuild: number,
  calls: number,
) {
  const storage = new LegacyStorage(items);
  const { requests, fetchPatches } = server(builds);
  const { MetaUtil } = loadLegacyScripts(["MetaUtil.js"], ["MetaUtil"], {
    localStorage: storage,
    PATCH_LAST_BUILD: patchLastBuild,
    Session: {
      SC2_PULSE_API: {
        getPatches: ({ buildMin }: { buildMin: number }) =>
          fetchPatches(buildMin),
      },
    },
  }) as { MetaUtil: LegacyMetaUtil };
  const results: unknown[] = [];
  for (let i = 0; i < calls; i++)
    results.push(await MetaUtil.loadPatchesIfNeeded());
  return {
    results,
    patches: MetaUtil.PATCHES,
    requests,
    storage: storage.entries(),
  };
}

async function runPort(
  items: Record<string, string>,
  builds: readonly number[],
  patchLastBuild: number,
  calls: number,
) {
  const storage = new MemoryStorage(items);
  const { requests, fetchPatches } = server(builds);
  const cache = new PatchCache({
    storage,
    clock: SYSTEM_CLOCK,
    fetchPatches,
    patchLastBuild,
  });
  const results: unknown[] = [];
  for (let i = 0; i < calls; i++) results.push(await cache.loadIfNeeded());
  return {
    results,
    patches: cache.patches,
    requests,
    storage: storage.entries(),
  };
}

const CACHED = {
  [PATCHES_KEY]: JSON.stringify([patch(20), patch(10)]),
  [PATCHES_BUILD_LAST_KEY]: "20",
  [PATCHES_RESET_KEY]: String(NOW - 1000),
};

describe("PatchCache", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each<[string, Record<string, string>, number[], number]>([
    ["empty cache", {}, [30, 20, 10], 30],
    ["up to date cache", CACHED, [20, 10], 20],
    ["new build", CACHED, [30, 20, 10], 30],
    ["no patches", CACHED, [20, 10], 0],
    [
      "expired cache",
      {
        ...CACHED,
        [PATCHES_RESET_KEY]: String(NOW - PATCH_RESET_PERIOD_MILLIS - 1),
      },
      [30, 20, 10],
      30,
    ],
    ["server without new builds", CACHED, [20, 10], 30],
  ])("%s like legacy", async (_, items, builds, patchLastBuild) => {
    expect(await runPort(items, builds, patchLastBuild, 2)).toEqual(
      await runLegacy(items, builds, patchLastBuild, 2),
    );
  });

  it("refetches invalid cached data; legacy failed to parse it", async () => {
    const items = { ...CACHED, [PATCHES_KEY]: "{broken" };
    await expect(runLegacy(items, [20, 10], 20, 1)).rejects.toThrow();

    const port = await runPort(items, [20, 10], 20, 1);
    expect(port.requests).toEqual([0]);
    expect(port.patches).toEqual([patch(20), patch(10)]);
  });
});
