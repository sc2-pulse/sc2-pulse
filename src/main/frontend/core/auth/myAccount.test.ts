import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApiClient } from "../api/client";
import type { CommonPersonalData } from "../queries/personal";
import {
  createMyAccount,
  isFollowedAccount,
  parseAccountData,
} from "./myAccount";

function personalData(
  battleTag: string,
  followingAccountIds: readonly number[] = [],
): CommonPersonalData {
  return {
    account: { id: 1, partition: "GLOBAL", battleTag },
    roles: ["USER"],
    characters: [],
    accountFollowings: followingAccountIds.map((followingAccountId) => ({
      accountId: 1,
      followingAccountId,
    })),
    followingCharacters: [],
    discordUser: null,
  };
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

const client = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: (request) => fetch(request),
});

describe("parseAccountData", () => {
  it("parses the shell's block", () => {
    const data = personalData("Me#1", [2]);

    expect(parseAccountData(JSON.stringify(data))).toEqual(data);
  });

  it.each([
    ["no account", { ...personalData("Me#1"), account: null }],
    ["no followings", { ...personalData("Me#1"), accountFollowings: null }],
    ["not an object", []],
  ])("rejects a different block: %s", (_, value) => {
    expect(() => parseAccountData(JSON.stringify(value))).toThrow(
      "Invalid #sc2pulse-account block",
    );
  });
});

describe("isFollowedAccount", () => {
  it("is true for followed accounts only, false if signed out", () => {
    const data = personalData("Me#1", [2]);

    expect(isFollowedAccount(data, 2)).toBe(true);
    expect(isFollowedAccount(data, 3)).toBe(false);
    expect(isFollowedAccount(null, 2)).toBe(false);
  });
});

describe("createMyAccount", () => {
  it("starts with the shell's data and reloads it", async () => {
    server.use(
      http.get("*/api/my/common", () =>
        HttpResponse.json(personalData("Reloaded#1")),
      ),
    );
    const account = createMyAccount(client, personalData("Me#1"));
    const listener = vi.fn();
    account.subscribe(listener);
    expect(account.getState().data?.account.battleTag).toBe("Me#1");

    await account.reload();

    expect(account.getState().data?.account.battleTag).toBe("Reloaded#1");
    expect(listener).toHaveBeenCalledOnce();
  });

  it("keeps the state if the reload fails", async () => {
    server.use(
      http.get(
        "*/api/my/common",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const account = createMyAccount(client, personalData("Me#1"));
    const listener = vi.fn();
    account.subscribe(listener);

    await expect(account.reload()).rejects.toThrow();

    expect(account.getState().data?.account.battleTag).toBe("Me#1");
    expect(listener).not.toHaveBeenCalled();
  });
});
