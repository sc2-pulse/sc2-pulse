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
import { createMyAccount } from "../../core/auth/myAccount";
import type { CommonPersonalData } from "../../core/queries/personal";
import type {
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../core/settings/keys";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createReportsController } from "./controller";

const MODERATOR_ID = 2;

const MODERATOR: CommonPersonalData = {
  account: { id: MODERATOR_ID, partition: "GLOBAL", battleTag: "Mod#1" },
  roles: ["USER", "MODERATOR"],
  characters: [],
  accountFollowings: [],
  followingCharacters: [],
  discordUser: null,
};

function vote(evidenceId: number, voterAccountId: number): LadderEvidenceVote {
  return {
    vote: {
      evidenceId,
      evidenceCreated: "2020-01-01T00:00:00Z",
      voterAccountId,
      vote: true,
      updated: "2020-01-02T00:00:00Z",
    },
  };
}

// Evidence 1 reviewed by the moderator, evidence 2 not.
const REPORT: LadderPlayerCharacterReport = {
  member: {
    character: {
      id: 7,
      accountId: 3,
      battlenetId: 11,
      realm: 2,
      region: "EU",
      name: "Serral#123",
    },
    account: { id: 3, partition: "GLOBAL", battleTag: "Serral#456" },
  },
  report: {
    id: 1,
    playerCharacterId: 7,
    type: "CHEATER",
    status: null,
    restrictions: false,
    archived: false,
    statusChangeDateTime: "2020-01-01T00:00:00Z",
  },
  evidence: [1, 2].map((id) => ({
    evidence: {
      id,
      playerCharacterReportId: 1,
      description: `evidence ${String(id)}`,
      archived: false,
      created: "2020-01-01T00:00:00Z",
      statusChangeDateTime: "2020-01-01T00:00:00Z",
    },
    votes: id === 1 ? [vote(1, MODERATOR_ID)] : [],
  })),
};

const server = setupServer();
let requests: string[];
let legacyCalls: string[];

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
  legacyCalls = [];
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", {
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    updateApplicationVersion: () => legacyCalls.push("version"),
  });
  // The shown report modal; hiding it resolves its element promise.
  document.body.innerHTML =
    '<div id="report-character-modal" class="modal show"></div>';
  const resolvers = new Map<string, (id: string) => void>();
  Reflect.set(globalThis, "ElementUtil", { ELEMENT_RESOLVERS: resolvers });
  Reflect.set(globalThis, "$", (selector: string) => ({
    modal: (action: string) => {
      legacyCalls.push(`${action}: ${selector}`);
      resolvers.get(selector.slice(1))?.(selector.slice(1));
    },
  }));
  Reflect.set(globalThis, "BootstrapUtil", {
    showGenericModal: (header: string) => {
      legacyCalls.push(`message: ${header}`);
      return Promise.resolve();
    },
  });
  server.use(
    http.get("*/api/character/report/list", () => {
      requests.push("list");
      return HttpResponse.json([REPORT]);
    }),
    http.post("*/api/character/report/vote/:evidenceId/:vote", ({ params }) => {
      requests.push(
        `vote/${String(params["evidenceId"])}/${String(params["vote"])}`,
      );
      return HttpResponse.json([vote(2, MODERATOR_ID)]);
    }),
  );
});

function reportsController({
  onlyUnreviewed = false,
  shownCharacterId = 7,
}: { onlyUnreviewed?: boolean; shownCharacterId?: number | null } = {}) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => "token",
    fetch: (request) => fetch(request),
  });
  const settings = new SettingsStore(new MemoryStorage());
  settings.set(CHARACTER_REPORT_ONLY_UNREVIEWED, onlyUnreviewed);
  const otherViewVotes: (readonly LadderEvidenceVote[])[] = [];
  const controller = createReportsController({
    client,
    account: createMyAccount(client, MODERATOR),
    settings,
    shownCharacterId: () => shownCharacterId,
    onEvidenceVotes: (votes) => otherViewVotes.push(votes),
  });
  return { controller, otherViewVotes };
}

