import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import type { Clan } from "../../core/queries/clans";
import { clanSearchRedirect, clanSearchUrlQuery } from "./urlQuery";

const CLAN: Clan = { id: 1, tag: "AURA", region: "EU", activeMembers: 10 };
const PAGE = { navigation: { after: "next" }, result: [CLAN] };
const EMPTY_PAGE = { navigation: {}, result: [] };

/** Loads the URL's search; the API answers with `body`. */
async function load(search: string, body: unknown) {
  const requests: string[] = [];
  const client = createApiClient({
    contextPath: "https://localhost",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => {
      requests.push(new URL(request.url).search);
      return Promise.resolve(Response.json(body));
    },
  });
  const query = clanSearchUrlQuery(client, new URLSearchParams(search));
  return { requests, key: query.queryKey, result: await query.queryFn() };
}

describe("clanSearchUrlQuery", () => {
  it("searches all clans in the default order on the bare route", async () => {
    const { requests, result } = await load("", PAGE);

    expect(requests).toEqual(["?sort=-activeMembers"]);
    expect(result.clans).toEqual([CLAN]);
    expect(result.pages).toEqual({
      navigation: { after: "next" },
      meta: { page: 1, pageDiff: 1, isLastPage: false },
    });
  });

  it("searches by the trimmed tag or name, without pages", async () => {
    const { requests, result } = await load("tagOrName=+AURA+", [CLAN]);

    expect(requests).toEqual(["?query=AURA"]);
    expect(result.clans).toEqual([CLAN]);
    expect(result.pages).toBeNull();
  });

  it("has the same key for spellings of the same search", async () => {
    const { key } = await load("region=EU&avgRatingMin=05&utm=1", PAGE);
    const { key: canonical } = await load(
      "avgRatingMin=5&region=EU&sort=-activeMembers",
      PAGE,
    );

    expect(key).toEqual(canonical);
  });

  it("rejects invalid parameters", async () => {
    await expect(load("region=XX", PAGE)).rejects.toThrow(
      "Invalid parameters: region=XX",
    );
  });
});

describe("clanSearchRedirect", () => {
  const redirect = async (search: string, body: unknown) =>
    clanSearchRedirect((await load(search, body)).result)?.toString() ?? null;

  it.each([
    ["region=EU&before=a&sort=-members", "region=EU&sort=-members"],
    ["before=a", ""],
  ])(
    "shows the first page instead of the empty page %s",
    async (url, first) => {
      expect(await redirect(url, EMPTY_PAGE)).toBe(first);
    },
  );

  it.each([
    ["a page before", "before=a", PAGE],
    ["the end of the list", "after=a", EMPTY_PAGE],
    ["a search without clans", "region=EU", EMPTY_PAGE],
  ])("keeps %s", async (_, url, body) => {
    expect(await redirect(url, body)).toBeNull();
  });
});
