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
import {
  createGate,
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import { createClanSearchController } from "./controller";
import { DEFAULT_CLAN_SORT, type ClanSearchParams } from "./model";

const CLANS_URL = "*/api/clans";
const EMPTY_FORM =
  "activeMembersMin=&activeMembersMax=&avgRatingMin=&avgRatingMax=" +
  "&gamesPerActiveMemberPerDayMin=&gamesPerActiveMemberPerDayMax=" +
  "&region=&tagOrName=";
const CLAN: Clan = { id: 1, tag: "AURA", region: "EU", activeMembers: 10 };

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
  const recorded = recordingRequests();
  const navigation = recordingNavigation("/search/clans");
  calls = recorded.calls;
  urls = navigation.calls;
  return createClanSearchController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client,
    runRequest: recorded.run,
    navigation,
  });
}

function params(
  formParams: string,
  cursor: Cursor | null = null,
): ClanSearchParams {
  return { formParams, sort: DEFAULT_CLAN_SORT, cursor };
}

describe("clan search controller", () => {
  it("searches by the filled filters, shows the page, then records its URL", async () => {
    servePages({ "": { navigation: { after: "next" }, result: [CLAN] } });
    const search = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.show(params(EMPTY_FORM));

    expect(requests).toEqual(["?sort=-activeMembers"]);
    expect(search.getState().shown).toEqual({
      params: params(EMPTY_FORM),
      clans: [CLAN],
      pages: {
        navigation: { after: "next" },
        meta: { page: 1, pageDiff: 1, isLastPage: false },
      },
    });
    expect(notified).toBe(1);
    expect(calls).toEqual(["begin", "success"]);
    expect(urls).toEqual(["push: /search/clans"]);
  });

  it("searches by the trimmed tag or name, without pages", async () => {
    servePages({});
    const search = controller();

    await search.show(params("tagOrName=+AURA+"));

    expect(requests).toEqual(["?query=AURA"]);
    expect(search.getState().shown?.clans).toEqual([CLAN]);
    expect(search.getState().shown?.pages).toBeNull();
  });

  it("keeps the current page and disables the next buttons after an empty page", async () => {
    servePages({
      "": { navigation: { after: "next" }, result: [CLAN] },
      next: { navigation: {}, result: [] },
    });
    const search = controller();
    await search.show(params(EMPTY_FORM));

    await search.show(
      params(EMPTY_FORM, new Cursor("next", NAVIGATION_DIRECTION.FORWARD)),
    );

    expect(search.getState().shown).toEqual({
      params: params(EMPTY_FORM),
      clans: [CLAN],
      pages: {
        navigation: { after: "next" },
        meta: { page: 3, pageDiff: 1, isLastPage: true },
      },
    });
    // The shown search's URL, replaced like legacy history skipped it.
    expect(urls).toEqual(["push: /search/clans", "replace: /search/clans"]);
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

    expect(search.getState().shown?.params.formParams).toBe("region=KR");
    expect(search.getState().shown?.clans).toEqual([]);
  });

  it("searches the URL unless it's shown; the bare route shows the form only", async () => {
    servePages({ "": { navigation: { after: "next" }, result: [CLAN] } });
    const search = controller();

    await search.showUrl(new URLSearchParams());
    await search.showUrl(new URLSearchParams("sort=-activeMembers"));
    await search.showUrl(new URLSearchParams("sort=-activeMembers&other=1"));

    expect(requests).toEqual(["?sort=-activeMembers"]);
    expect(urls).toEqual([]);
  });

  it("reports invalid URL parameters without a request, showing no result", async () => {
    servePages({ "": { navigation: { after: "next" }, result: [CLAN] } });
    const search = controller();
    await search.show(params(EMPTY_FORM));
    requests = [];

    await search.showUrl(new URLSearchParams("region=XX&sort=-activeMembers"));

    expect(requests).toEqual([]);
    expect(calls.slice(2)).toEqual([
      "begin",
      "error: Invalid parameters: region=XX",
    ]);
    expect(search.getState().shown).toBeNull();
  });

  it("reports a failed search and shows nothing", async () => {
    server.use(
      http.get(
        CLANS_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const search = controller();

    await search.show(params(EMPTY_FORM));

    expect(search.getState().shown).toBeNull();
    expect(calls).toEqual(["begin", expect.stringMatching(/^error: /)]);
    expect(urls).toEqual([]);
  });

  describe("with an older, slower search", () => {
    function slowKorea() {
      const gate = createGate();
      server.use(
        http.get(CLANS_URL, async ({ request }) => {
          if (new URL(request.url).searchParams.get("region") === "KR")
            await gate.opened;
          return HttpResponse.json({ navigation: {}, result: [CLAN] });
        }),
      );
      return gate;
    }

    it("keeps the newer result and URL", async () => {
      const gate = slowKorea();
      const search = controller();

      const older = search.show(params("region=KR"));
      await search.show(params("region=EU"));
      gate.open();
      await older;

      expect(search.getState().shown?.params.formParams).toBe("region=EU");
      expect(urls).toHaveLength(1);
      expect(urls[0]).toContain("region=EU");
    });

    it("keeps the shown result after returning to its URL", async () => {
      const gate = slowKorea();
      const search = controller();
      const shownUrl = new URLSearchParams("region=EU&sort=-activeMembers");
      await search.showUrl(shownUrl);
      const shown = search.getState().shown;

      const older = search.show(params("region=KR"));
      await search.showUrl(shownUrl);
      gate.open();
      await older;

      expect(search.getState().shown).toBe(shown);
      expect(urls).toEqual([]);
    });
  });

  it("shows no result if the URL's search fails, the shown one if a form fails", async () => {
    servePages({ "": { navigation: {}, result: [CLAN] } });
    const search = controller();
    await search.show(params(EMPTY_FORM));
    server.use(
      http.get(CLANS_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await search.show(params("region=KR"));
    expect(search.getState().shown?.params.formParams).toBe(EMPTY_FORM);

    await search.showUrl(new URLSearchParams("region=KR&sort=-activeMembers"));
    expect(search.getState().shown).toBeNull();
  });
});
