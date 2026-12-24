import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import { LOADING_STATUS } from "../../../core/domain/enums";
import { createGate, type Gate } from "../../../core/services/testing/fakes";
import { mmrHistorySettings } from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { DAY_MILLIS } from "../../../core/time/clock";
import { ApiClientProvider } from "../../../ui/api";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { MmrQueueData } from "../queries";
import {
  COMPLETE_POINT_TIMEOUT_MILLIS,
  DEPTH_INPUT_TIMEOUT_MILLIS,
  useMmrHistory,
} from "./useMmrHistory";

const NOW = Date.parse("2020-06-01T00:00:00Z");
const KEYS = mmrHistorySettings("test-mmr");
const UID_1 = "201-0-2-1.1.1";
const UID_2 = "201-0-2-1.2.1";

const teams = (uid: string, openedAt?: number): MmrQueueData => ({
  legacyUids: [uid],
  teamNames: new Map([[uid, `Team ${uid}`]]),
  region: "EU",
  openedAt,
});

/** Two points in 2020, one per season; the requested columns only. */
const HISTORY: Readonly<Record<string, readonly number[]>> = {
  TIMESTAMP: [1588291200, 1590969600],
  RATING: [100, 200],
  SEASON: [1, 2],
  REGION_RANK: [10, 5],
  REGION_TEAM_COUNT: [100, 100],
  GLOBAL_TEAM_COUNT: [1000, 1000],
};

afterEach(() => {
  vi.useRealTimers();
});

function setup(initial: MmrQueueData | null, isEnabled = true) {
  const requests: URL[] = [];
  /** By the first uid. */
  const gates = new Map<string, Gate>();
  const failing = new Set<string>();
  const reported: string[] = [];
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: async (request) => {
      const url = new URL(request.url);
      requests.push(url);
      const uid = url.searchParams.get("teamLegacyUid") ?? "";
      const isFailing = failing.has(url.pathname);
      await gates.get(uid)?.opened;
      if (isFailing) return new Response(null, { status: 500 });
      if (url.pathname === "/api/seasons")
        return Response.json([
          {
            region: "EU",
            pulseSeasonId: 2,
            battlenetId: 2,
            year: 2020,
            number: 2,
            start: "2020-02-01",
            end: "2020-07-01",
          },
        ]);
      if (url.pathname === "/api/team-histories")
        return Response.json([
          {
            staticData: { LEGACY_UID: uid },
            history: Object.fromEntries(
              url.searchParams
                .getAll("history")
                .flatMap((column) =>
                  HISTORY[column] === undefined
                    ? []
                    : [[column, HISTORY[column]]],
                ),
            ),
          },
        ]);
      if (url.pathname === "/api/team-history-summaries")
        return Response.json([
          { staticData: { LEGACY_UID: uid }, summary: { RATING_MAX: 200 } },
        ]);
      return Response.json([]);
    },
  });
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => reported.push(error.message),
    }),
    defaultOptions: { queries: { retry: false } },
  });
  const settings = new SettingsStore(new MemoryStorage());
  const { result, rerender } = renderHook(
    ({ shown, enabled }) => useMmrHistory(KEYS, shown, enabled),
    {
      initialProps: { shown: initial, enabled: isEnabled },
      wrapper: ({ children }: { children: ReactNode }) => (
        <RuntimeConfigProvider config={testRuntimeConfig()}>
          <QueryClientProvider client={queryClient}>
            <ApiClientProvider client={client}>
              <SettingsProvider store={settings}>{children}</SettingsProvider>
            </ApiClientProvider>
          </QueryClientProvider>
        </RuntimeConfigProvider>
      ),
    },
  );
  const loaded = () =>
    waitFor(() => {
      expect(result.current.historyStatus).toBe(LOADING_STATUS.COMPLETE);
      expect(result.current.summaryStatus).toBe(LOADING_STATUS.COMPLETE);
    });
  return {
    result,
    gates,
    failing,
    reported,
    loaded,
    /** Requested paths. */
    paths: () => requests.map((url) => url.pathname),
    /** Parameters of the requested histories. */
    histories: () =>
      requests
        .filter((url) => url.pathname === "/api/team-histories")
        .map((url) => url.searchParams),
    set: <T,>(setting: Parameters<typeof settings.set<T>>[0], value: T) => {
      act(() => {
        settings.set(setting, value);
      });
    },
    show: (shown: MmrQueueData | null, enabled = true) => {
      rerender({ shown, enabled });
    },
    shownUid: () => result.current.history?.histories[0]?.legacyUid,
  };
}

