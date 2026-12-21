// A versus: two groups of clans and teams and their matches against each
// other (server `VersusController`, legacy `VersusUtil`).

import { z } from "zod";
import {
  InvalidUrlParamsError,
  integerParam,
  parseUrlParams,
} from "./urlParams";

/** `BaseMatch.MatchType` names, in the server's order. */
export const MATCH_TYPES = [
  "_1V1",
  "_2V2",
  "_3V3",
  "_4V4",
  "ARCHON",
  "COOP",
  "CUSTOM",
  "UNKNOWN",
] as const;
export type VersusMatchType = (typeof MATCH_TYPES)[number];

export interface VersusParams {
  readonly clan1: readonly number[];
  /** Team legacy uids. */
  readonly team1: readonly string[];
  readonly clan2: readonly number[];
  readonly team2: readonly string[];
  /** Matches of these types; all if empty. */
  readonly matchType: readonly VersusMatchType[];
}

/** The versus URL parameters in URL and request order. */
const VERSUS_PARAMETERS = [
  "clan1",
  "team1",
  "clan2",
  "team2",
  "matchType",
] as const satisfies readonly (keyof VersusParams)[];

/** The server's `teamLegacyUid` pattern. */
const TEAM_LEGACY_UID = /^(201|202|203|204|206)-(0|1)-(1|2|3|5)-.+$/;

const VERSUS_SCHEMA = z.object({
  clan1: z.array(integerParam),
  team1: z.array(z.string().regex(TEAM_LEGACY_UID)),
  clan2: z.array(integerParam),
  team2: z.array(z.string().regex(TEAM_LEGACY_UID)),
  matchType: z.array(z.enum(MATCH_TYPES)),
});

/**
 * The versus of a link's parameters (URL parameter rule, plan §6.3); other
 * parameters (`type`, `m`) are ignored. Size limits are the server's.
 *
 * @throws InvalidUrlParamsError naming invalid values, or a group's
 * parameters if it has none
 */
export function parseVersusParams(search: URLSearchParams): VersusParams {
  const params = parseUrlParams(VERSUS_SCHEMA, search, {
    arrays: VERSUS_PARAMETERS,
  });
  const missing: [string, null][] = [];
  if (params.clan1.length === 0 && params.team1.length === 0)
    missing.push(["clan1 or team1", null]);
  if (params.clan2.length === 0 && params.team2.length === 0)
    missing.push(["clan2 or team2", null]);
  if (missing.length > 0) throw new InvalidUrlParamsError(missing);
  return params;
}

/** The versus' URL parameters, in {@link VERSUS_PARAMETERS} order. */
export function versusSearchParams(params: VersusParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const name of VERSUS_PARAMETERS)
    for (const value of params[name]) search.append(name, String(value));
  return search;
}

/** The versus route's parameter names. */
export const VERSUS_URL_PARAMS: readonly string[] = VERSUS_PARAMETERS;

/**
 * The versus route's URL in canonical form.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalVersusSearch(
  search: URLSearchParams,
): URLSearchParams {
  return versusSearchParams(parseVersusParams(search));
}

/** The versus view's route (plan §11.1). */
export const VERSUS_PATH = "/versus";

/**
 * The versus view's link: its route with the parameters (legacy
 * `VersusUtil.apiParamsToUrlParams`).
 */
export function versusHref(contextPath: string, params: VersusParams): string {
  return `${contextPath}${VERSUS_PATH}?${versusSearchParams(params).toString()}`;
}

export interface VersusQuery {
  clan1?: number[];
  team1?: string[];
  clan2?: number[];
  team2?: string[];
  type?: VersusMatchType[];
}

/** The versus' request parameters (`matchType` is `type`); empty ones left out. */
export function versusApiQuery(params: VersusParams): VersusQuery {
  const query: VersusQuery = {};
  if (params.clan1.length > 0) query.clan1 = [...params.clan1];
  if (params.team1.length > 0) query.team1 = [...params.team1];
  if (params.clan2.length > 0) query.clan2 = [...params.clan2];
  if (params.team2.length > 0) query.team2 = [...params.team2];
  if (params.matchType.length > 0) query.type = [...params.matchType];
  return query;
}

/**
 * The versus' match type select value (legacy: the first type, "all" for
 * every type).
 */
export function versusMatchTypeValue(params: VersusParams): string {
  return params.matchType[0] ?? ALL_MATCH_TYPES;
}

/** The match type select's value of every type. */
export const ALL_MATCH_TYPES = "all";

/** A match type select's value as types: none for "all" or an unknown value. */
export function matchTypesOfValue(value: string): VersusMatchType[] {
  return MATCH_TYPES.filter((type) => type === value);
}
