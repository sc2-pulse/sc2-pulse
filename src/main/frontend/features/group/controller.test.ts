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
import { groupIds } from "../../core/domain/group";
import { createGroupController } from "./controller";

const CLAN = { id: 1, tag: "AURA", region: "EU", name: "Aurora" };

const server = setupServer();
let legacyCalls: string[];
let requests: string[];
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

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  session = {
    isHistorical: false,
    currentSearchParams: "",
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
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
  });
  Reflect.set(globalThis, "BootstrapUtil", {
    showModal: (id: string) => {
      legacyCalls.push(`show: ${id}`);
      return Promise.resolve();
    },
  });
  server.use(
    http.get("*/api/entities", ({ request }) => {
      const search = new URL(request.url).searchParams;
      requests.push(`entities?${search.toString()}`);
      if (search.get("clanId") === "500")
        return new HttpResponse(null, { status: 500 });
      return HttpResponse.json({
        characters: [],
        clans: [CLAN],
        proPlayers: [],
        accounts: [],
      });
    }),
  );
});

function groupController() {
  return createGroupController({
    reportError: () => undefined,
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client: createApiClient({
      contextPath: "",
      applicationVersion: "1",
      getCsrfToken: () => undefined,
      fetch: (request) => fetch(request),
    }),
  });
}

describe("createGroupController", () => {
  it("opens a group: entities, history, the modal", async () => {
    const controller = groupController();
    expect(controller.title()).toBeNull();

    await controller.open(groupIds({ clanId: [1] }));

    expect(requests).toEqual(["entities?clanId=1"]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "show: group",
      "push: ?type=group&m=1&clanId=1#group-group",
    ]);
    expect(session["currentSearchParams"]).toBe("type=group&clanId=1");
    expect(controller.getState().shown?.entities.clans).toEqual([CLAN]);
    expect(controller.title()).toBe("[AURA] Aurora");
  });

  it("opens links without a history entry while legacy restores history", async () => {
    session["isHistorical"] = true;
    const controller = groupController();

    await controller.showUrl(
      new URLSearchParams("type=group&m=1&clanId=1&clanId=2"),
    );

    expect(requests).toEqual(["entities?clanId=1&clanId=2"]);
    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS", "show: group"]);
    expect(session["currentSearchParams"]).toBe("type=group&clanId=1&clanId=2");
  });

  it("shows invalid links in the error dialog without requests", async () => {
    const controller = groupController();

    await controller.showUrl(new URLSearchParams("type=group&clanId=x"));

    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: clanId=x",
    ]);
    expect(requests).toEqual([]);
  });

  it("shows failures in the error dialog and keeps the shown group", async () => {
    const controller = groupController();
    await controller.open(groupIds({ clanId: [1] }));
    legacyCalls = [];

    await controller.open(groupIds({ clanId: [500] }));

    expect(legacyCalls).toHaveLength(2);
    expect(legacyCalls[0]).toBe("BEGIN");
    expect(legacyCalls[1]).toMatch(/^error: /);
    expect(controller.getState().shown?.ids.clanId).toEqual([1]);
  });
});
