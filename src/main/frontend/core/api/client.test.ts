import { describe, expect, it } from "vitest";
import { createApiClient, unwrap } from "./client";
import { ApiError, ApiVersionChangedError } from "./errors";

const APPLICATION_VERSION = "1.2.3";

interface FakeResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function fakeClient(
  fakeResponse: FakeResponse = {},
  csrfToken: string | null = "csrf-token",
) {
  const requests: Request[] = [];
  const client = createApiClient({
    contextPath: "/sc2",
    applicationVersion: APPLICATION_VERSION,
    getCsrfToken: () => csrfToken ?? undefined,
    fetch: (request) => {
      requests.push(request);
      return Promise.resolve(
        new Response(
          fakeResponse.body === undefined
            ? null
            : JSON.stringify(fakeResponse.body),
          {
            status: fakeResponse.status ?? 200,
            headers: {
              "Content-Type": "application/json",
              ...fakeResponse.headers,
            },
          },
        ),
      );
    },
  });
  return { client, requests };
}

function requestUrl(request: Request | undefined): string {
  if (request === undefined) throw new Error("No request");
  const url = new URL(request.url);
  return url.pathname + url.search;
}

describe("createApiClient", () => {
  it("prefixes the context path and serializes params", async () => {
    const { client, requests } = fakeClient({ body: [] });

    await client.GET("/api/character-teams", {
      params: { query: { characterId: [1, 2], season: [60] } },
    });

    expect(requestUrl(requests[0])).toBe(
      "/sc2/api/character-teams?characterId=1&characterId=2&season=60",
    );
  });

  it.each([
    [{ characterId: [1] }, "/sc2/api/characters?characterId=1&field=id"],
    [{}, "/sc2/api/characters?field=id"],
  ])("replaces the parameter path marker (%j)", async (query, expected) => {
    const { client, requests } = fakeClient({ body: [1] });

    await client.GET("/api/characters?field=id", { params: { query } });

    expect(requestUrl(requests[0])).toBe(expected);
  });

  it("drops bare parameter path conditions, the caller sets them", async () => {
    const { client, requests } = fakeClient({ body: [] });

    await client.GET("/api/characters?query", {
      params: { query: { query: "Serral" } },
    });

    expect(requestUrl(requests[0])).toBe("/sc2/api/characters?query=Serral");
  });

  it("adds the CSRF header to state-changing requests only", async () => {
    const { client, requests } = fakeClient();

    await client.GET("/api/seasons");
    await client.POST("/api/my/discord/unlink");

    expect(requests[0]?.headers.get("X-XSRF-TOKEN")).toBeNull();
    expect(requests[1]?.headers.get("X-XSRF-TOKEN")).toBe("csrf-token");
  });

  it("sends no CSRF header without a token", async () => {
    const { client, requests } = fakeClient({}, null);

    await client.POST("/api/my/discord/unlink");

    expect(requests[0]?.headers.get("X-XSRF-TOKEN")).toBeNull();
  });

  it.each([
    [{ "X-Application-Version": "9.9.9" }, true],
    [{ "X-Application-Version": "9.9.9", "Cache-Control": "max-age=0" }, true],
    [
      { "X-Application-Version": "9.9.9", "Cache-Control": "max-age=3600" },
      false,
    ],
    [{ "X-Application-Version": APPLICATION_VERSION }, false],
    [{}, false],
  ])("version check (%j) fails: %s", async (headers, fails) => {
    const { client } = fakeClient({ body: [], headers });

    const result = client.GET("/api/seasons");

    if (fails) await expect(result).rejects.toThrow(ApiVersionChangedError);
    else await expect(result).resolves.toBeDefined();
  });
});

describe("unwrap", () => {
  it("returns data of allowed statuses", async () => {
    const { client } = fakeClient({ body: [{ battlenetId: 60 }] });

    expect(await unwrap(client.GET("/api/seasons"))).toEqual([
      { battlenetId: 60 },
    ]);
  });

  it("returns null for allowed statuses without data", async () => {
    const { client } = fakeClient({
      status: 404,
      body: { status: 404, type: "about:blank" },
    });

    expect(
      await unwrap(client.GET("/api/seasons"), { allowedStatuses: [200, 404] }),
    ).toBeNull();
  });

  it.each([404, 500, 201])("throws ApiError for status %i", async (status) => {
    const body = { status, type: "about:blank" };
    const { client } = fakeClient({ status, body });

    const error: unknown = await unwrap(client.GET("/api/seasons")).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status,
      body: status < 300 ? undefined : body,
    });
  });
});
