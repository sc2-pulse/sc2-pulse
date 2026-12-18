import { setTimeout as sleep } from "node:timers/promises";
import {
  test as base,
  expect,
  type Page,
  type Request,
} from "@playwright/test";
import {
  apiFixtureKey,
  apiRequestKey,
  loadFixtures,
  RECORD_COMMAND,
  USER_COOKIE,
  type ApiFixture,
  type Theme,
} from "./fixtures";

interface Replay {
  recordedAt: Date;
  api: ReadonlyMap<string, ApiFixture>;
}

let replay: Promise<Replay> | undefined;

// Loaded once per worker.
function loadReplay(): Promise<Replay> {
  replay ??= loadFixtures().then((fixtures) => ({
    recordedAt: new Date(fixtures.recordedAt),
    api: new Map(
      fixtures.api.map((fixture) => [
        userApiKey(fixture.user, apiFixtureKey(fixture)),
        fixture,
      ]),
    ),
  }));
  return replay;
}

/** Responses of a signed-in user are recorded apart from anonymous ones. */
function userApiKey(user: string | null, requestKey: string): string {
  return user === null ? requestKey : `${user} ${requestKey}`;
}

function fulfillBody(body: unknown): string {
  return typeof body === "string" ? body : JSON.stringify(body);
}

/** A hand-written response for edge states; "pending" never answers (loading state). */
export type ApiOverride = { status: number; body?: unknown } | "pending";

/** Requests to `pathname` whose query has all `query` parameters (any others allowed). */
export interface ApiRequestMatcher {
  pathname: string;
  query?: Readonly<Record<string, string>>;
}

export interface ApiOverrides {
  /** Answers matching requests with `response` instead of the fixture. */
  set: (matcher: ApiRequestMatcher, response: ApiOverride) => void;
}

interface OverrideEntry {
  matcher: ApiRequestMatcher;
  response: ApiOverride;
}

function matches(matcher: ApiRequestMatcher, url: URL): boolean {
  return (
    matcher.pathname === url.pathname &&
    Object.entries(matcher.query ?? {}).every(
      ([name, value]) => url.searchParams.get(name) === value,
    )
  );
}

const PAGE_OVERRIDES = new WeakMap<Page, OverrideEntry[]>();

interface Network {
  inFlight: Set<Request>;
  // "pending" overrides never finish; settle() ignores them
  held: Set<Request>;
}

const PAGE_NETWORK = new WeakMap<Page, Network>();
// The pinned browser time of a page (epoch millis).
const PAGE_TIME = new WeakMap<Page, { now: number }>();
// Legacy catch handlers console.log caught errors, e.g. "TypeError: Cannot read properties of null".
// ApiError is an expected API failure (error states) that legacy DEBUG mode logs.
const LOGGED_ERROR = /^(?!ApiError\b)[A-Z]\w*Error\b/;

/**
 * Pages served like the real app, without a backend (plan §10.3):
 * - the theme cookie and the preferred color scheme select the theme;
 * - the clock is pinned to the fixtures' recordedAt, the recorded data has real timestamps;
 * - /api/** is answered from `api` overrides or the recorded fixtures, other origins are blocked;
 * - unrecorded API calls, missing assets, page errors and logged errors fail the test.
 */
