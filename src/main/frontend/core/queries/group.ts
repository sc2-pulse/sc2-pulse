import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { groupQuery, type GroupIds } from "../domain/group";
import type {
  ExternalLinkResolveResult,
  LadderDistinctCharacter,
} from "./characters";
import type { QueryDefinition } from "./query";

/** The entities a group is built from (`/api/entities`). */
export type GroupEntities = components["schemas"]["Group"];
export type ClanHistoryPage =
  components["schemas"]["CursorNavigableResultLadderClanMemberEvents"];

/** A link type of the API, e.g. "REPLAY_STATS". */
export type CharacterLinkType = NonNullable<
  NonNullable<
    paths["/api/character-links"]["get"]["parameters"]["query"]
  >["type"]
>[number];

export const GROUP_ENTITIES_RESOURCE = "group-entities";

const NO_ENTITIES: GroupEntities = {
  characters: [],
  clans: [],
  proPlayers: [],
  accounts: [],
};

/** Legacy `GroupUtil.getGroup`: the group's characters, clans, players and accounts. */
export function groupEntitiesQuery(
  client: ApiClient,
  ids: GroupIds,
): QueryDefinition<GroupEntities> {
  const query = groupQuery(ids);
  return {
    queryKey: [GROUP_ENTITIES_RESOURCE, query],
    queryFn: async () =>
      (await unwrap(client.GET("/api/entities", { params: { query } }))) ??
      NO_ENTITIES,
  };
}

/** Legacy `GroupUtil.getCharacters`: every character of the group (404: none). */
export function groupCharactersQuery(
  client: ApiClient,
  ids: GroupIds,
): QueryDefinition<readonly LadderDistinctCharacter[]> {
  const query = groupQuery(ids);
  return {
    queryKey: ["group-characters", query],
    queryFn: async () =>
      (await unwrap(client.GET("/api/characters", { params: { query } }), {
        allowedStatuses: [200, 404],
      })) ?? [],
  };
}

/** A page of clan membership events of the group's characters, newest first. */
export function clanHistoryQuery(
  client: ApiClient,
  ids: GroupIds,
  after: string | null,
): QueryDefinition<ClanHistoryPage> {
  const query = { ...groupQuery(ids), ...(after === null ? {} : { after }) };
  return {
    queryKey: ["clan-histories", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/clan-histories", { params: { query } }),
      )) ?? { navigation: {} },
  };
}

/**
 * Legacy `GroupUtil.loadCharacterLinks`: links of a type for each character.
 * Legacy accepted 500, a result that lists the failed link types.
 */
export function characterTypeLinksQuery(
  client: ApiClient,
  type: CharacterLinkType,
  characterIds: readonly number[],
): QueryDefinition<readonly ExternalLinkResolveResult[]> {
  const query = {
    type: [type],
    characterId: [...characterIds],
  };
  return {
    queryKey: ["character-type-links", query],
    queryFn: async () => {
      const result = await client.GET("/api/character-links", {
        params: { query },
      });
      const { error, response } = result;
      if (response.status === 500 && Array.isArray(error)) {
        const partial: readonly ExternalLinkResolveResult[] = error;
        return partial;
      }
      return (await unwrap(Promise.resolve(result))) ?? [];
    },
  };
}
