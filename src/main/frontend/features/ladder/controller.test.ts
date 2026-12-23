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
  vi,
} from "vitest";
import { createApiClient } from "../../core/api/client";
import type { LadderFilter } from "../../core/queries/stats";
import type { LadderTeam } from "../../core/queries/teams";
import {
  createGate,
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import {
  createFollowingLadderController,
  createLadderController,
} from "./controller";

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

interface Page {
  readonly teams: readonly number[];
  readonly before: string | null;
  readonly after: string | null;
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
/** Ladder pages by cursor ("" for the first one, "after:x", "before:x"). */
let pages: Map<string, Page>;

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
  pages = new Map([
    ["", { teams: [1, 2], before: null, after: "p2" }],
    ["after:p2", { teams: [3, 4], before: "p1", after: "p3" }],
    ["before:p1", { teams: [1, 2], before: null, after: "p2" }],
  ]);
  server.use(
    http.get("*/api/teams", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url.search);
      const search = url.searchParams;
      const before = search.get("before");
      const after = search.get("after");
      let key = "";
      if (before !== null) key = `before:${before}`;
      else if (after !== null) key = `after:${after}`;
      const page = pages.get(key);
      return HttpResponse.json({
        result: (page?.teams ?? []).map(team),
        navigation: {
          before: page?.before ?? null,
          after: page?.after ?? null,
        },
      });
    }),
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

function ladderController(path = "/") {
  const recorded = recordingRequests();
  const navigation = recordingNavigation(path);
  const showStats = vi.fn((filter: LadderFilter) => {
    recorded.calls.push(`stats: ${String(filter.season)}`);
    return Promise.resolve();
  });
  const controller = createLadderController({
    queryClient: queryClient(),
    client: client(),
    now: () => 1000,
    runRequest: recorded.run,
    navigation,
    showStats,
  });
  return {
    controller,
    showStats,
    calls: recorded.calls,
    urls: navigation.calls,
  };
}

function teamIds(ladder: ReturnType<typeof ladderController>["controller"]) {
  return ladder.getState().shown?.teams.map((shown) => shown.id);
}

describe("createLadderController", () => {
  it("shows a URL's page and the stats of its filter, without a history entry", async () => {
    const { controller, calls, urls } = ladderController("/ladder");

    await controller.showUrl(
      new URLSearchParams(
        "season=1&queue=lotv_1v1&teamType=arranged&region=EU&region=US" +
          "&league=MASTER&after=p2&sort=-rating",
      ),
    );

    expect(requests).toEqual([
      "?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=EU&region=US" +
        "&league=MASTER&sort=-rating&after=p2",
    ]);
    expect(teamIds(controller)).toEqual([3, 4]);
    expect(controller.getState().shown?.meta).toEqual({
      page: 2,
      pageDiff: 1,
      isLastPage: false,
    });
    expect(controller.getState().formFilter).toEqual({
      season: 1,
      queue: "LOTV_1V1",
      teamType: "ARRANGED",
      regions: ["EU", "US"],
      leagues: ["MASTER"],
    });
    expect(calls).toEqual(["begin", "stats: 1", "success"]);
    expect(urls).toEqual([]);
  });

  it("shows the form only on the bare route, an error for a lone cursor", async () => {
    const { controller, calls, urls } = ladderController("/ladder");

    await controller.showUrl(new URLSearchParams());
    await controller.showUrl(new URLSearchParams("utm_source=x"));

    expect(requests).toEqual([]);
    expect(calls).toEqual([]);
    expect(controller.getState().shown).toBeNull();

    await controller.showUrl(new URLSearchParams("after=p2"));

    expect(requests).toEqual([]);
    expect(calls).toEqual([
      "begin",
      "error: Invalid parameters: season (missing), queue (missing), teamType (missing)",
    ]);
    expect(urls).toEqual([]);
  });

  it("doesn't reload the shown page's URL, in any spelling", async () => {
    const { controller, showStats } = ladderController("/ladder");

    await controller.showUrl(new URLSearchParams(`${FILTER}&after=p2`));
    await controller.showUrl(
      new URLSearchParams(
        `queue=lotv_1v1&${FILTER.replace("queue=LOTV_1V1&", "")}` +
          "&after=p2&sort=-rating",
      ),
    );

    expect(requests).toHaveLength(1);
    expect(showStats).toHaveBeenCalledOnce();
  });

  it("shows the form's first page, then the ladder URL without the default sort", async () => {
    const { controller, urls } = ladderController("/");

    await controller.showForm(new URLSearchParams(FILTER));
    await controller.showForm(new URLSearchParams(FILTER));

    expect(requests).toEqual([
      `?${FILTER}&sort=-rating`,
      `?${FILTER}&sort=-rating`,
    ]);
    expect(teamIds(controller)).toEqual([1, 2]);
    expect(controller.getState().shown?.meta.page).toBe(1);
    expect(urls).toEqual([
      `push: /ladder?${CANONICAL_FILTER}`,
      `replace: /ladder?${CANONICAL_FILTER}`,
    ]);
  });

  it("keeps a stats tab when the form is submitted there, with the filter only", async () => {
    const { controller, urls } = ladderController("/ladder/race");

    await controller.showForm(new URLSearchParams(FILTER));

    expect(urls).toEqual([`push: /ladder/race?${CANONICAL_FILTER}`]);
  });

  it("requests all selected regions and leagues, the URL leaves them out", async () => {
    const { controller, calls, urls } = ladderController();
    const all =
      "region=US&region=EU&region=KR&region=CN&league=BRONZE&league=SILVER" +
      "&league=GOLD&league=PLATINUM&league=DIAMOND&league=MASTER" +
      "&league=GRANDMASTER";
    const filter = "season=1&queue=LOTV_1V1&teamType=ARRANGED";

    await controller.showForm(new URLSearchParams(`${filter}&${all}`));

    expect(requests).toEqual([`?${filter}&${all}&sort=-rating`]);
    expect(calls).toEqual(["begin", "stats: 1", "success"]);
    expect(urls).toEqual([`push: /ladder?${filter}`]);
  });

  it("shows a stats tab's filter, keeping the shown page of the same filter", async () => {
    const { controller, showStats } = ladderController("/ladder/race");

    await controller.showFilterUrl(new URLSearchParams(FILTER));
    expect(teamIds(controller)).toEqual([1, 2]);
    await controller.showPage({ after: "p2" });
    showStats.mockClear();
    await controller.showFilterUrl(new URLSearchParams(FILTER));
    await controller.showFilterUrl(new URLSearchParams());

    expect(teamIds(controller)).toEqual([3, 4]);
    expect(showStats).not.toHaveBeenCalled();
    expect(requests).toHaveLength(2);
  });

  it("moves between pages of the shown filter without the stats, recording each page", async () => {
    const { controller, showStats, urls } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    showStats.mockClear();

    await controller.showPage({ after: "p2" });
    expect(teamIds(controller)).toEqual([3, 4]);
    await controller.showPage({ before: "p1" });

    expect(teamIds(controller)).toEqual([1, 2]);
    expect(controller.getState().shown?.meta).toEqual({
      page: 1,
      pageDiff: -1,
      isLastPage: false,
    });
    expect(showStats).not.toHaveBeenCalled();
    expect(urls).toEqual([
      `push: /ladder?${CANONICAL_FILTER}`,
      `push: /ladder?${CANONICAL_FILTER}&after=p2`,
      `push: /ladder?${CANONICAL_FILTER}&before=p1`,
    ]);
  });

  it("keeps the shown page after an empty next page, the next button is disabled", async () => {
    const { controller, urls } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    await controller.showPage({ after: "p2" });

    await controller.showPage({ after: "p3" });

    expect(teamIds(controller)).toEqual([3, 4]);
    expect(controller.getState().shown?.meta).toEqual({
      page: 3,
      pageDiff: 1,
      isLastPage: true,
    });
    // The shown page's URL.
    expect(urls.at(-1)).toBe(`replace: /ladder?${CANONICAL_FILTER}&after=p2`);
  });

  it("shows an empty ladder for a filter without teams", async () => {
    const { controller } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    pages.set("", { teams: [], before: null, after: null });

    await controller.showForm(new URLSearchParams(`${FILTER}&league=GOLD`));

    expect(teamIds(controller)).toEqual([]);
    expect(controller.getState().shown?.params.filter.leagues).toEqual([
      "MASTER",
      "GOLD",
    ]);
  });

  it.each([
    [`${FILTER}&sort=wins`, "Invalid parameters: sort=wins"],
    [
      "sort=rating",
      "Invalid parameters: season (missing), queue (missing), " +
        "teamType (missing)",
    ],
  ])("reports invalid URL %s without requests", async (search, message) => {
    const { controller, showStats, calls } = ladderController("/ladder");

    await controller.showUrl(new URLSearchParams(search));

    expect(requests).toEqual([]);
    expect(showStats).not.toHaveBeenCalled();
    expect(controller.getState().formFilter).toBeNull();
    expect(calls).toEqual(["begin", `error: ${message}`]);
  });

  describe("with an older, slower request", () => {
    const OLDER = FILTER.replace("season=1", "season=2");

    function slowSeason() {
      const gate = createGate();
      server.use(
        http.get("*/api/teams", async ({ request }) => {
          const search = new URL(request.url).searchParams;
          if (search.get("season") === "2") await gate.opened;
          return HttpResponse.json({
            result: [team(1)],
            navigation: { before: null, after: null },
          });
        }),
      );
      return gate;
    }

    it("keeps the newer page and URL", async () => {
      const gate = slowSeason();
      const { controller, urls } = ladderController();

      const older = controller.showForm(new URLSearchParams(OLDER));
      await controller.showForm(new URLSearchParams(FILTER));
      gate.open();
      await older;

      expect(controller.getState().shown?.params.filter.season).toBe(1);
      expect(urls).toEqual([`push: /ladder?${CANONICAL_FILTER}`]);
    });

    it.each(["showUrl", "showFilterUrl"] as const)(
      "keeps the shown page, its stats and form after returning to it (%s)",
      async (show) => {
        const gate = slowSeason();
        const { controller, showStats, urls } = ladderController("/ladder");
        await controller[show](new URLSearchParams(FILTER));

        const older = controller.showForm(new URLSearchParams(OLDER));
        await controller[show](new URLSearchParams(FILTER));
        gate.open();
        await older;

        expect(controller.getState().shown?.params.filter.season).toBe(1);
        expect(controller.getState().formFilter?.season).toBe(1);
        // The stats drop older filters too, so the last call is shown.
        expect(showStats.mock.lastCall?.[0].season).toBe(1);
        expect(urls).toEqual([]);
      },
    );

    it("keeps a newer page of the shown ladder and its stats", async () => {
      const gate = slowSeason();
      const { controller, showStats, urls } = ladderController("/ladder");
      await controller.showUrl(new URLSearchParams(FILTER));

      const older = controller.showForm(new URLSearchParams(OLDER));
      await controller.showPage({ after: "p2" });
      gate.open();
      await older;

      expect(controller.getState().shown?.params.filter.season).toBe(1);
      expect(showStats.mock.lastCall?.[0].season).toBe(1);
      expect(urls).toEqual([`push: /ladder?${CANONICAL_FILTER}&after=p2`]);
    });

    it.each([
      ["shows", "a newer page of the filter", FILTER, "error: stats failed"],
      ["drops", "a newer filter", OLDER, "success"],
    ])("%s failed stats after %s", async (_, __, newer, lastCall) => {
      const { controller, showStats, calls } = ladderController("/ladder");
      const gate = createGate();
      showStats.mockImplementationOnce(async () => {
        await gate.opened;
        throw new Error("stats failed");
      });

      const older = controller.showUrl(new URLSearchParams(FILTER));
      await expect.poll(() => controller.getState().shown).not.toBeNull();
      await (newer === FILTER
        ? controller.showPage({ after: "p2" })
        : controller.showForm(new URLSearchParams(newer)));
      gate.open();
      await older;

      expect(calls.at(-1)).toBe(lastCall);
    });
  });

  describe("with a failed URL", () => {
    const FAILED = FILTER.replace("season=1", "season=2");

    it.each([
      ["showUrl", FAILED],
      ["showUrl", `${FILTER}&sort=wins`],
      ["showFilterUrl", FAILED],
      ["showFilterUrl", "season=x"],
    ] as const)("shows no page (%s, %s)", async (show, url) => {
      const { controller, calls } = ladderController("/ladder");
      await controller.showUrl(new URLSearchParams(FILTER));
      server.use(
        http.get("*/api/teams", () => new HttpResponse(null, { status: 500 })),
      );

      await controller[show](new URLSearchParams(url));

      expect(calls.at(-1)).toMatch(/^error: /);
      expect(controller.getState().shown).toBeNull();
    });

    it("shows its page if only the stats fail", async () => {
      const { controller, showStats, calls } = ladderController("/ladder");
      await controller.showUrl(new URLSearchParams(FILTER));
      showStats.mockImplementation(async () => {
        await expect
          .poll(() => controller.getState().shown?.params.filter.season)
          .toBe(2);
        throw new Error("stats failed");
      });

      await controller.showUrl(new URLSearchParams(FAILED));

      expect(calls.at(-1)).toBe("error: stats failed");
      expect(controller.getState().shown?.params.filter.season).toBe(2);
    });

    it("keeps the shown page if a form fails", async () => {
      const { controller } = ladderController("/ladder");
      await controller.showUrl(new URLSearchParams(FILTER));
      server.use(
        http.get("*/api/teams", () => new HttpResponse(null, { status: 500 })),
      );

      await controller.showForm(new URLSearchParams(FAILED));

      expect(controller.getState().shown?.params.filter.season).toBe(1);
    });
  });
});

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
