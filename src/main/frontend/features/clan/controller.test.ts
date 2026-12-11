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
import { Cursor } from "../../core/domain/cursor";
import { NAVIGATION_DIRECTION } from "../../core/domain/enums";
import type { Clan } from "../../core/queries/clans";
import { createClanSearchController } from "./controller";
import { DEFAULT_CLAN_SORT, type ClanSearchParams } from "./model";

const CLANS_URL = "*/api/clans";
const EMPTY_FORM =
  "activeMembersMin=&activeMembersMax=&avgRatingMin=&avgRatingMax=" +
  "&gamesPerActiveMemberPerDayMin=&gamesPerActiveMemberPerDayMax=" +
  "&region=&tagOrName=";
const CLAN: Clan = { id: 1, tag: "AURA", region: "EU", activeMembers: 10 };

const server = setupServer();
let legacyCalls: string[];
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

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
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
});

/** Answers with the pages by `after` token; the first page has no token. */
function servePages(pages: Readonly<Record<string, object>>) {
  server.use(
    http.get(CLANS_URL, ({ request }) => {
      const url = new URL(request.url);
      requests.push(url.search);
      if (url.searchParams.has("query")) return HttpResponse.json([CLAN]);
      return HttpResponse.json(pages[url.searchParams.get("after") ?? ""]);
    }),
  );
}

function controller() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  return createClanSearchController(
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    client,
  );
}

function params(
  formParams: string,
  cursor: Cursor | null = null,
): ClanSearchParams {
  return { formParams, sort: DEFAULT_CLAN_SORT, cursor };
}

describe("clan search controller", () => {
  it("searches by the filled filters, shows the page and records the search in legacy history", async () => {
    servePages({ "": { navigation: { after: "next" }, result: [CLAN] } });
    const search = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.show(params(EMPTY_FORM));

    expect(requests).toEqual(["?sort=-activeMembers"]);
    expect(search.getShown()).toEqual({
      params: params(EMPTY_FORM),
      clans: [CLAN],
      pages: {
        navigation: { after: "next" },
        meta: { page: 1, pageDiff: 1, isLastPage: false },
      },
    });
    expect(notified).toBe(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      `push: ?${EMPTY_FORM}&type=clan-search&sort=-activeMembers#search-clan`,
    ]);
  });

  it("searches by the trimmed tag or name, without pages", async () => {
    servePages({});
    const search = controller();

    await search.show(params("tagOrName=+AURA+"));

    expect(requests).toEqual(["?query=AURA"]);
    expect(search.getShown()?.clans).toEqual([CLAN]);
    expect(search.getShown()?.pages).toBeNull();
  });

  it("keeps the current page and disables the next buttons after an empty page", async () => {
    servePages({
      "": { navigation: { after: "next" }, result: [CLAN] },
      next: { navigation: {}, result: [] },
    });
    const search = controller();
    await search.show(params(EMPTY_FORM));
    legacyCalls = [];

    await search.show(
      params(EMPTY_FORM, new Cursor("next", NAVIGATION_DIRECTION.FORWARD)),
    );

    expect(search.getShown()).toEqual({
      params: params(EMPTY_FORM),
      clans: [CLAN],
      pages: {
        navigation: { after: "next" },
        meta: { page: 3, pageDiff: 1, isLastPage: true },
      },
    });
    // The shown search's URL; legacy history skips the repeated entry.
    expect(legacyCalls).toContain(
      `push: ?${EMPTY_FORM}&type=clan-search&sort=-activeMembers#search-clan`,
    );
  });

  it("replaces the shown clans with an empty result of a new search", async () => {
    server.use(
      http.get(CLANS_URL, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.has("region")
            ? { navigation: {}, result: [] }
            : { navigation: { after: "next" }, result: [CLAN] },
        ),
      ),
    );
    const search = controller();
    await search.show(params(EMPTY_FORM));

    await search.show(params("region=KR"));

    expect(search.getShown()?.params.formParams).toBe("region=KR");
    expect(search.getShown()?.clans).toEqual([]);
  });

  it("reports invalid link parameters like failed requests, without a request", async () => {
    servePages({ "": { navigation: { after: "next" }, result: [CLAN] } });
    const search = controller();
    await search.show(params(EMPTY_FORM));
    legacyCalls = [];
    requests = [];

    await search.showUrl(
      new URLSearchParams("type=clan-search&region=XX&sort=-activeMembers"),
    );

    expect(requests).toEqual([]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: region=XX",
    ]);
    expect(search.getShown()?.params.formParams).toBe(EMPTY_FORM);
  });

  it("shows errors in the legacy error dialog and shows nothing", async () => {
    server.use(
      http.get(
        CLANS_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const search = controller();

    await search.show(params(EMPTY_FORM));

    expect(search.getShown()).toBeNull();
    expect(legacyCalls).toEqual(["BEGIN", expect.stringMatching(/^error: /)]);
  });
});
