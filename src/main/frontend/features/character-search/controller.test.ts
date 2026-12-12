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
import { createCharacterSearchController } from "./controller";

const CHARACTERS_URL = "*/api/characters";

function nameParams(name: string): URLSearchParams {
  return new URLSearchParams([["name", name]]);
}

const server = setupServer();
let legacyCalls: string[];
let legacySession: { isHistorical: boolean; currentSearchParams: string };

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
  legacySession = { isHistorical: false, currentSearchParams: "" };
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(
    globalThis,
    "Session",
    Object.assign(legacySession, {
      setGeneratingStatus: (status: string) => legacyCalls.push(status),
      onPersonalException: (error: Error) =>
        legacyCalls.push(`error: ${error.message}`),
      updateApplicationVersion: () => legacyCalls.push("version"),
    }),
  );
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
    updateActiveTabs: () => legacyCalls.push("tabs"),
  });
});

function controller() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  return createCharacterSearchController(
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    client,
  );
}

describe("character search controller", () => {
  it("searches the normalized name, shows it and records it in legacy history", async () => {
    const queries: (string | null)[] = [];
    server.use(
      http.get(CHARACTERS_URL, ({ request }) => {
        queries.push(new URL(request.url).searchParams.get("query"));
        return HttpResponse.json([]);
      }),
    );
    const search = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.showParams(nameParams(" [clan "));

    expect(queries).toEqual(["[clan]"]);
    expect(search.getShown()).toEqual({ name: "[clan]", characters: [] });
    expect(notified).toBe(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "push: ?type=search&name=%5Bclan%5D#search",
      "tabs",
    ]);
    expect(legacySession.currentSearchParams).toBe(
      "type=search&name=%5Bclan%5D",
    );
  });

  it("reports an invalid name like a failed request, without a request", async () => {
    let requests = 0;
    server.use(
      http.get(CHARACTERS_URL, () => {
        requests++;
        return HttpResponse.json([]);
      }),
    );
    const search = controller();
    await search.showParams(nameParams("Serral"));
    legacyCalls = [];

    await search.showParams(new URLSearchParams("type=search&name=%20"));

    expect(requests).toBe(1);
    expect(legacyCalls).toEqual(["BEGIN", "error: Invalid parameters: name= "]);
    expect(search.getShown()?.name).toBe("Serral");
  });

  it("shows errors in the legacy error dialog and shows nothing", async () => {
    server.use(
      http.get(
        CHARACTERS_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const search = controller();

    await search.showParams(nameParams("Serral"));

    expect(search.getShown()).toBeNull();
    expect(legacyCalls).toEqual(["BEGIN", expect.stringMatching(/^error: /)]);
  });
});
