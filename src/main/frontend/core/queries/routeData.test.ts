import { describe, expect, it } from "vitest";
import { parseRouteData } from "./routeData";

describe("parseRouteData", () => {
  it("reads the entries", () => {
    const data = parseRouteData(
      JSON.stringify({
        loadedAt: 1000,
        character: { search: "characterId=1", body: [{ members: {} }] },
        groupEntities: { search: "clanId=1", body: { clans: [] } },
        lastTeams: { search: "teamLegacyUid=1", body: [{ id: 1 }] },
      }),
    );

    expect(data).toEqual({
      loadedAt: 1000,
      character: { search: "characterId=1", body: [{ members: {} }] },
      groupEntities: { search: "clanId=1", body: { clans: [] } },
      lastTeams: { search: "teamLegacyUid=1", body: [{ id: 1 }] },
    });
  });

  it("reads the server's escapes back", () => {
    // FrontendJson escapes "<" so names can't end the script element.
    const data = parseRouteData(
      '{"loadedAt":1,"character":{"search":"characterId=1",' +
        '"body":[{"members":{"name":"\\u003c/script>"}}]}}',
    );

    expect(data?.character?.body).toEqual([{ members: { name: "</script>" } }]);
  });

  it("leaves invalid entries out", () => {
    expect(
      parseRouteData(
        JSON.stringify({
          loadedAt: 1,
          character: { search: 1, body: [] },
          groupEntities: { search: "clanId=1", body: [] },
          lastTeams: { search: "teamLegacyUid=1", body: {} },
        }),
      ),
    ).toEqual({ loadedAt: 1 });
  });

  it.each(["", "{", "[]", '{"character":{}}', "null"])(
    "ignores a malformed block: %s",
    (json) => {
      expect(parseRouteData(json)).toBeNull();
    },
  );
});