type Setup = ReturnType<typeof setup>;

const uidsOf = (view: Setup) =>
  view.histories().map((params) => params.get("teamLegacyUid"));

describe("useMmrHistory", () => {
  it("loads histories and summaries once the teams are known", async () => {
    const view = setup(null);
    expect(view.result.current.historyStatus).toBe(LOADING_STATUS.NONE);
    expect(view.paths()).toEqual([]);

    view.show(teams(UID_1));
    await view.loaded();

    expect(view.paths().sort()).toEqual([
      "/api/seasons",
      "/api/team-histories",
      "/api/team-history-summaries",
      "/api/teams",
    ]);
    expect(view.histories()[0]?.toString()).toBe(
      `teamLegacyUid=${UID_1}&history=TIMESTAMP&history=RATING`,
    );
    expect(view.shownUid()).toBe(UID_1);
    expect(view.result.current.summary?.rows).toEqual([
      { legacyUid: UID_1, values: { RATING_MAX: 200 } },
    ]);
  });

  it("ignores a slower answer of older teams", async () => {
    const view = setup(null);
    const gate = createGate();
    view.gates.set(UID_1, gate);
    view.show(teams(UID_1));
    view.show(teams(UID_2));
    await view.loaded();

    await act(async () => {
      gate.open();
      await Promise.resolve();
    });

    expect(view.shownUid()).toBe(UID_2);
    expect(view.result.current.summary?.rows[0]?.legacyUid).toBe(UID_2);
  });

  it("shows cached teams at once, requesting them again", async () => {
    const view = setup(teams(UID_1));
    await view.loaded();
    view.show(teams(UID_2));
    await view.loaded();

    view.show(teams(UID_1));

    expect(view.shownUid()).toBe(UID_1);
    expect(view.result.current.historyStatus).toBe(LOADING_STATUS.IN_PROGRESS);
    await view.loaded();
    expect(uidsOf(view)).toEqual([UID_1, UID_2, UID_1]);
  });

  it("loads an open's teams once, while enabled", async () => {
    const view = setup(teams(UID_1, 1), false);
    expect(view.paths()).toEqual([]);

    view.show(teams(UID_1, 1));
    await view.loaded();
    view.show(teams(UID_1, 1), false);
    expect(view.shownUid()).toBe(UID_1);
    view.show(teams(UID_1, 1));
    await view.loaded();
    expect(uidsOf(view)).toEqual([UID_1]);

    view.show(null);
    view.show(teams(UID_1, Date.now() + 1));
    await view.loaded();
    expect(uidsOf(view)).toEqual([UID_1, UID_1]);
  });

  it("keeps the shown data with its teams and settings while others load", async () => {
    const view = setup(teams(UID_1));
    await view.loaded();
    const { history, summary } = view.result.current;
    const gate = createGate();
    view.gates.set(UID_2, gate);

    view.set(KEYS.yAxis, "percent-region");
    view.show(teams(UID_2));

    expect(view.result.current.historyStatus).toBe(LOADING_STATUS.IN_PROGRESS);
    expect(view.result.current.history).toBe(history);
    expect(history?.filters.yAxis).toBe("mmr");
    expect(view.result.current.summary).toBe(summary);
    gate.open();
    await view.loaded();

    expect(view.shownUid()).toBe(UID_2);
    expect(view.result.current.history?.teams).toEqual(teams(UID_2));
    expect(view.result.current.history?.filters.yAxis).toBe("percent-region");
  });

  it("shows no earlier data after a failure, nor while the next teams load", async () => {
    const view = setup(teams(UID_1));
    await view.loaded();
    view.failing.add("/api/team-histories");
    view.show(teams(UID_2));
    await waitFor(() => {
      expect(view.result.current.historyStatus).toBe(LOADING_STATUS.ERROR);
    });
    expect(view.result.current.history).toBeNull();
    view.failing.clear();

    view.show(teams("201-0-2-1.3.1"));

    expect(view.result.current.historyStatus).toBe(LOADING_STATUS.IN_PROGRESS);
    expect(view.result.current.history).toBeNull();
  });

  it("marks and reports a failed part, keeping the other one", async () => {
    const view = setup(null);
    view.failing.add("/api/team-histories");
    view.show(teams(UID_1));
    await waitFor(() => {
      expect(view.result.current.historyStatus).toBe(LOADING_STATUS.ERROR);
      expect(view.result.current.summaryStatus).toBe(LOADING_STATUS.COMPLETE);
    });
    expect(view.reported).toHaveLength(1);
  });

  it("fails and reports teams without names", async () => {
    const view = setup({
      legacyUids: [UID_1],
      teamNames: new Map(),
      region: "EU",
    });
    await waitFor(() => {
      expect(view.result.current.historyStatus).toBe(LOADING_STATUS.ERROR);
      expect(view.result.current.summaryStatus).toBe(LOADING_STATUS.ERROR);
    });
    expect(view.result.current.history).toBeNull();
    expect(view.result.current.summary).toBeNull();
    expect(view.reported).toEqual([
      `No team for teamLegacyUid: ${UID_1}`,
      `No team for teamLegacyUid: ${UID_1}`,
    ]);
  });

  it("requests missing columns only, otherwise it filters", async () => {
    const view = setup(teams(UID_1));
    await view.loaded();

    view.set(KEYS.yAxis, "percent-region");
    view.set(KEYS.endOfSeason, true);
    await view.loaded();
    const count = view.histories().length;
    expect(view.histories().at(-1)?.getAll("history")).toEqual([
      "TIMESTAMP",
      "REGION_RANK",
      "REGION_TEAM_COUNT",
      "SEASON",
    ]);

    view.set(KEYS.endOfSeason, false);

    expect(view.result.current.history?.filters.endOfSeason).toBe(false);
    await view.loaded();
    expect(view.histories()).toHaveLength(count);
    // The summaries don't depend on them.
    expect(
      view.paths().filter((path) => path === "/api/team-history-summaries"),
    ).toHaveLength(1);
  });
});

