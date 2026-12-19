import { describe, expect, it } from "vitest";
import { REGION, SOCIAL_MEDIA } from "../domain/enums";
import { parseRuntimeConfig } from "./runtimeConfig";

const CONFIG = {
  contextPath: "/sc2",
  applicationVersion: "1.2.3",
  debug: false,
  authenticatedName: "user",
  roles: ["MODERATOR", "USER"],
  sessionTimeoutSeconds: 1800,
  alternativeUpdateRegions: ["EU", "KR"],
  matchBatchSize: 50,
  patchLastBuild: 91115,
  streamServices: ["TWITCH", "UNKNOWN"],
  battleNetGlobalLoginEnabled: false,
  playerComplaintPolicyLink: "https://localhost/policy",
  followingMax: 100,
  characterReportInfo: {
    requiredVotes: 2,
    nextUpdate: "2020-01-02T05:00:00Z",
    modTags: ["Mod#1"],
  },
};

describe("parseRuntimeConfig", () => {
  it("parses enum names to domain enums", () => {
    expect(parseRuntimeConfig(JSON.stringify(CONFIG))).toEqual({
      ...CONFIG,
      alternativeUpdateRegions: [REGION.EU, REGION.KR],
      streamServices: [SOCIAL_MEDIA.TWITCH, SOCIAL_MEDIA.UNKNOWN],
      battleNetGlobalLoginEnabled: false,
      playerComplaintPolicyLink: "https://localhost/policy",
      followingMax: 100,
      characterReportInfo: {
        requiredVotes: 2,
        nextUpdate: "2020-01-02T05:00:00Z",
        modTags: ["Mod#1"],
      },
    });
  });

  it("drops unknown roles", () => {
    expect(
      parseRuntimeConfig(
        JSON.stringify({ ...CONFIG, roles: ["ROOT", "REVEALER"] }),
      ).roles,
    ).toEqual(["REVEALER"]);
  });

  it.each([
    ["unknown region", { alternativeUpdateRegions: ["XX"] }],
    ["unknown service", { streamServices: ["MYSPACE"] }],
    ["missing field", { matchBatchSize: undefined }],
    ["wrong type", { debug: "false" }],
  ])("rejects %s", (_, override) => {
    expect(() =>
      parseRuntimeConfig(JSON.stringify({ ...CONFIG, ...override })),
    ).toThrow();
  });
});
