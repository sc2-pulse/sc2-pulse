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
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import { createFollowingLadderController } from "./controller";

function team(id: number): LadderTeam {
  return {
    id,
    rating: 4000 - id,
    wins: 10,
    losses: 10,
    ties: 0,
    divisionId: 1,
    league: { type: 4, queueType: 201, teamType: 0 },
    tierType: 0,
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    members: [],
  };
}

const FILTER =
  "season=1&queue=LOTV_1V1&teamType=ARRANGED&region=EU&region=US" +
  "&league=MASTER";
/** {@link FILTER} in canonical form: regions in enum order. */
const CANONICAL_FILTER =
  "season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU" +
  "&league=MASTER";

const server = setupServer();
let requests: string[];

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
  server.use(
    http.get("*/api/my/following/ladder", ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json([team(5), team(6)]);
    }),
  );
});

function client() {
  return createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
}

function queryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

describe("createFollowingLadderController", () => {
  function followingController() {
    const recorded = recordingRequests();
    const navigation = recordingNavigation("/personal/ladder");
    const controller = createFollowingLadderController({
      queryClient: queryClient(),
      client: client(),
      now: () => 1000,
      runRequest: recorded.run,
      navigation,
    });
    return { controller, calls: recorded.calls, urls: navigation.calls };
  }

  it("shows the followed players' teams of the form's filter, then its URL", async () => {
    const { controller, calls, urls } = followingController();

    await controller.showForm(new URLSearchParams(FILTER));

    expect(requests).toEqual([`?${FILTER}`]);
    expect(controller.getState().shown?.teams.map((shown) => shown.id)).toEqual(
      [5, 6],
    );
    expect(calls).toEqual(["begin", "success"]);
    expect(urls).toEqual([`push: /personal/ladder?${CANONICAL_FILTER}`]);
  });

  it("shows the URL's filter unless it's shown; the bare route shows the form only", async () => {
    const { controller, urls } = followingController();

    await controller.showUrl(new URLSearchParams());
    await controller.showUrl(new URLSearchParams(FILTER));
    await controller.showUrl(new URLSearchParams(FILTER));

    expect(requests).toHaveLength(1);
    expect(urls).toEqual([]);
  });

  it("reports invalid URL parameters without a request", async () => {
    const { controller, calls } = followingController();

    await controller.showUrl(
      new URLSearchParams("queue=LOTV_1V1&teamType=ARRANGED"),
    );

    expect(requests).toEqual([]);
    expect(calls).toEqual([
      "begin",
      "error: Invalid parameters: season (missing)",
    ]);
  });

  describe("with an older, slower request", () => {
    const OLDER = FILTER.replace("season=1", "season=2");

    function slowSeason() {
      const gate = createGate();
      server.use(
        http.get("*/api/my/following/ladder", async ({ request }) => {
          const search = new URL(request.url).searchParams;
          if (search.get("season") === "2") await gate.opened;
          return HttpResponse.json([team(5)]);
        }),
      );
      return gate;
    }

    it("keeps the newer teams and URL", async () => {
      const gate = slowSeason();
      const { controller, urls } = followingController();

      const older = controller.showForm(new URLSearchParams(OLDER));
      await controller.showForm(new URLSearchParams(FILTER));
      gate.open();
      await older;

      expect(controller.getState().shown?.filter.season).toBe(1);
      expect(urls).toEqual([`push: /personal/ladder?${CANONICAL_FILTER}`]);
    });

    it("keeps the shown teams and form after returning to their URL", async () => {
      const gate = slowSeason();
      const { controller, urls } = followingController();
      await controller.showUrl(new URLSearchParams(FILTER));

      const older = controller.showForm(new URLSearchParams(OLDER));
      await controller.showUrl(new URLSearchParams(FILTER));
      gate.open();
      await older;

      expect(controller.getState().shown?.filter.season).toBe(1);
      expect(controller.getState().formFilter?.season).toBe(1);
      expect(urls).toEqual([]);
    });
  });

  it.each([FILTER.replace("season=1", "season=2"), "season=x"])(
    "shows no teams if the URL %s fails",
    async (url) => {
      const { controller, calls } = followingController();
      await controller.showUrl(new URLSearchParams(FILTER));
      server.use(
        http.get(
          "*/api/my/following/ladder",
          () => new HttpResponse(null, { status: 500 }),
        ),
      );

      await controller.showUrl(new URLSearchParams(url));

      expect(calls.at(-1)).toMatch(/^error: /);
      expect(controller.getState().shown).toBeNull();
    },
  );
});
