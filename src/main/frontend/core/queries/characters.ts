import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderDistinctCharacter =
  components["schemas"]["LadderDistinctCharacter"];
export type LadderTeamMember = components["schemas"]["LadderTeamMember"];

/**
 * Characters found by name, BattleTag, [clan tag] or profile link: the player
 * search.
 */
export function characterSearchQuery(
  client: ApiClient,
  query: string,
): QueryDefinition<readonly LadderDistinctCharacter[]> {
  return {
    queryKey: ["character-search", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/characters?query", {
          params: { query: { query } },
        }),
      )) ?? [],
  };
}
