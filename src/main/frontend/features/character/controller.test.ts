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
import { SIGNED_OUT_ACCOUNT } from "../../core/auth/myAccount";
import { LOADING_STATUS, TEAM_FORMAT } from "../../core/domain/enums";
import type { LadderDistinctCharacter } from "../../core/queries/characters";
import type {
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import {
  createGate,
  recordingNavigation,
  recordingRequests,
  type RecordedNavigation,
  type RecordedRequests,
} from "../../core/services/testing/fakes";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createCharacterController } from "./controller";
import { characterMmrQueueData } from "./model";

function character(id: number, accountId = 3): LadderDistinctCharacter {
  return {
    currentStats: {},
    previousStats: {},
    members: {
      character: {
        id,
        accountId,
        battlenetId: id,
        realm: 1,
        region: "EU",
        name: `Name${String(id)}#1`,
      },
      account: { id: accountId, partition: "GLOBAL", battleTag: "Tag#1" },
    },
  };
}

const REPORT: LadderPlayerCharacterReport = {
  member: character(7).members,
  report: {
    id: 1,
    playerCharacterId: 7,
    type: "CHEATER",
    status: null,
    restrictions: false,
    archived: false,
    statusChangeDateTime: "2020-01-01T00:00:00Z",
  },
  evidence: [
    {
      evidence: {
        id: 10,
        playerCharacterReportId: 1,
        description: "evidence",
        archived: false,
        created: "2020-01-01T00:00:00Z",
        statusChangeDateTime: "2020-01-01T00:00:00Z",
      },
      votes: [],
    },
  ],
};

const VOTE: LadderEvidenceVote = {
  vote: {
    evidenceId: 10,
    evidenceCreated: "2020-01-01T00:00:00Z",
    voterAccountId: 2,
    vote: true,
    updated: "2020-01-02T00:00:00Z",
  },
};

const server = setupServer();
let requests: string[];
let calls: RecordedRequests;
let navigation: RecordedNavigation;
let errors: string[];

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
  errors = [];
  calls = recordingRequests();
  navigation = recordingNavigation();
  server.use(
    http.get("*/api/characters", ({ request }) => {
      const search = new URL(request.url).searchParams;
      requests.push(`characters?${search.toString()}`);
      const id = search.get("characterId");
      if (id === "404") return new HttpResponse(null, { status: 404 });
      if (id !== null) return HttpResponse.json([character(Number(id))]);
      return HttpResponse.json([character(7), character(8)]);
    }),
    http.get("*/api/character/report/list/:ids", ({ params }) => {
      requests.push(`reports/${String(params["ids"])}`);
      return HttpResponse.json([REPORT]);
    }),
    http.post("*/api/my/following/:id", ({ params }) => {
      requests.push(`follow/${String(params["id"])}`);
      return HttpResponse.text("");
    }),
    http.delete("*/api/my/following/:id", ({ params }) => {
      requests.push(`unfollow/${String(params["id"])}`);
      return new HttpResponse(null, { status: 200 });
    }),
    http.post("*/api/character/report/vote/:evidenceId/:vote", ({ params }) => {
      requests.push(
        `vote/${String(params["evidenceId"])}/${String(params["vote"])}`,
      );
      return HttpResponse.json([VOTE]);
    }),
  );
});

function characterController() {
  return createCharacterController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client: createApiClient({
      contextPath: "",
      applicationVersion: "1",
      getCsrfToken: () => undefined,
      fetch: (request) => fetch(request),
    }),
    account: {
      ...SIGNED_OUT_ACCOUNT,
      reload: () => {
        requests.push("reload account");
        return Promise.resolve();
      },
    },
    settings: new SettingsStore(new MemoryStorage()),
    applicationVersion: "1",
    now: () => 1000,
    loadPatches: () => Promise.resolve([]),
    onEvidenceVotes: (votes) => {
      requests.push(`evidence votes: ${String(votes.length)}`);
    },
    runRequest: calls.run,
    navigation,
    reportError: (error) => {
      errors.push(String(error));
    },
    showError: (error) => {
      errors.push(String(error));
    },
  });
}

