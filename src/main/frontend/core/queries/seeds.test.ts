import { QueryClient } from "@tanstack/query-core";
import { describe, expect, it } from "vitest";
import { seedQuery, seededStaleTime } from "./seeds";

describe("query seeds", () => {
  const definition = {
    queryKey: ["character", 1],
    queryFn: () => Promise.resolve("fetched"),
  };

  it("serves the first load of a seeded key, then refetches", async () => {
    const queryClient = new QueryClient();
    seedQuery(queryClient, definition, "seeded", 1000);

    const load = () =>
      queryClient.query({
        ...definition,
        staleTime: seededStaleTime(queryClient, definition.queryKey),
      });

    expect(await load()).toBe("seeded");
    expect(queryClient.getQueryState(definition.queryKey)?.dataUpdatedAt).toBe(
      1000,
    );
    expect(await load()).toBe("fetched");
  });

  it("doesn't change loads of other keys or clients", () => {
    const queryClient = new QueryClient();
    seedQuery(queryClient, definition, "seeded", 1000);

    expect(seededStaleTime(queryClient, ["character", 2])).toBe(0);
    expect(seededStaleTime(new QueryClient(), definition.queryKey)).toBe(0);
  });
});
