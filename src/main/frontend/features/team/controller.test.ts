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
import { createTeamSearchController } from "./controller";

const TEAMS_URL = "*/api/teams";
const LOADED_AT = 1_000_000;
const TEAM: LadderTeam = {
  id: 1,
  rating: 1250,
  wins: 30,
  losses: 20,
  ties: 0,
  divisionId: 1,
  league: { type: 0, queueType: 201, teamType: 0 },
  legacyId: "1.1.1",
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
};

const server = setupServer();
let calls: string[];
let urls: string[];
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
    http.get(TEAMS_URL, ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json([TEAM]);
    }),
  );
});

function controller() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  const recorded = recordingRequests();
  const navigation = recordingNavigation("/search/teams");
  calls = recorded.calls;
  urls = navigation.calls;
  return createTeamSearchController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client,
    now: () => LOADED_AT,
    runRequest: recorded.run,
    navigation,
  });
}

describe("team search controller", () => {
  it("searches recent teams by the form's fuzzy filters, then records its URL", async () => {
    const search = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.showForm(
      new URLSearchParams(
        "queue=LOTV_1V1&league=BRONZE&race=ZERG&region=&rating=1250&wins=",
      ),
    );

    expect(requests).toEqual([
      "?queue=LOTV_1V1&league=BRONZE&race=ZERG&ratingMin=1200&ratingMax=1300" +
        "&recent=true",
    ]);
    expect(search.getState().shown).toEqual({
      params: {
        queue: "LOTV_1V1",
        league: "BRONZE",
        race: "ZERG",
        region: null,
        ratingMin: 1200,
        ratingMax: 1300,
        winsMin: null,
        winsMax: null,
      },
      teams: [TEAM],
      loadedAt: LOADED_AT,
    });
    expect(notified).toBe(1);
    expect(calls).toEqual(["begin", "success"]);
    expect(urls).toEqual([
      "push: /search/teams?queue=LOTV_1V1&league=BRONZE&race=ZERG" +
        "&ratingMin=1200&ratingMax=1300",
    ]);
  });

  it("searches the URL's filters unless they're shown; the bare route shows the form only", async () => {
    const search = controller();
    const url =
      "queue=LOTV_2V2&league=GOLD&region=US&winsMin=1&winsMax=3&recent=true";

    await search.showUrl(new URLSearchParams());
    await search.showUrl(new URLSearchParams(url));
    await search.showUrl(new URLSearchParams(url));

    expect(requests).toEqual([
      "?queue=LOTV_2V2&league=GOLD&region=US&winsMin=1&winsMax=3&recent=true",
    ]);
    expect(urls).toEqual([]);
  });

  it.each([
    [
      "link",
      (search: ReturnType<typeof controller>) =>
        search.showUrl(new URLSearchParams("queue=LOTV_1V1&league=WOOD")),
      "error: Invalid parameters: league=WOOD",
      false,
    ],
    [
      "form",
      (search: ReturnType<typeof controller>) =>
        search.showForm(
          new URLSearchParams("queue=LOTV_1V1&league=BRONZE&rating=1e5"),
        ),
      "error: Invalid parameters: rating=1e5",
      true,
    ],
  ])(
    "reports an invalid %s without a request, only a form keeps the shown search",
    async (_, show, error, isKept) => {
      const search = controller();
      await search.showForm(
        new URLSearchParams("queue=LOTV_1V1&league=BRONZE"),
      );
      const shown = search.getState().shown;
      requests = [];
      calls.length = 0;

      await show(search);

      expect(requests).toEqual([]);
      expect(search.getState().shown).toBe(isKept ? shown : null);
      expect(calls).toEqual(["begin", error]);
    },
  );

  it("reports failed requests", async () => {
    server.use(
      http.get(TEAMS_URL, () => new HttpResponse(null, { status: 500 })),
    );
    const search = controller();

    await search.showForm(new URLSearchParams("queue=LOTV_1V1&league=BRONZE"));

    expect(search.getState().shown).toBeNull();
    expect(calls).toEqual(["begin", expect.stringMatching(/^error: /)]);
    expect(urls).toEqual([]);
  });

  describe("with an older, slower search", () => {
    const SLOW = new URLSearchParams("queue=LOTV_1V1&league=GOLD");
    const NEWER = new URLSearchParams("queue=LOTV_1V1&league=BRONZE");

    function slowGold() {
      const gate = createGate();
      server.use(
        http.get(TEAMS_URL, async ({ request }) => {
          if (new URL(request.url).searchParams.get("league") === "GOLD")
            await gate.opened;
          return HttpResponse.json([TEAM]);
        }),
      );
      return gate;
    }

    it("keeps the newer result and URL", async () => {
      const gate = slowGold();
      const search = controller();

      const older = search.showForm(SLOW);
      await search.showForm(NEWER);
      gate.open();
      await older;

      expect(search.getState().shown?.params.league).toBe("BRONZE");
      expect(urls).toEqual([
        "push: /search/teams?queue=LOTV_1V1&league=BRONZE",
      ]);
    });

    it("keeps the shown result after returning to its URL", async () => {
      const gate = slowGold();
      const search = controller();
      await search.showUrl(NEWER);

      const older = search.showForm(SLOW);
      await search.showUrl(NEWER);
      gate.open();
      await older;

      expect(search.getState().shown?.params.league).toBe("BRONZE");
      expect(urls).toEqual([]);
    });
  });

  it("shows no result if the URL's search fails", async () => {
    const search = controller();
    await search.showUrl(new URLSearchParams("queue=LOTV_1V1&league=BRONZE"));
    server.use(
      http.get(TEAMS_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await search.showUrl(new URLSearchParams("queue=LOTV_1V1&league=GOLD"));

    expect(search.getState().shown).toBeNull();
  });
});
