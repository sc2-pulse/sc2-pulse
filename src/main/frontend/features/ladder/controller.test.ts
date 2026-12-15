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
import type { LadderTeam } from "../../core/queries/teams";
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

const server = setupServer();
let legacyCalls: string[];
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

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  pages = new Map([
    ["", { teams: [1, 2], before: null, after: "p2" }],
    ["after:p2", { teams: [3, 4], before: "p1", after: "p3" }],
    ["before:p1", { teams: [1, 2], before: null, after: "p2" }],
  ]);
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

function ladderController() {
  const showStats = vi.fn((params: URLSearchParams) => {
    legacyCalls.push(`stats: ${params.toString()}`);
    return Promise.resolve();
  });
  const onShown = vi.fn();
  const controller = createLadderController({
    queryClient: queryClient(),
    client: client(),
    now: () => 1000,
    showStats,
    onShown,
  });
  return { controller, showStats, onShown };
}

function teamIds(ladder: ReturnType<typeof ladderController>["controller"]) {
  return ladder.getShown()?.teams.map((shown) => shown.id);
}

describe("createLadderController", () => {
  it("shows a link's page and the stats of its filter, then writes the URL", async () => {
    const { controller, onShown } = ladderController();

    await controller.showUrl(
      new URLSearchParams(
        "season=1&queue=lotv_1v1&teamType=arranged&region=EU&region=US" +
          "&league=MASTER&type=ladder&after=p2&sort=-rating",
      ),
    );

    expect(requests).toEqual([
      "?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=EU&region=US" +
        "&league=MASTER&sort=-rating&after=p2",
    ]);
    expect(teamIds(controller)).toEqual([3, 4]);
    expect(controller.getShown()?.meta).toEqual({
      page: 2,
      pageDiff: 1,
      isLastPage: false,
    });
    expect(controller.getFormFilter()).toEqual({
      season: 1,
      queue: "LOTV_1V1",
      teamType: "ARRANGED",
      regions: ["EU", "US"],
      leagues: ["MASTER"],
    });
    expect(onShown).toHaveBeenCalledWith(controller.getFormFilter());
    expect(legacyCalls).toEqual([
      "BEGIN",
      `stats: ${FILTER}`,
      "SUCCESS",
      `push: ?${FILTER}&type=ladder&after=p2&sort=-rating#ladder-top`,
    ]);
  });

  it("shows the form's first page with the default sort", async () => {
    const { controller } = ladderController();

    await controller.showForm(new URLSearchParams(FILTER));

    expect(requests).toEqual([`?${FILTER}&sort=-rating`]);
    expect(teamIds(controller)).toEqual([1, 2]);
    expect(controller.getShown()?.meta.page).toBe(1);
    expect(legacyCalls).toContain(
      `push: ?${FILTER}&type=ladder&sort=-rating#ladder-top`,
    );
  });

  it("requests all selected regions and leagues, the URL and the stats leave them out", async () => {
    const { controller } = ladderController();
    const all =
      "region=US&region=EU&region=KR&region=CN&league=BRONZE&league=SILVER" +
      "&league=GOLD&league=PLATINUM&league=DIAMOND&league=MASTER" +
      "&league=GRANDMASTER";
    const filter = "season=1&queue=LOTV_1V1&teamType=ARRANGED";

    await controller.showForm(new URLSearchParams(`${filter}&${all}`));

    expect(requests).toEqual([`?${filter}&${all}&sort=-rating`]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      `stats: ${filter}`,
      "SUCCESS",
      `push: ?${filter}&type=ladder&sort=-rating#ladder-top`,
    ]);
  });

  it("moves between pages of the shown filter without the stats", async () => {
    const { controller, showStats } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    showStats.mockClear();
    legacyCalls = [];

    await controller.showPage({ after: "p2" });
    expect(teamIds(controller)).toEqual([3, 4]);
    await controller.showPage({ before: "p1" });

    expect(teamIds(controller)).toEqual([1, 2]);
    expect(controller.getShown()?.meta).toEqual({
      page: 1,
      pageDiff: -1,
      isLastPage: false,
    });
    expect(showStats).not.toHaveBeenCalled();
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      `push: ?${FILTER}&type=ladder&after=p2&sort=-rating#ladder-top`,
      "BEGIN",
      "SUCCESS",
      `push: ?${FILTER}&type=ladder&before=p1&sort=-rating#ladder-top`,
    ]);
  });

  it("keeps the shown page after an empty next page, the next button is disabled", async () => {
    const { controller } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    await controller.showPage({ after: "p2" });
    legacyCalls = [];

    await controller.showPage({ after: "p3" });

    expect(teamIds(controller)).toEqual([3, 4]);
    expect(controller.getShown()?.meta).toEqual({
      page: 3,
      pageDiff: 1,
      isLastPage: true,
    });
    // The shown page's URL.
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      `push: ?${FILTER}&type=ladder&after=p2&sort=-rating#ladder-top`,
    ]);
  });

  it("shows an empty ladder for a filter without teams", async () => {
    const { controller } = ladderController();
    await controller.showForm(new URLSearchParams(FILTER));
    pages.set("", { teams: [], before: null, after: null });

    await controller.showForm(new URLSearchParams(`${FILTER}&league=GOLD`));

    expect(teamIds(controller)).toEqual([]);
    expect(controller.getShown()?.params.filter.leagues).toEqual([
      "MASTER",
      "GOLD",
    ]);
  });

  it("reports invalid parameters without requests", async () => {
    const { controller, showStats } = ladderController();

    await controller.showUrl(
      new URLSearchParams(`${FILTER}&type=ladder&sort=wins`),
    );

    expect(requests).toEqual([]);
    expect(showStats).not.toHaveBeenCalled();
    expect(controller.getFormFilter()).toBeNull();
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: sort=wins",
    ]);
  });
});

describe("createFollowingLadderController", () => {
  it("shows the followed players' teams of the form's filter and writes the URL", async () => {
    const controller = createFollowingLadderController(
      queryClient(),
      client(),
      () => 1000,
    );

    await controller.showForm(new URLSearchParams(FILTER));

    expect(requests).toEqual([`?${FILTER}`]);
    expect(controller.getShown()?.teams.map((shown) => shown.id)).toEqual([
      5, 6,
    ]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      `push: ?${FILTER}&type=following-ladder#personal-following`,
    ]);
  });

  it("reports invalid link parameters without a request", async () => {
    const controller = createFollowingLadderController(
      queryClient(),
      client(),
      () => 1000,
    );

    await controller.showUrl(
      new URLSearchParams("queue=LOTV_1V1&teamType=ARRANGED"),
    );

    expect(requests).toEqual([]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: season (missing)",
    ]);
  });
});