/** Resolves when the reports of the open finished loading. */
async function reportsLoaded(
  controller: ReturnType<typeof characterController>,
): Promise<void> {
  await expect
    .poll(() => controller.getState().reports.status)
    .not.toBe(LOADING_STATUS.IN_PROGRESS);
}

describe("createCharacterController", () => {
  it("opens a character, then shows its route", async () => {
    const controller = characterController();

    await controller.open(7);
    await reportsLoaded(controller);

    expect(calls.calls).toEqual(["begin", "success"]);
    expect(navigation.calls).toEqual(["push: /character/7"]);
    expect(controller.getState().shown).toEqual({
      character: character(7),
      openId: 1,
      loadedAt: 1000,
    });
    expect(controller.head(7, "Teams")?.title).toBe("Name7(#1) Teams");
  });

  it("keeps the shown character tab or opens the given one", async () => {
    navigation = recordingNavigation("/character/7/matches");
    const controller = characterController();

    await controller.open(8);
    await controller.open(8, "links");
    await reportsLoaded(controller);

    expect(navigation.calls).toEqual([
      "push: /character/8/matches",
      "push: /character/8/links",
    ]);
  });

  it("loads the reports of the linked characters", async () => {
    const controller = characterController();

    await controller.open(7);
    await reportsLoaded(controller);

    expect(requests).toEqual([
      "characters?characterId=7",
      "characters?accountId=3",
      "reports/7,8",
    ]);
    expect(controller.getState().reports).toEqual({
      status: LOADING_STATUS.COMPLETE,
      reports: [REPORT],
    });
  });

  it("shows a missing character's route as not found (plan §11.4 D3)", async () => {
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);

    await controller.open(404);

    expect(calls.calls.slice(2)).toEqual(["begin", "success"]);
    expect(navigation.calls).toEqual([
      "push: /character/7",
      "push: /character/404",
    ]);
    expect(controller.getState().missingId).toBe(404);
    expect(controller.head(404, "MMR history")).toEqual({
      title: "404 - Not Found",
      description: "Such page does not exist",
    });
    expect(controller.head(7, "MMR history")?.title).toBe(
      "Name7(#1) MMR history",
    );

    await controller.showUrl(new URLSearchParams("id=404"));
    expect(calls.calls.slice(4)).toEqual([]);

    await controller.open(7);
    expect(controller.getState().missingId).toBeNull();
  });

  it("loads the route's character unless it's the shown one", async () => {
    const controller = characterController();

    await controller.showUrl(new URLSearchParams("id=7"));
    await reportsLoaded(controller);
    await controller.showUrl(new URLSearchParams("id=7"));

    expect(
      requests.filter((request) =>
        request.startsWith("characters?characterId"),
      ),
    ).toEqual(["characters?characterId=7"]);
    expect(navigation.calls).toEqual([]);
    expect(controller.getState().shown?.character).toEqual(character(7));
  });

  it("shows invalid routes in the error dialog without requests", async () => {
    const controller = characterController();

    await controller.showUrl(new URLSearchParams("id=x"));

    expect(calls.calls).toEqual(["begin", "error: Invalid parameters: id=x"]);
    expect(requests).toEqual([]);
  });

  it("follows and unfollows the account, reloading the signed-in account", async () => {
    const controller = characterController();
    await controller.open(8);
    await reportsLoaded(controller);
    requests = [];

    await controller.follow();
    await controller.unfollow();

    expect(requests).toEqual([
      "follow/3",
      "reload account",
      "unfollow/3",
      "reload account",
    ]);
  });

  it("updates the voted evidence and tells the other views", async () => {
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);

    await controller.vote(10, true);

    expect(requests).toContain("vote/10/true");
    expect(
      controller.getState().reports.reports[0]?.evidence[0]?.votes,
    ).toEqual([VOTE]);
    expect(requests).toContain("evidence votes: 1");
  });

  it("reloads the MMR history with the random team of another format", async () => {
    const historyUids: string[][] = [];
    server.use(
      http.get("*/api/team-histories", ({ request }) => {
        historyUids.push(
          new URL(request.url).searchParams.getAll("teamLegacyUid"),
        );
        return HttpResponse.json([]);
      }),
      http.get("*/api/team-history-summaries", () => HttpResponse.json([])),
      http.get("*/api/teams", () => HttpResponse.json([])),
      http.get("*/api/seasons", () =>
        HttpResponse.json([
          {
            region: "EU",
            pulseSeasonId: 2,
            battlenetId: 2,
            year: 2020,
            number: 2,
            start: "2020-02-01",
            end: "2020-03-01",
          },
        ]),
      ),
    );
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);
    await controller.mmrHistory.load(
      characterMmrQueueData(character(7).members, TEAM_FORMAT._1V1),
    );

    controller.changeMmrQueue(TEAM_FORMAT._2V2);

    expect(controller.getState().mmrQueue).toBe(TEAM_FORMAT._2V2);
    await expect
      .poll(() => controller.mmrHistory.getState().allStatus)
      .toBe(LOADING_STATUS.COMPLETE);
    expect(historyUids).toEqual([
      ["201-0-2-1.7.1", "201-0-2-1.7.2", "201-0-2-1.7.3", "201-0-2-1.7.4"],
      ["202-1-2-1.7."],
    ]);
    expect(
      controller.mmrHistory.getState().parameters?.queueData.teamNames,
    ).toEqual(new Map([["202-1-2-1.7.", "all"]]));
  });

  it("keeps the shown character after returning to its URL during a slower open", async () => {
    const gate = createGate();
    const controller = characterController();
    await controller.showUrl(new URLSearchParams("id=7"));
    await reportsLoaded(controller);
    server.use(
      http.get("*/api/characters", async () => {
        await gate.opened;
        return HttpResponse.json([character(8)]);
      }),
    );

    const older = controller.open(8);
    await controller.showUrl(new URLSearchParams("id=7"));
    gate.open();
    await older;

    expect(controller.getState().shown?.character).toEqual(character(7));
    expect(navigation.calls).toEqual([]);
  });

  it.each(["id=8", "id=x"])(
    "shows no character, reports or MMR history if the route %s fails",
    async (route) => {
      server.use(
        http.get("*/api/team-histories", () => HttpResponse.json([])),
        http.get("*/api/team-history-summaries", () => HttpResponse.json([])),
        http.get("*/api/seasons", () => HttpResponse.json([])),
      );
      const controller = characterController();
      await controller.showUrl(new URLSearchParams("id=7"));
      await reportsLoaded(controller);
      await controller.mmrHistory.load(
        characterMmrQueueData(character(7).members, TEAM_FORMAT._1V1),
      );
      server.use(
        http.get(
          "*/api/characters",
          () => new HttpResponse(null, { status: 500 }),
        ),
      );
      requests = [];

      await controller.showUrl(new URLSearchParams(route));
      await controller.follow();

      expect(calls.calls).toContainEqual(expect.stringMatching(/^error: /));
      expect(controller.getState().shown).toBeNull();
      expect(controller.getState().reports.reports).toEqual([]);
      expect(controller.mmrHistory.getState().parameters).toBeNull();
      expect(requests).not.toContain("follow/3");
    },
  );

  it("keeps the newer character if an older route fails last", async () => {
    const gate = createGate();
    server.use(
      http.get("*/api/characters", async ({ request }) => {
        const id = new URL(request.url).searchParams.get("characterId");
        if (id !== "8") return HttpResponse.json([character(7)]);
        await gate.opened;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const controller = characterController();

    const older = controller.showUrl(new URLSearchParams("id=8"));
    await controller.showUrl(new URLSearchParams("id=7"));
    gate.open();
    await older;
    await reportsLoaded(controller);

    expect(controller.getState().shown?.character).toEqual(character(7));
  });
});
