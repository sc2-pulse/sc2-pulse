import { describe, expect, it } from "vitest";
import { parseRemoteApiUrl } from "../dev/remoteApiUrl";

describe("parseRemoteApiUrl", () => {
  it.each([
    ["https://example.com", "https://example.com"],
    ["https://example.com/sc2/", "https://example.com/sc2"],
    ["http://localhost:8080", "http://localhost:8080"],
  ])("accepts the root URL %s", (value, expected) => {
    expect(parseRemoteApiUrl(value)).toBe(expected);
  });

  it.each([
    "example.com",
    "localhost:8080",
    "ftp://example.com",
    "https://user:password@example.com",
    "https://example.com/?a=1",
    "https://example.com/#a",
    "https://example.com/sc2/api/",
  ])("rejects %s", (value) => {
    expect(() => parseRemoteApiUrl(value)).toThrow(/remote API URL/);
  });
});
