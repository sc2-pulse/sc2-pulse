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
import { createMyAccount } from "../../core/auth/myAccount";
import type { CommonPersonalData } from "../../core/queries/personal";
import { errorMessage } from "../../core/api/errorMessages";
import { recordingRequests } from "../../core/services/testing/fakes";
import { createPersonalController } from "./controller";

function personalData(isPublic: boolean | null): CommonPersonalData {
  return {
    account: { id: 1, partition: "GLOBAL", battleTag: "Me#1" },
    roles: ["USER"],
    characters: [],
    accountFollowings: [],
    followingCharacters: [],
    discordUser:
      isPublic === null
        ? null
        : { user: { name: "discorduser" }, meta: { public: isPublic } },
  };
}

const server = setupServer();
let requests: string[];
let calls: string[];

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

function controller(initial: CommonPersonalData) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => "cookie-token",
    fetch: (request) => fetch(request),
  });
  const account = createMyAccount(client, initial);
  const recorded = recordingRequests();
  calls = recorded.calls;
  return {
    account,
    personal: createPersonalController({
      client,
      account,
      oauthError: false,
      runRequest: recorded.run,
      showError: (error) => {
        recorded.calls.push(`shown: ${errorMessage(error)}`);
      },
    }),
  };
}

describe("createPersonalController", () => {
  it("unlinks the Discord user, then reloads the account", async () => {
    server.use(
      http.post("*/api/my/discord/unlink", () => {
        requests.push("unlink");
        return new HttpResponse(null, { status: 200 });
      }),
      http.get("*/api/my/common", () => {
        requests.push("common");
        return HttpResponse.json(personalData(null));
      }),
    );
    const { account, personal } = controller(personalData(true));

    await personal.unlinkDiscord();

    expect(requests).toEqual(["unlink", "common"]);
    expect(account.getState().data?.discordUser).toBeNull();
    expect(calls).toEqual(["begin", "success"]);
  });

  it("changes the Discord user's visibility", async () => {
    server.use(
      http.post("*/api/my/discord/public/:public", ({ params }) => {
        requests.push(`public/${String(params["public"])}`);
        return new HttpResponse(null, { status: 200 });
      }),
      http.get("*/api/my/common", () => HttpResponse.json(personalData(false))),
    );
    const { account, personal } = controller(personalData(true));

    await personal.setDiscordPublic(false);

    expect(requests).toEqual(["public/false"]);
    expect(account.getState().data?.discordUser?.meta?.public).toBe(false);
  });

  it("shows failures in the error dialog and keeps the account", async () => {
    server.use(
      http.post(
        "*/api/my/discord/unlink",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { account, personal } = controller(personalData(true));

    await personal.unlinkDiscord();

    expect(calls).toEqual(["begin", expect.stringMatching(/^error: /)]);
    expect(account.getState().data?.discordUser?.meta?.public).toBe(true);
  });

  it("gets the form CSRF field, or shows the error", async () => {
    server.use(
      http.get("*/api/security/csrf", () =>
        HttpResponse.json({
          parameterName: "_csrf",
          token: "form-token",
          headerName: "X-XSRF-TOKEN",
        }),
      ),
    );
    const { personal } = controller(personalData(null));

    expect(await personal.csrfFormField()).toEqual({
      name: "_csrf",
      value: "form-token",
    });

    server.use(
      http.get(
        "*/api/security/csrf",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    expect(await personal.csrfFormField()).toBeNull();
    expect(calls).toEqual([expect.stringMatching(/^shown: /)]);
  });
});
