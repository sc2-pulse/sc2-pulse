import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createApiClient } from "../../core/api/client";
import {
  createGate,
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import { createOnlineController } from "./controller";
import { exclusiveEnd } from "./model";

const SEASON_STATE_URL = "*/api/season/state/:to/:period";
const PARAMS = { to: 1578009600000, period: "WEEK" } as const;
const URL_PARAMS = new URLSearchParams("to=1578009600000&period=WEEK");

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
  const navigation = recordingNavigation("/stats/online");
  const online = createOnlineController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client,
    runRequest: requests.run,
    navigation,
  });
  return { online, requests: requests.calls, urls: navigation.calls };
}

function countRequests() {
  const requested: string[] = [];
  server.use(
    http.get(SEASON_STATE_URL, ({ params }) => {
      requested.push(`${String(params["to"])}/${String(params["period"])}`);
      return HttpResponse.json([]);
    }),
  );
  return requested;
}

describe("online controller", () => {
  it("loads and shows the URL's period, without a history entry", async () => {
    const requested = countRequests();
    const { online, requests, urls } = controller();
    let notified = 0;
    online.subscribe(() => {
      notified++;
    });

    await online.showUrl(URL_PARAMS);

    expect(requested).toEqual(["1578009600000/WEEK"]);
    expect(online.getState().shown).toEqual(PARAMS);
    expect(notified).toBe(1);
    expect(requests).toEqual(["begin", "success"]);
    expect(urls).toEqual([]);
  });

  it("doesn't reload the shown period's URL, like legacy history", async () => {
    const requested = countRequests();
    const { online } = controller();

    await online.showUrl(URL_PARAMS);
    await online.showUrl(new URLSearchParams("period=WEEK&to=1578009600000"));

    expect(requested).toHaveLength(1);
  });

  it("shows the form only for the bare route", async () => {
    const requested = countRequests();
    const { online, requests } = controller();

    await online.showUrl(new URLSearchParams());
    await online.showUrl(new URLSearchParams("other=1"));

    expect(requested).toEqual([]);
    expect(requests).toEqual([]);
    expect(online.getState().shown).toBeNull();
  });

  it("reports invalid URL parameters without a request, showing no period", async () => {
    const requested = countRequests();
    const { online, requests } = controller();
    await online.showUrl(URL_PARAMS);

    await online.showUrl(new URLSearchParams("to=1578009600000&period=YEAR"));
    await online.showUrl(new URLSearchParams("to=1578009600000"));

    expect(requested).toHaveLength(1);
    expect(requests.slice(2)).toEqual([
      "begin",
      "error: Invalid parameters: period=YEAR",
      "begin",
      "error: Invalid parameters: period (missing)",
    ]);
    expect(online.getState().shown).toBeNull();
  });

  it("loads the submitted form, then records its URL; a resubmission refetches and replaces it", async () => {
    const requested = countRequests();
    const { online, urls } = controller();
    const to = exclusiveEnd("2020-01-02");

    await online.showForm(new URLSearchParams("to=2020-01-02&period=DAY"));
    await online.showForm(new URLSearchParams("to=2020-01-02&period=DAY"));

    expect(requested).toEqual([`${String(to)}/DAY`, `${String(to)}/DAY`]);
    expect(online.getState().shown).toEqual({ to, period: "DAY" });
    expect(urls).toEqual([
      `push: /stats/online?to=${String(to)}&period=DAY`,
      `replace: /stats/online?to=${String(to)}&period=DAY`,
    ]);
  });

  it("reports invalid form fields without a request or URL", async () => {
    const requested = countRequests();
    const { online, requests, urls } = controller();

    await online.showForm(new URLSearchParams("to=2020-13-01&period=DAY"));

    expect(requested).toEqual([]);
    expect(urls).toEqual([]);
    expect(requests).toEqual([
      "begin",
      "error: Invalid parameters: to=2020-13-01",
    ]);
  });

  it("reports a failed request, keeping the shown period and URL", async () => {
    server.use(
      http.get(
        SEASON_STATE_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const { online, requests, urls } = controller();

    await online.showForm(new URLSearchParams("to=2020-01-02&period=DAY"));

    expect(online.getState().shown).toBeNull();
    expect(requests).toEqual(["begin", "error: 500 Server Error"]);
    expect(urls).toEqual([]);
  });

  describe("with an older, slower request", () => {
    const SLOW = new URLSearchParams("to=2020-01-02&period=DAY");

    function slowDay() {
      const gate = createGate();
      server.use(
        http.get(SEASON_STATE_URL, async ({ params }) => {
          if (params["period"] === "DAY") await gate.opened;
          return HttpResponse.json([]);
        }),
      );
      return gate;
    }

    it("keeps the newer period and URL", async () => {
      const gate = slowDay();
      const { online, urls } = controller();

      const older = online.showForm(SLOW);
      await online.showForm(new URLSearchParams("to=2020-01-02&period=WEEK"));
      gate.open();
      await older;

      expect(online.getState().shown?.period).toBe("WEEK");
      expect(urls).toHaveLength(1);
      expect(urls[0]).toContain("period=WEEK");
    });

    it("keeps the shown period after returning to its URL", async () => {
      const gate = slowDay();
      const { online, urls } = controller();
      await online.showUrl(URL_PARAMS);

      const older = online.showForm(SLOW);
      await online.showUrl(URL_PARAMS);
      gate.open();
      await older;

      expect(online.getState().shown).toEqual(PARAMS);
      expect(urls).toEqual([]);
    });
  });

  it("shows no period if the URL's one fails, the shown one if a form fails", async () => {
    countRequests();
    const { online } = controller();
    await online.showUrl(URL_PARAMS);
    server.use(
      http.get(SEASON_STATE_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await online.showForm(new URLSearchParams("to=2020-01-02&period=DAY"));
    expect(online.getState().shown).toEqual(PARAMS);

    await online.showUrl(new URLSearchParams("to=1578009600000&period=DAY"));
    expect(online.getState().shown).toBeNull();
  });
});
