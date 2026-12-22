import { describe, expect, it } from "vitest";
import { MemoryStorage } from "../settings/storage";
import { fixedClock } from "../time/clock";
import {
  PATCH_RESET_PERIOD_MILLIS,
  PATCHES_BUILD_LAST_KEY,
  PATCHES_KEY,
  PATCHES_RESET_KEY,
  PatchCache,
} from "./patches";
import type { LadderPatch } from "./patches";

const NOW = Date.parse("2025-03-15T12:00:00Z");

function patch(build: number): LadderPatch {
  return {
    patch: { build, version: `5.0.${String(build)}`, versus: build % 2 === 0 },
    releases: { US: "2025-01-01T00:00:00Z" },
  };
}

const CACHED = {
  [PATCHES_KEY]: JSON.stringify([patch(20), patch(10)]),
  [PATCHES_BUILD_LAST_KEY]: "20",
  [PATCHES_RESET_KEY]: String(NOW - 1000),
};

/** Loads twice; the server has the builds >= buildMin, newest first. */
async function load(
  items: Record<string, string>,
  builds: readonly number[],
  patchLastBuild: number,
) {
  const storage = new MemoryStorage(items);
  const requests: number[] = [];
  const cache = new PatchCache({
    storage,
    clock: fixedClock(NOW),
    fetchPatches: (buildMin) => {
      requests.push(buildMin);
      return Promise.resolve(
        builds.filter((b) => b >= buildMin).map((b) => patch(b)),
      );
    },
    patchLastBuild,
  });
  const results = [await cache.loadIfNeeded(), await cache.loadIfNeeded()];
  return {
    results,
    patches: cache.patches,
    requests,
    stored: storage.entries(),
  };
}

describe("PatchCache", () => {
  it.each<
    [
      name: string,
      items: Record<string, string>,
      serverBuilds: number[],
      requests: number[],
      builds: number[],
      resetAt: number,
    ]
  >([
    ["fills an empty cache", {}, [30, 20, 10], [0], [30, 20, 10], NOW],
    ["uses an up to date cache", CACHED, [20, 10], [], [20, 10], NOW - 1000],
    [
      "fetches only new builds",
      CACHED,
      [30, 20, 10],
      [21],
      [30, 20, 10],
      NOW - 1000,
    ],
    [
      "drops an expired cache",
      {
        ...CACHED,
        [PATCHES_RESET_KEY]: String(NOW - PATCH_RESET_PERIOD_MILLIS - 1),
      },
      [30, 20, 10],
      [0],
      [30, 20, 10],
      NOW,
    ],
  ])("%s", async (_, items, serverBuilds, requests, builds, resetAt) => {
    const patches = builds.map(patch);
    const loaded = await load(items, serverBuilds, serverBuilds[0] ?? 0);

    expect(loaded.requests).toEqual(requests);
    expect(loaded.results).toEqual([patches, patches]);
    expect(loaded.patches).toEqual(patches);
    expect(loaded.stored).toEqual({
      [PATCHES_KEY]: JSON.stringify(patches),
      [PATCHES_BUILD_LAST_KEY]: String(builds[0]),
      [PATCHES_RESET_KEY]: String(resetAt),
    });
  });

  it("doesn't load without known builds", async () => {
    const loaded = await load(CACHED, [20, 10], 0);
    expect(loaded.requests).toEqual([]);
    expect(loaded.results).toEqual([undefined, undefined]);
    expect(loaded.stored).toEqual(CACHED);
  });

  it("asks again while the server lacks the last build", async () => {
    const loaded = await load(CACHED, [20, 10], 30);
    expect(loaded.requests).toEqual([21, 21]);
    expect(loaded.patches).toEqual([patch(20), patch(10)]);
    expect(loaded.stored).toEqual(CACHED);
  });

  it("refetches invalid cached data", async () => {
    const loaded = await load(
      { ...CACHED, [PATCHES_KEY]: "{broken" },
      [20, 10],
      20,
    );
    expect(loaded.requests).toEqual([0]);
    expect(loaded.patches).toEqual([patch(20), patch(10)]);
  });
});
