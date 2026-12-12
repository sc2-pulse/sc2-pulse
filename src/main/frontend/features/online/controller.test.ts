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
import { QueryClient } from "@tanstack/react-query";
import { createApiClient } from "../../core/api/client";
import { createOnlineController } from "./controller";
import { exclusiveEnd } from "./model";

const SEASON_STATE_URL = "*/api/season/state/:to/:period";
const PARAMS = { to: 1578009600000, period: "WEEK" } as const;
const URL_PARAMS = new URLSearchParams(
  "to=1578009600000&period=WEEK&type=online",
);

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
  return createOnlineController(
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    client,
  );
}

describe("online controller", () => {
  it("loads the period, shows it and records it in legacy history", async () => {
    const requested: string[] = [];
    server.use(
      http.get(SEASON_STATE_URL, ({ params }) => {
        requested.push(`${String(params["to"])}/${String(params["period"])}`);
        return HttpResponse.json([]);
      }),
    );
    const online = controller();
    let notified = 0;
    online.subscribe(() => {
      notified++;
    });

    await online.showUrl(URL_PARAMS);

    expect(requested).toEqual(["1578009600000/WEEK"]);
    expect(online.getShown()).toEqual(PARAMS);
    expect(notified).toBe(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "push: ?to=1578009600000&period=WEEK&type=online#online",
      "tabs",
    ]);
    expect(legacySession.currentSearchParams).toBe(
      "to=1578009600000&period=WEEK&type=online",
    );
  });

  it("refetches the same period, like legacy", async () => {
    let requests = 0;
    server.use(
      http.get(SEASON_STATE_URL, () => {
        requests++;
        return HttpResponse.json([]);
      }),
    );
    const online = controller();

    await online.showUrl(URL_PARAMS);
    await online.showUrl(URL_PARAMS);

    expect(requests).toBe(2);
  });

  it("doesn't add history entries while legacy restores history", async () => {
    server.use(http.get(SEASON_STATE_URL, () => HttpResponse.json([])));
    legacySession.isHistorical = true;

    await controller().showUrl(URL_PARAMS);

    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS"]);
  });

  it("reports invalid link parameters like failed requests, without a request", async () => {
    let requests = 0;
    server.use(
      http.get(SEASON_STATE_URL, () => {
        requests++;
        return HttpResponse.json([]);
      }),
    );
    const online = controller();
    await online.showUrl(URL_PARAMS);
    legacyCalls = [];

    await online.showUrl(
      new URLSearchParams("to=1578009600000&period=YEAR&type=online"),
    );

    expect(requests).toBe(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: period=YEAR",
    ]);
    expect(online.getShown()).toEqual(PARAMS);
  });

  it("loads the period of the submitted form, or reports its invalid fields", async () => {
    const requested: string[] = [];
    server.use(
      http.get(SEASON_STATE_URL, ({ params }) => {
        requested.push(`${String(params["to"])}/${String(params["period"])}`);
        return HttpResponse.json([]);
      }),
    );
    const online = controller();

    await online.showForm(new URLSearchParams("to=2020-01-02&period=DAY"));
    legacyCalls = [];
    await online.showForm(new URLSearchParams("to=2020-13-01&period=DAY"));

    expect(requested).toEqual([`${String(exclusiveEnd("2020-01-02"))}/DAY`]);
    expect(online.getShown()).toEqual({
      to: exclusiveEnd("2020-01-02"),
      period: "DAY",
    });
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: to=2020-13-01",
    ]);
  });

  it("shows errors in the legacy error dialog and keeps the shown period", async () => {
    server.use(
      http.get(
        SEASON_STATE_URL,
        () =>
          new HttpResponse(null, { status: 500, statusText: "Server Error" }),
      ),
    );
    const online = controller();

    await online.showUrl(URL_PARAMS);

    expect(online.getShown()).toBeNull();
    expect(legacyCalls).toEqual(["BEGIN", "error: 500 Server Error"]);
  });
});
