// A character group: the entities the group view and the group API endpoints
// (`/api/entities`, `/api/characters`, `/api/character-matches`, …) are built
// from (server `CharacterGroupArgumentResolver`).

import { z } from "zod";
import { SERVER_CONSTANTS } from "../config/serverConstants";
import {
  InvalidUrlParamsError,
  int32Param,
  integerParam,
  parseUrlParams,
} from "./urlParams";

export interface GroupIds {
  readonly characterId: readonly number[];
  readonly clanId: readonly number[];
  readonly proPlayerId: readonly number[];
  readonly accountId: readonly number[];
  /** `regionId-S2-realm-battlenetId` */
  readonly toonHandle: readonly string[];
}

/** The group parameters in URL and request order. */
export const GROUP_ID_PARAMETERS = [
  "characterId",
  "clanId",
  "proPlayerId",
  "accountId",
  "toonHandle",
] as const satisfies readonly (keyof GroupIds)[];

export const NO_GROUP_IDS: GroupIds = Object.freeze({
  characterId: [],
  clanId: [],
  proPlayerId: [],
  accountId: [],
  toonHandle: [],
});

/** A group of the given ids, e.g. `groupIds({ clanId: [1] })`. */
export function groupIds(ids: Partial<GroupIds>): GroupIds {
  return { ...NO_GROUP_IDS, ...ids };
}

const GROUP_SCHEMA = z.object({
  characterId: z.array(integerParam),
  clanId: z.array(int32Param),
  proPlayerId: z.array(integerParam),
  accountId: z.array(integerParam),
  toonHandle: z.array(
    z.string().regex(new RegExp(SERVER_CONSTANTS.toonHandleRegexp)),
  ),
});

export function isEmptyGroup(ids: GroupIds): boolean {
  return GROUP_ID_PARAMETERS.every((name) => ids[name].length === 0);
}

/**
 * The group of a link's parameters (URL parameter rule, plan §6.3); other
 * parameters (`type`, `m`) are ignored. Size limits are the server's.
 *
 * @throws InvalidUrlParamsError naming invalid ids, or the group parameters
 * if there are none
 */
export function parseGroupParams(search: URLSearchParams): GroupIds {
  const ids = parseUrlParams(GROUP_SCHEMA, search, {
    arrays: GROUP_ID_PARAMETERS,
  });
  if (isEmptyGroup(ids))
    throw new InvalidUrlParamsError([
      ["characterId, clanId, proPlayerId, accountId or toonHandle", null],
    ]);
  return ids;
}

/** The group's URL parameters, in {@link GROUP_ID_PARAMETERS} order. */
export function groupSearchParams(ids: GroupIds): URLSearchParams {
  const search = new URLSearchParams();
  for (const name of GROUP_ID_PARAMETERS)
    for (const value of ids[name]) search.append(name, String(value));
  return search;
}

/**
 * The group route's URL in canonical form.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalGroupSearch(search: URLSearchParams): URLSearchParams {
  return groupSearchParams(parseGroupParams(search));
}

export interface GroupQuery {
  characterId?: number[];
  clanId?: number[];
  proPlayerId?: number[];
  accountId?: number[];
  toonHandle?: string[];
}

/** The group's request parameters; empty ones left out. */
export function groupQuery(ids: GroupIds): GroupQuery {
  const query: GroupQuery = {};
  if (ids.characterId.length > 0) query.characterId = [...ids.characterId];
  if (ids.clanId.length > 0) query.clanId = [...ids.clanId];
  if (ids.proPlayerId.length > 0) query.proPlayerId = [...ids.proPlayerId];
  if (ids.accountId.length > 0) query.accountId = [...ids.accountId];
  if (ids.toonHandle.length > 0) query.toonHandle = [...ids.toonHandle];
  return query;
}

/** The group view's route (plan §11.1). */
export const GROUP_PATH = "/group";

/**
 * The group view's link (legacy `GroupUtil.createGroupLink`): its route with
 * the ids, the Group tab.
 */
export function groupHref(contextPath: string, ids: GroupIds): string {
  return `${contextPath}${GROUP_PATH}?${groupSearchParams(ids).toString()}`;
}
