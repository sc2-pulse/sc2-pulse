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
import {
  createGate,
  recordingNavigation,
  recordingRequests,
  type RecordedNavigation,
  type RecordedRequests,
} from "../../core/services/testing/fakes";
import { createGroupController } from "./controller";

const CLAN = { id: 1, tag: "AURA", region: "EU", name: "Aurora" };

const server = setupServer();
let requests: string[];
let calls: RecordedRequests;
let navigation: RecordedNavigation;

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
  calls = recordingRequests();
  navigation = recordingNavigation();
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
    runRequest: calls.run,
    navigation,
  });
}

describe("createGroupController", () => {
  it("opens a group: entities, then its route", async () => {
    const controller = groupController();
    expect(
      controller.head(new URLSearchParams("clanId=1"), "Group"),
    ).toBeNull();

    await controller.open(groupIds({ clanId: [1] }));

    expect(requests).toEqual(["entities?clanId=1"]);
    expect(calls.calls).toEqual(["begin", "success"]);
    expect(navigation.calls).toEqual(["push: /group?clanId=1"]);
    expect(controller.getState().shown?.entities.clans).toEqual([CLAN]);
    expect(controller.head(new URLSearchParams("clanId=1"), "Group")).toEqual({
      title: "[AURA] Aurora - Group",
      description:
        "Characters, teams, matches, clan history and links of [AURA] Aurora.",
    });
  });

  it("loads the route's group unless it's the shown one", async () => {
    const controller = groupController();

    await controller.showUrl(new URLSearchParams("clanId=1&clanId=2"));
    await controller.showUrl(new URLSearchParams("clanId=1&clanId=2"));

    expect(requests).toEqual(["entities?clanId=1&clanId=2"]);
    expect(calls.calls).toEqual(["begin", "success"]);
    expect(navigation.calls).toEqual([]);
  });

  it("shows invalid routes in the error dialog without requests", async () => {
    const controller = groupController();

    await controller.showUrl(new URLSearchParams("clanId=x"));

    expect(calls.calls).toEqual([
      "begin",
      "error: Invalid parameters: clanId=x",
    ]);
    expect(requests).toEqual([]);
  });

  it("shows failures in the error dialog and keeps the shown group and URL", async () => {
    const controller = groupController();
    await controller.open(groupIds({ clanId: [1] }));

    await controller.open(groupIds({ clanId: [500] }));

    expect(calls.calls).toHaveLength(4);
    expect(calls.calls[3]).toMatch(/^error: /);
    expect(navigation.calls).toEqual(["push: /group?clanId=1"]);
    expect(controller.getState().shown?.ids.clanId).toEqual([1]);
  });

  it("keeps the shown group after returning to its URL during a slower open", async () => {
    const gate = createGate();
    const controller = groupController();
    await controller.showUrl(new URLSearchParams("clanId=1"));
    server.use(
      http.get("*/api/entities", async () => {
        await gate.opened;
        return HttpResponse.json({ clans: [CLAN] });
      }),
    );

    const older = controller.open(groupIds({ clanId: [2] }));
    await controller.showUrl(new URLSearchParams("clanId=1"));
    gate.open();
    await older;

    expect(controller.getState().shown?.ids.clanId).toEqual([1]);
    expect(navigation.calls).toEqual([]);
  });

  it.each(["clanId=500", "clanId=x"])(
    "shows no group if the route %s fails",
    async (route) => {
      const controller = groupController();
      await controller.showUrl(new URLSearchParams("clanId=1"));

      await controller.showUrl(new URLSearchParams(route));

      expect(calls.calls.at(-1)).toMatch(/^error: /);
      expect(controller.getState().shown).toBeNull();
    },
  );
});