function evidenceIds(reports: readonly LadderPlayerCharacterReport[]) {
  return reports.flatMap((r) => r.evidence.map((e) => e.evidence.id));
}

describe("createReportsController", () => {
  it("loads every report once on start", async () => {
    const { controller } = reportsController();

    await Promise.all([controller.start(), controller.start()]);

    expect(requests).toEqual(["list"]);
    expect(evidenceIds(controller.getState().reports)).toEqual([1, 2]);
    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS"]);
  });

  it("starts with the stored only-unreviewed filter", async () => {
    const { controller } = reportsController({ onlyUnreviewed: true });

    await controller.start();

    expect(evidenceIds(controller.getState().reports)).toEqual([2]);
  });

  it("reloads with the refreshed filter", async () => {
    const { controller } = reportsController({ onlyUnreviewed: true });
    await controller.start();

    await controller.load(false);

    expect(requests).toEqual(["list", "list"]);
    expect(evidenceIds(controller.getState().reports)).toEqual([1, 2]);
  });

  it("shows the error dialog if the reports fail", async () => {
    server.use(
      http.get(
        "*/api/character/report/list",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { controller } = reportsController();

    await controller.start();

    expect(legacyCalls).toEqual(["BEGIN", "error: 500 Internal Server Error"]);
    expect(controller.getState().reports).toEqual([]);
  });

  it("updates the voted evidence and tells the other views", async () => {
    const { controller, otherViewVotes } = reportsController();
    await controller.start();

    await controller.vote(2, true);

    expect(requests).toContain("vote/2/true");
    expect(controller.getState().reports[0]?.evidence[1]?.votes).toEqual([
      vote(2, MODERATOR_ID),
    ]);
    expect(otherViewVotes).toEqual([[vote(2, MODERATOR_ID)]]);
  });

  it("takes votes of other views", async () => {
    const { controller, otherViewVotes } = reportsController();
    await controller.start();

    controller.updateEvidenceVotes([vote(2, 5)]);

    expect(controller.getState().reports[0]?.evidence[1]?.votes).toEqual([
      vote(2, 5),
    ]);
    expect(otherViewVotes).toEqual([]);
  });

  it("reports the shown character in a form body", async () => {
    let body: { contentType: string | null; fields: string } | undefined;
    server.use(
      http.post("*/api/character/report/new", async ({ request }) => {
        body = {
          contentType: request.headers.get("Content-Type"),
          fields: await request.text(),
        };
        return HttpResponse.text('{"message":"1"}');
      }),
    );
    const { controller } = reportsController();

    await controller.report({ type: "GRIEFER", evidence: "Sniped me & more" });

    expect(body).toEqual({
      contentType: "application/x-www-form-urlencoded",
      fields: "playerCharacterId=7&type=GRIEFER&evidence=Sniped+me+%26+more",
    });
    expect(legacyCalls).toEqual([
      "BEGIN",
      "hide: #report-character-modal",
      "message: Report submitted",
      "SUCCESS",
    ]);
  });

  it.each([
    [429, "429 Too Many Requests Daily report cap reached"],
    [409, "409 Conflict Confirmed evidence per report cap reached"],
    [500, "500 Internal Server Error"],
  ])("shows a failed report (%d) in the error dialog", async (status, text) => {
    server.use(
      http.post(
        "*/api/character/report/new",
        () => new HttpResponse('{"message":"cap"}', { status }),
      ),
    );
    const { controller } = reportsController();

    await controller.report({ type: "CHEATER", evidence: "Map hack" });

    expect(legacyCalls).toEqual(["BEGIN", `error: ${text}`]);
  });

  it("reports nothing without a shown character", async () => {
    const { controller } = reportsController({ shownCharacterId: null });

    await controller.report({ type: "CHEATER", evidence: "Map hack" });

    expect(legacyCalls).toEqual(["BEGIN", "error: No character shown"]);
  });
});
