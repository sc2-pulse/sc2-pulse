import { describe, expect, it } from "vitest";
import {
  groupHref,
  groupIds,
  groupQuery,
  groupSearchParams,
  isEmptyGroup,
  NO_GROUP_IDS,
  parseGroupParams,
} from "./group";

describe("parseGroupParams", () => {
  it("reads every group parameter and ignores the others", () => {
    expect(
      parseGroupParams(
        new URLSearchParams(
          "type=group&m=1&clanId=2&clanId=3&characterId=1&proPlayerId=4" +
            "&accountId=5&toonHandle=2-S2-1-11&foo=bar",
        ),
      ),
    ).toEqual({
      characterId: [1],
      clanId: [2, 3],
      proPlayerId: [4],
      accountId: [5],
      toonHandle: ["2-S2-1-11"],
    });
  });

  it.each([
    ["clanId=1&clanId=x", "Invalid parameters: clanId=x"],
    ["characterId=-1", "Invalid parameters: characterId=-1"],
    ["accountId=", "Invalid parameters: accountId="],
    ["toonHandle=4-S2-1-11", "Invalid parameters: toonHandle=4-S2-1-11"],
    [
      "type=group&m=1",
      "Invalid parameters: characterId, clanId, proPlayerId, accountId or toonHandle (missing)",
    ],
  ])("rejects %s", (search, message) => {
    expect(() => parseGroupParams(new URLSearchParams(search))).toThrow(
      message,
    );
  });
});

describe("group URLs and requests", () => {
  const ids = groupIds({ accountId: [5], clanId: [2, 3] });

  it("orders the parameters like the API", () => {
    expect(groupSearchParams(ids).toString()).toBe(
      "clanId=2&clanId=3&accountId=5",
    );
    expect(groupHref("/sc2", ids)).toBe(
      "/sc2/?type=group&m=1&clanId=2&clanId=3&accountId=5#group-group",
    );
  });

  it("leaves empty parameters out of requests", () => {
    expect(groupQuery(ids)).toEqual({ clanId: [2, 3], accountId: [5] });
  });

  it("knows empty groups", () => {
    expect(isEmptyGroup(NO_GROUP_IDS)).toBe(true);
    expect(isEmptyGroup(ids)).toBe(false);
  });
});
