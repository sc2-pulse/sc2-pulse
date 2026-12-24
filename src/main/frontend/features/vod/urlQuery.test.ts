import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import { vodSearchUrlPages } from "./urlQuery";

describe("vodSearchUrlPages", () => {
  it("rejects a team participant without its team state", async () => {
    const match = {
      map: { id: 1, name: "Amber Basin LE" },
      match: { id: 4, type: "_1V1" },
      participants: [
        {
          participant: { decision: "WIN", matchId: 4, playerCharacterId: 7 },
          team: { id: 7 },
        },
      ],
    };
    const client = createApiClient({
      contextPath: "https://localhost",
      applicationVersion: "1",
      getCsrfToken: () => undefined,
      fetch: () =>
        Promise.resolve(Response.json({ navigation: {}, result: [match] })),
    });

    await expect(
      vodSearchUrlPages(client, new URLSearchParams()).queryFn({
        pageParam: null,
      }),
    ).rejects.toThrow("No team state of character 7 in match 4");
  });
});
