import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import {
  createGate,
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import { createCharacterSearchController } from "./controller";

const CHARACTERS_URL = "*/api/characters";

function nameParams(name: string): URLSearchParams {
  return new URLSearchParams([["name", name]]);
}

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function controller() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  const requests = recordingRequests();
  const navigation = recordingNavigation("/search/players");
  const search = createCharacterSearchController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client,
    runRequest: requests.run,
    navigation,
  });
  return { search, requests: requests.calls, urls: navigation.calls };
}

function recordQueries() {
  const queries: (string | null)[] = [];
  server.use(
    http.get(CHARACTERS_URL, ({ request }) => {
      queries.push(new URL(request.url).searchParams.get("query"));
      return HttpResponse.json([]);
    }),
  );
  return queries;
}

describe("character search controller", () => {
  it("searches the submitted normalized name, then records its URL", async () => {
    const queries = recordQueries();
    const { search, requests, urls } = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.showForm(nameParams(" [clan "));

    expect(queries).toEqual(["[clan]"]);
    expect(search.getState().shown).toEqual({ name: "[clan]", characters: [] });
    expect(notified).toBe(1);
    expect(requests).toEqual(["begin", "success"]);
    expect(urls).toEqual(["push: /search/players?name=%5Bclan%5D"]);
  });

  it("refetches a resubmitted search and replaces its URL", async () => {
    const queries = recordQueries();
    const { search, urls } = controller();

    await search.showForm(nameParams("Serral"));
    await search.showForm(nameParams("Serral"));

    expect(queries).toEqual(["Serral", "Serral"]);
    expect(urls).toEqual([
      "push: /search/players?name=Serral",
      "replace: /search/players?name=Serral",
    ]);
  });

  it("searches the URL's name without recording it, unless it's shown", async () => {
    const queries = recordQueries();
    const { search, urls } = controller();

    await search.showUrl(nameParams("Serral"));
    await search.showUrl(nameParams("Serral"));
    await search.showUrl(new URLSearchParams());

    expect(queries).toEqual(["Serral"]);
    expect(urls).toEqual([]);
    expect(search.getState().shown?.name).toBe("Serral");
  });

  it("reports an invalid name without a request, showing no result", async () => {
    const queries = recordQueries();
    const { search, requests } = controller();
    await search.showUrl(nameParams("Serral"));

    await search.showUrl(new URLSearchParams("name=%20"));

    expect(queries).toEqual(["Serral"]);
    expect(requests.slice(2)).toEqual([
      "begin",
      "error: Invalid parameters: name= ",
    ]);
    expect(search.getState().shown).toBeNull();
  });

  it("reports a failed search and shows nothing", async () => {
    server.use(
      http.get(
        CHARACTERS_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const { search, requests, urls } = controller();

    await search.showForm(nameParams("Serral"));

    expect(search.getState().shown).toBeNull();
    expect(requests).toEqual(["begin", expect.stringMatching(/^error: /)]);
    expect(urls).toEqual([]);
  });

  describe("with an older, slower search", () => {
    function slowSearch() {
      const gate = createGate();
      server.use(
        http.get(CHARACTERS_URL, async ({ request }) => {
          if (new URL(request.url).searchParams.get("query") === "Slow")
            await gate.opened;
          return HttpResponse.json([]);
        }),
      );
      return gate;
    }

    it("keeps the newer result and URL", async () => {
      const gate = slowSearch();
      const { search, urls } = controller();

      const older = search.showForm(nameParams("Slow"));
      await search.showForm(nameParams("Serral"));
      gate.open();
      await older;

      expect(search.getState().shown?.name).toBe("Serral");
      expect(urls).toEqual(["push: /search/players?name=Serral"]);
    });

    it("keeps the shown result after returning to its URL", async () => {
      const gate = slowSearch();
      const { search, urls } = controller();
      await search.showUrl(nameParams("Serral"));

      const older = search.showForm(nameParams("Slow"));
      await search.showUrl(nameParams("Serral"));
      gate.open();
      await older;

      expect(search.getState().shown?.name).toBe("Serral");
      expect(urls).toEqual([]);
    });
  });

  it("shows no result if the URL's search fails, the shown one if a form fails", async () => {
    recordQueries();
    const { search } = controller();
    await search.showUrl(nameParams("Serral"));
    server.use(
      http.get(CHARACTERS_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await search.showForm(nameParams("Maru"));
    expect(search.getState().shown?.name).toBe("Serral");

    await search.showUrl(nameParams("Maru"));
    expect(search.getState().shown).toBeNull();
  });
});