describe("useMmrHistory depth", () => {
  function setupDepth() {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "Date"],
      now: NOW,
      shouldAdvanceTime: true,
    });
    return setup(teams(UID_1));
  }
  const advance = (millis: number) =>
    act(() => vi.advanceTimersByTimeAsync(millis));
  const from = new Date(NOW - 3 * DAY_MILLIS).getTime();

  it("applies valid input after a delay, ignores invalid input", async () => {
    const view = setupDepth();
    await view.loaded();
    view.set(KEYS.depth, "0");
    await advance(DEPTH_INPUT_TIMEOUT_MILLIS);
    view.set(KEYS.depth, "3");
    await advance(DEPTH_INPUT_TIMEOUT_MILLIS / 2);
    expect(view.histories()).toHaveLength(1);

    await advance(DEPTH_INPUT_TIMEOUT_MILLIS / 2);
    await view.loaded();

    expect(view.histories()).toHaveLength(2);
    const requested = Date.parse(view.histories()[1]?.get("from") ?? "");
    expect(requested).toBeGreaterThanOrEqual(from);
    expect(requested).toBeLessThan(from + DAY_MILLIS);
    expect(view.result.current.history?.from).toBe(requested);
  });

  it("applies to the teams shown after the delay, not to earlier ones", async () => {
    const view = setupDepth();
    await view.loaded();

    view.set(KEYS.depth, "3");
    view.show(teams(UID_2));
    await advance(DEPTH_INPUT_TIMEOUT_MILLIS);
    await view.loaded();

    expect(view.shownUid()).toBe(UID_2);
    expect(view.result.current.history?.from).not.toBeNull();
    expect(uidsOf(view)).toEqual([UID_1, UID_2, UID_2]);
  });
});

describe("useMmrHistory hovered points", () => {
  it("completes a year once, again after a failure", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout"],
      shouldAdvanceTime: true,
    });
    const view = setup(teams(UID_1));
    await view.loaded();
    const hover = async (index: number) => {
      const history = view.result.current.history?.histories[0];
      if (history === undefined) throw new Error("No history");
      act(() => {
        view.result.current.hoverPoint({ history, index });
      });
      await act(() =>
        vi.advanceTimersByTimeAsync(COMPLETE_POINT_TIMEOUT_MILLIS),
      );
    };
    view.failing.add("/api/team-histories");
    await hover(0);
    await waitFor(() => {
      expect(view.reported).toHaveLength(1);
    });
    view.failing.clear();

    await hover(0);

    await waitFor(() => {
      expect(view.result.current.complete.get(UID_1)?.size).toBe(2);
    });
    expect(view.histories().at(-1)?.getAll("history")).toContain(
      "GLOBAL_TEAM_COUNT",
    );
    const count = view.histories().length;
    await hover(1);
    expect(view.histories()).toHaveLength(count);
  });
});