// Fixture callbacks are named "provide": "use" would be linted as the React hook.
export const test = base.extend<{
  theme: Theme;
  /** The signed-in user (fixtures.ts USER_COOKIE), null for an anonymous visitor. */
  user: string | null;
  api: ApiOverrides;
}>({
  theme: ["light", { option: true }],
  user: [null, { option: true }],
  colorScheme: async ({ theme }, provide) => {
    await provide(theme);
  },
  api: async ({ page }, provide) => {
    const overrides = PAGE_OVERRIDES.get(page);
    if (overrides === undefined)
      throw new Error("page overrides are created with the page");
    await provide({
      set: (matcher, response) => {
        overrides.push({ matcher, response });
      },
    });
  },
  page: async ({ page, context, baseURL, theme, user }, provide) => {
    if (baseURL === undefined) throw new Error("baseURL is set by globalSetup");
    const origin = new URL(baseURL).origin;
    const { recordedAt, api } = await loadReplay();
    const problems: string[] = [];
    const overrides: OverrideEntry[] = [];
    PAGE_OVERRIDES.set(page, overrides);
    const network: Network = { inFlight: new Set(), held: new Set() };
    PAGE_NETWORK.set(page, network);
    page.on("request", (request) => network.inFlight.add(request));
    page.on("requestfinished", (request) => network.inFlight.delete(request));
    page.on("requestfailed", (request) => network.inFlight.delete(request));

    await context.addCookies([
      { name: "theme", value: theme, url: baseURL },
      ...(user === null
        ? []
        : [{ name: USER_COOKIE, value: user, url: baseURL }]),
    ]);
    await page.clock.setFixedTime(recordedAt);
    PAGE_TIME.set(page, { now: recordedAt.getTime() });
    await page.route(
      (url) => url.origin !== origin,
      (route) => route.abort("blockedbyclient"),
    );
    await page.route(
      (url) => url.origin === origin && url.pathname.startsWith("/api/"),
      async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const override = overrides.find((entry) =>
          matches(entry.matcher, url),
        )?.response;
        if (override === "pending") {
          network.held.add(request);
          return;
        }
        if (override !== undefined) {
          await route.fulfill({
            status: override.status,
            contentType: "application/json",
            body:
              override.body === undefined ? "" : JSON.stringify(override.body),
          });
          return;
        }
        const requestKey = apiRequestKey(
          request.method(),
          url.pathname,
          url.searchParams,
        );
        // A signed-in user's requests that don't depend on the user are
        // answered by the anonymous fixtures.
        const fixture =
          (user === null ? undefined : api.get(userApiKey(user, requestKey))) ??
          api.get(requestKey);
        if (fixture === undefined) {
          problems.push(
            `unrecorded API call: ${request.method()} ${url.pathname}${url.search}`,
          );
          await route.fulfill({ status: 404 });
          return;
        }
        await route.fulfill({
          status: fixture.status,
          ...(fixture.contentType === null
            ? {}
            : { contentType: fixture.contentType }),
          body: fulfillBody(fixture.body),
        });
      },
    );
    page.on("pageerror", (error) => {
      problems.push(`page error: ${error.message}`);
    });
    // Legacy code catches most errors and logs them; the page then shows an error state.
    // Failed requests are checked above and by the API replay (recorded 404s are expected).
    page.on("console", (message) => {
      const text = message.text();
      const loggedError = message.type() === "log" && LOGGED_ERROR.test(text);
      const consoleError =
        message.type() === "error" &&
        !text.startsWith("Failed to load resource");
      if (loggedError || consoleError)
        problems.push(`console ${message.type()}: ${text}`);
    });
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (
        url.origin === origin &&
        !url.pathname.startsWith("/api/") &&
        response.status() >= 400
      ) {
        problems.push(`${String(response.status())} ${url.pathname}`);
      }
    });

    await provide(page);

    expect(
      problems,
      `Add unrecorded API URLs to ScreenshotFixturesIT#apiUrls, then run ${RECORD_COMMAND}`,
    ).toEqual([]);
  },
});

export { expect };

const QUIET_MILLIS = 500;
const POLL_MILLIS = 50;

/*
  The client rate limiter (legacy RequestRateLimiter, core/api) refills its
  tokens by elapsed time, which the pinned clock stops: a page that used them
  up (12) waits for tokens forever, showing its loading indicators. Such a page
  gets the pinned time stepped forward until it loads. Deterministic: only
  starved pages step, by the same amounts every run.
*/
const RATE_LIMIT_STEP_MILLIS = 1000;
const RATE_LIMIT_MAX_STEPS = 30;

async function waitForQuietNetwork(network: Network): Promise<void> {
  for (let quietSince = Date.now(); Date.now() - quietSince < QUIET_MILLIS;) {
    if ([...network.inFlight].some((request) => !network.held.has(request))) {
      quietSince = Date.now();
    }
    await sleep(POLL_MILLIS);
  }
}

// Loading shown without requests: requests wait for rate limiter tokens.
function isLoadingWithoutRequests(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll(
        ".indicator-loading.loading-in-progress, #status-generating-fullscreen",
      ),
    ].some((element) => element.checkVisibility({ visibilityProperty: true })),
  );
}

/**
 * Waits until requests (except held "pending" ones), fonts and images are done; screenshots must
 * not depend on timing. Like the "networkidle" load state, which never comes with held requests.
 */
export async function settle(page: Page): Promise<void> {
  const network = PAGE_NETWORK.get(page);
  const time = PAGE_TIME.get(page);
  if (network === undefined || time === undefined)
    throw new Error("use the page of the harness test");
  await page.waitForLoadState("load");
  await waitForQuietNetwork(network);
  // Held requests show loading states on purpose.
  for (
    let step = 0;
    step < RATE_LIMIT_MAX_STEPS &&
    network.held.size === 0 &&
    (await isLoadingWithoutRequests(page));
    step++
  ) {
    time.now += RATE_LIMIT_STEP_MILLIS;
    await page.clock.setFixedTime(time.now);
    await waitForQuietNetwork(network);
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    const pending = [...document.images].filter((image) => !image.complete);
    // Full page screenshots: lazy images outside the viewport or in hidden panes never load.
    for (const image of pending) image.loading = "eager";
    // Blocked (other origin) and missing images reject; the page fixture reports missing ones.
    await Promise.all(
      pending.map((image) => image.decode().catch(() => undefined)),
    );
  });
}
