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
import {
  createGate,
  recordingRequests,
} from "../../core/services/testing/fakes";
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

beforeEach(() => {
  requests = [];
  failTeams = false;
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

function controller(requests = recordingRequests()) {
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
    reportError: () => undefined,
    showError: () => undefined,
    runRequest: requests.run,
  });
}

describe("team MMR controller", () => {
  it("shows the teams by MMR, then their history", async () => {
    const status = recordingRequests();
    const teamMmr = controller(status);
    await teamMmr.showUrl(
      new URLSearchParams(`teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}`),
    );
    expect(teamMmr.getState().shown?.teams.map((t) => t.id)).toEqual([2, 1]);
    expect(requests).toEqual(
      expect.arrayContaining([
        `/api/teams?last=true&teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}`,
        `/api/teams?teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}&seasonMin=3`,
        "/api/team-histories",
        "/api/team-history-summaries",
      ]),
    );
    expect(status.calls).toEqual(["begin", "success"]);
    expect(
      teamMmr.head(
        new URLSearchParams(`teamLegacyUid=${UID_1}&teamLegacyUid=${UID_2}`),
      )?.description,
    ).toBe("Complete team MMR history, 2 teams.");
  });

  it("skips the shown teams", async () => {
    const status = recordingRequests();
    const teamMmr = controller(status);
    await teamMmr.showUrl(new URLSearchParams(`teamLegacyUid=${UID_1}`));
    requests.length = 0;
    await teamMmr.showUrl(
      new URLSearchParams(`type=team-mmr&teamLegacyUid=${UID_1}`),
    );
    expect(requests).toEqual([]);
    expect(status.calls).toEqual(["begin", "success"]);
  });

  it("reports invalid links without requests", async () => {
    const status = recordingRequests();
    const teamMmr = controller(status);
    await teamMmr.showUrl(new URLSearchParams("type=team-mmr"));
    expect(requests).toEqual([]);
    expect(status.calls).toEqual([
      "begin",
      "error: Invalid teamLegacyUid count: 0, expected: 1-500",
    ]);
  });

  it("reports failed team requests without loading the history", async () => {
    failTeams = true;
    const status = recordingRequests();
    const teamMmr = controller(status);
    await teamMmr.showUrl(new URLSearchParams(`teamLegacyUid=${UID_1}`));
    expect(requests).toEqual([`/api/teams?last=true&teamLegacyUid=${UID_1}`]);
    expect(status.calls).toHaveLength(2);
    expect(status.calls[0]).toBe("begin");
    expect(status.calls[1]).toMatch(/^error: /);
    expect(teamMmr.getState().shown).toBeNull();
  });

  describe("with an older, slower request", () => {
    const uidUrl = (uid: string) =>
      new URLSearchParams([["teamLegacyUid", uid]]);

    function slowFirstTeam() {
      const gate = createGate();
      server.use(
        http.get("*/api/teams", async ({ request }) => {
          const search = new URL(request.url).searchParams;
          if (!search.has("last")) return HttpResponse.json([]);
          const uid = search.get("teamLegacyUid") ?? "";
          if (uid === UID_1) await gate.opened;
          return HttpResponse.json([team(1, uid, 100)]);
        }),
      );
      return gate;
    }

    it("keeps the newer teams and their history", async () => {
      const gate = slowFirstTeam();
      const teamMmr = controller();

      const older = teamMmr.showUrl(uidUrl(UID_1));
      await teamMmr.showUrl(uidUrl(UID_2));
      gate.open();
      await older;

      expect(teamMmr.getState().shown?.legacyUids).toEqual([UID_2]);
      expect(
        teamMmr.mmrHistory.getState().parameters?.queueData.legacyUids,
      ).toEqual([UID_2]);
    });

    it("keeps the shown teams after returning to their URL", async () => {
      const gate = slowFirstTeam();
      const teamMmr = controller();
      await teamMmr.showUrl(uidUrl(UID_2));

      const older = teamMmr.showUrl(uidUrl(UID_1));
      await teamMmr.showUrl(uidUrl(UID_2));
      gate.open();
      await older;

      expect(teamMmr.getState().shown?.legacyUids).toEqual([UID_2]);
    });
  });

  it.each([`teamLegacyUid=${UID_2}`, "type=team-mmr"])(
    "shows no teams or history if the URL %s fails",
    async (url) => {
      const status = recordingRequests();
      const teamMmr = controller(status);
      await teamMmr.showUrl(new URLSearchParams(`teamLegacyUid=${UID_1}`));
      failTeams = true;

      await teamMmr.showUrl(new URLSearchParams(url));

      expect(status.calls.at(-1)).toMatch(/^error: /);
      expect(teamMmr.getState().shown).toBeNull();
      expect(teamMmr.mmrHistory.getState().parameters).toBeNull();
    },
  );
});
