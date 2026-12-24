import { describe, expect, it } from "vitest";
import type { CommonPersonalData } from "../queries/personal";
import { isFollowedAccount, parseAccountData } from "./myAccount";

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
