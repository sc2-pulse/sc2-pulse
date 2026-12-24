import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderDistinctCharacter =
  components["schemas"]["LadderDistinctCharacter"];
export type LadderTeamMember = components["schemas"]["LadderTeamMember"];

/** The first element of the player search's query keys. */
export const CHARACTER_SEARCH_RESOURCE = "character-search";

/**
 * Characters found by name, BattleTag, [clan tag] or profile link: the player
 * search.
 */
export function characterSearchQuery(
  client: ApiClient,
  query: string,
): QueryDefinition<readonly LadderDistinctCharacter[]> {
  return {
    queryKey: [CHARACTER_SEARCH_RESOURCE, query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/characters?query", {
          params: { query: { query } },
        }),
      )) ?? [],
  };
}

export type LadderProPlayer = components["schemas"]["LadderProPlayer"];
export type PlayerCharacterLink = components["schemas"]["PlayerCharacterLink"];
export type ExternalLinkResolveResult =
  components["schemas"]["ExternalLinkResolveResult"];
export type LinkedExternalAccounts =
  components["schemas"]["LinkedExternalAccounts"];

/** The first element of the character view's query keys. */
export const CHARACTER_RESOURCE = "character";

/** The character of the character view; null if it doesn't exist. */
export function characterQuery(
  client: ApiClient,
  characterId: number,
): QueryDefinition<LadderDistinctCharacter | null> {
  return {
    queryKey: [CHARACTER_RESOURCE, characterId],
    queryFn: async () =>
      (
        await unwrap(
          client.GET("/api/characters", {
            params: { query: { characterId: [characterId] } },
          }),
          { allowedStatuses: [200, 404] },
        )
      )?.[0] ?? null,
  };
}

/**
 * Characters of the member's pro player, or of its account if it isn't one
 * (legacy `CharacterUtil.createTopCharacterGroupIdParameters`).
 */
export function linkedCharactersQuery(
  client: ApiClient,
  member: LadderTeamMember,
): QueryDefinition<readonly LadderDistinctCharacter[]> {
  const query =
    member.proId != null
      ? { proPlayerId: [member.proId] }
      : { accountId: member.account.id == null ? [] : [member.account.id] };
  return {
    queryKey: ["linked-characters", query],
    queryFn: async () =>
      (await unwrap(client.GET("/api/characters", { params: { query } }), {
        allowedStatuses: [200, 404],
      })) ?? [],
  };
}

/** Legacy `RevealUtil.getPlayer`: a pro player with team and links. */
export function proPlayerQuery(
  client: ApiClient,
  proPlayerId: number,
): QueryDefinition<LadderProPlayer | null> {
  return {
    queryKey: ["pro-player", proPlayerId],
    queryFn: async () =>
      (
        await unwrap(
          client.GET("/api/entities", {
            params: { query: { proPlayerId: [proPlayerId] } },
          }),
        )
      )?.proPlayers?.[0] ?? null,
  };
}

/**
 * Generated profile links of a character (Battle.net, SC2ReplayStats).
 * Legacy accepted 500, a partial result that lists the failed link types.
 */
export function characterLinksQuery(
  client: ApiClient,
  characterId: number,
): QueryDefinition<ExternalLinkResolveResult | null> {
  return {
    queryKey: ["character-links", characterId],
    queryFn: async () => {
      const result = await client.GET("/api/character-links", {
        params: { query: { characterId: [characterId] } },
      });
      const { error, response } = result;
      if (response.status === 500 && Array.isArray(error)) {
        const partial: readonly ExternalLinkResolveResult[] = error;
        return partial[0] ?? null;
      }
      return (await unwrap(Promise.resolve(result)))?.[0] ?? null;
    },
  };
}

/** External accounts linked to the account (Discord); null if none. */
export function linkedExternalAccountsQuery(
  client: ApiClient,
  accountId: number,
): QueryDefinition<LinkedExternalAccounts | null> {
  return {
    queryKey: ["linked-external-accounts", accountId],
    queryFn: () =>
      unwrap(
        client.GET("/api/account/{id}/linked/external/account", {
          params: { path: { id: accountId } },
        }),
        { allowedStatuses: [200, 404] },
      ),
  };
}
