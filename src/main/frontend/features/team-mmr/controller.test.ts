import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { createApiClient } from "../../core/api/client";
import type { LadderTeam } from "../../core/queries/teams";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createTeamMmrController } from "./controller";

const UID_1 = "201-0-2-1.1.1";
const UID_2 = "201-0-2-1.2.1";

function team(id: number, legacyUid: string, rating: number): LadderTeam {
  return {
    id,
    legacyUid,
    rating,
    wins: 1,
    losses: 1,
    ties: 0,
    divisionId: 1,
    queueType: 201,
    league: { type: 0, queueType: 201, teamType: 0 },
    legacyId: "1.1.1",
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
  };
}

const server = setupServer();
let legacyCalls: string[];
let requests: string[];
let failTeams: boolean;

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  failTeams = false;
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", {
    isHistorical: false,
    currentSearchParams: "",
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    updateApplicationVersion: () => legacyCalls.push("version"),
  });
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
    updateActiveTabs: () => undefined,
  });
  server.use(
    http.get("*/api/teams", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url.pathname + url.search);
      if (url.searchParams.has("last"))
        return failTeams
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json([team(1, UID_1, 100), team(2, UID_2, 200)]);
      return HttpResponse.json([]);
    }),
    http.get("*/api/team-histories", ({ request }) => {
      requests.push(new URL(request.url).pathname);
      return HttpResponse.json([]);
    }),
    http.get("*/api/team-history-summaries", ({ request }) => {
      requests.push(new URL(request.url).pathname);
      return HttpResponse.json([]);
    }),
    http.get("*/api/seasons", () =>
      HttpResponse.json([
        {
          battlenetId: 50,
          pulseSeasonId: 3,
          region: "EU",
          year: 2020,
          number: 1,
          start: "2020-01-01T00:00:00Z",
          end: "2020-03-01T00:00:00Z",
        },
      ]),
    ),
  );
});

function controller() {
  return createTeamMmrController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client: createApiClient({
      contextPath: "",
      applicationVersion: "1",
      getCsrfToken: () => undefined,
      fetch: (request) => fetch(request),
    }),
    settings: new SettingsStore(new MemoryStorage()),
    applicationVersion: "1",
    now: () => 1000,
    loadPatches: () => Promise.resolve([]),
  });
}

describe("team MMR controller", () => {
  it("shows the teams by MMR, then their history", async () => {
    const teamMmr = controller();
    await teamMmr.showUrl(
      new URLSearchParams(`teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}`),
    );
    expect(teamMmr.getShown()?.teams.map((t) => t.id)).toEqual([2, 1]);
    expect(requests).toEqual(
      expect.arrayContaining([
        `/api/teams?last=true&teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}`,
        `/api/teams?teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}&seasonMin=3`,
        "/api/team-histories",
        "/api/team-history-summaries",
      ]),
    );
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      `push: ?type=team-mmr&teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}#team-mmr`,
    ]);
    expect(teamMmr.description()).toBe("Complete team MMR history");
  });

  it("reports invalid links without requests", async () => {
    const teamMmr = controller();
    await teamMmr.showUrl(new URLSearchParams("type=team-mmr"));
    expect(requests).toEqual([]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid teamLegacyUid count: 0, expected: 1-500",
    ]);
  });

  it("reports failed team requests without loading the history", async () => {
    failTeams = true;
    const teamMmr = controller();
    await teamMmr.showUrl(new URLSearchParams(`teamLegacyUid=${UID_1}`));
    expect(requests).toEqual([`/api/teams?last=true&teamLegacyUid=${UID_1}`]);
    expect(legacyCalls).toHaveLength(2);
    expect(legacyCalls[0]).toBe("BEGIN");
    expect(legacyCalls[1]).toMatch(/^error: /);
    expect(teamMmr.getShown()).toBeNull();
  });
});
