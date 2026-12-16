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
import { LOADING_STATUS, TEAM_FORMAT } from "../../core/domain/enums";
import type { LadderDistinctCharacter } from "../../core/queries/characters";
import type {
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";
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
let legacyCalls: string[];
let requests: string[];
let legacyModel: Map<string, Map<string, unknown>>;
let session: Record<string, unknown>;

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

// The legacy globals the bridge drives; the modal's tab nav.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  document.body.innerHTML =
    '<ul id="player-stats-tabs"><li><a class="nav-link active" ' +
    'id="player-stats-matches-tab"></a></li></ul>';
  legacyModel = new Map<string, Map<string, unknown>>([
    ["character", new Map<string, unknown>()],
    [
      "following-characters",
      new Map<string, unknown>([["search", [character(8, 4)]]]),
    ],
  ]);
  session = {
    isHistorical: false,
    currentSearchParams: "",
    currentAccount: null,
    currentFollowing: null,
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    onError: () => undefined,
    updateApplicationVersion: () => legacyCalls.push("version"),
  };
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", session);
  Reflect.set(globalThis, "VIEW", {
    CHARACTER: "character",
    FOLLOWING_CHARACTERS: "following-characters",
  });
  Reflect.set(globalThis, "VIEW_DATA", { VAR: "var", SEARCH: "search" });
  Reflect.set(globalThis, "Model", { DATA: legacyModel });
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
    updateActiveTabs: () => undefined,
  });
  Reflect.set(globalThis, "BootstrapUtil", {
    hideActiveModal: (skipIds: string[]) => {
      legacyCalls.push(`hide except: ${skipIds.join(",")}`);
      return Promise.resolve();
    },
    showModal: (id: string) => {
      legacyCalls.push(`show: ${id}`);
      return Promise.resolve();
    },
  });
  Reflect.set(globalThis, "CharacterUtil", {
    updateFollowingCharactersView: () => legacyCalls.push("following view"),
    updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) =>
      legacyCalls.push(`votes: ${String(votes.length)}`),
  });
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
    http.get("*/api/my/following", () =>
      HttpResponse.json([{ accountId: 1, followingAccountId: 3 }]),
    ),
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
    settings: new SettingsStore(new MemoryStorage()),
    applicationVersion: "1",
    now: () => 1000,
    loadPatches: () => Promise.resolve([]),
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
  it("opens a character: shares it with legacy, writes history with the active tab, shows the modal", async () => {
    const controller = characterController();

    await controller.open(7);
    await reportsLoaded(controller);

    expect(legacyCalls).toEqual([
      "BEGIN",
      "hide except: versus-modal,player-info,error-generation",
      "SUCCESS",
      "push: ?type=character&id=7&m=1#player-stats-matches-tab",
      "show: player-info",
    ]);
    expect(session["currentSearchParams"]).toBe("type=character&id=7");
    expect(controller.getState().shown).toEqual({
      character: character(7),
      openId: 1,
      loadedAt: 1000,
    });
    expect(legacyModel.get("character")?.get("var")).toEqual(character(7));
    expect(controller.title()).toBe("Name7(#1)");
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

  it("shows the error dialog for a missing character and keeps the shown one", async () => {
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);
    legacyCalls = [];

    await controller.open(404);

    expect(legacyCalls).toEqual([
      "BEGIN",
      "hide except: versus-modal,player-info,error-generation",
      "error: Character not found",
    ]);
    expect(controller.getState().shown?.character).toEqual(character(7));
  });

  it("keeps other modals and the URL without a full reload", async () => {
    const controller = characterController();

    await controller.open(7, { fullReload: false });
    await reportsLoaded(controller);

    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS", "show: player-info"]);
  });

  it("shows invalid links in the error dialog without requests", async () => {
    const controller = characterController();

    await controller.showUrl(new URLSearchParams("type=character&id=x"));

    expect(legacyCalls).toEqual(["BEGIN", "error: Invalid parameters: id=x"]);
    expect(requests).toEqual([]);
  });

  it("knows the follow state only when signed in", async () => {
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);
    expect(controller.getState().followed).toBeNull();

    session["currentAccount"] = { id: 1 };
    session["currentFollowing"] = [{ followingAccountId: 3 }];
    await controller.open(7);
    await reportsLoaded(controller);

    expect(controller.getState().followed).toBe(true);
  });

  it("follows and unfollows the account, reloading the legacy followings", async () => {
    session["currentAccount"] = { id: 1 };
    session["currentFollowing"] = [];
    const controller = characterController();
    await controller.open(8, { fullReload: false });
    await reportsLoaded(controller);
    requests = [];

    await controller.follow();
    expect(controller.getState().followed).toBe(true);
    expect(session["currentFollowing"]).toEqual([
      { accountId: 1, followingAccountId: 3 },
    ]);

    await controller.unfollow();
    expect(controller.getState().followed).toBe(false);
    expect(requests).toEqual(["follow/3", "unfollow/3"]);
    expect(legacyModel.get("following-characters")?.get("search")).toEqual([
      character(8, 4),
    ]);
    expect(legacyCalls).toContain("following view");
  });

  it("updates the voted evidence and the legacy all-reports view", async () => {
    const controller = characterController();
    await controller.open(7);
    await reportsLoaded(controller);

    await controller.vote(10, true);

    expect(requests).toContain("vote/10/true");
    expect(
      controller.getState().reports.reports[0]?.evidence[0]?.votes,
    ).toEqual([VOTE]);
    expect(legacyCalls).toContain("votes: 1");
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
});
