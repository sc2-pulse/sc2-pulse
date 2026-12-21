// The route data block (plan §11.4): API bodies the server loaded for the
// page's head tags (Java `AppPageService`), embedded because the page's first
// load requests them anyway. Each entry has the canonical search of the
// route it was loaded for; the app parses it like the route's URL.

import type { LadderDistinctCharacter } from "./characters";
import type { GroupEntities } from "./group";
import type { LadderTeam } from "./teams";

export const ROUTE_DATA_ELEMENT_ID = "sc2pulse-route-data";

export interface RouteDataEntry<T> {
  /** The route's canonical search, without "?". */
  readonly search: string;
  /** The API's response body. */
  readonly body: T;
}

export interface RouteData {
  /** Epoch millis of the server's load. */
  readonly loadedAt: number;
  /** `/api/characters?characterId` of `/character/{id}`. */
  readonly character?: RouteDataEntry<readonly LadderDistinctCharacter[]>;
  /** `/api/entities` of `/group`. */
  readonly groupEntities?: RouteDataEntry<GroupEntities>;
  /** `/api/teams?last` of `/team/history`. */
  readonly lastTeams?: RouteDataEntry<readonly LadderTeam[]>;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function entry<T>(
  value: unknown,
  isBody: (body: unknown) => body is T,
): RouteDataEntry<T> | undefined {
  if (
    !isRecord(value) ||
    typeof value["search"] !== "string" ||
    !isBody(value["body"])
  )
    return undefined;
  return { search: value["search"], body: value["body"] };
}

// Structure checks only: the bodies are the API's, whose responses the
// backend ITs validate against the API contract.
const isCharacters = (
  body: unknown,
): body is readonly LadderDistinctCharacter[] =>
  Array.isArray(body) &&
  body.every(
    (character) => isRecord(character) && isRecord(character["members"]),
  );
const isGroupEntities = (body: unknown): body is GroupEntities =>
  isRecord(body) &&
  ["characters", "clans", "proPlayers", "accounts"].every(
    (name) => body[name] === undefined || Array.isArray(body[name]),
  );
const isTeams = (body: unknown): body is readonly LadderTeam[] =>
  Array.isArray(body) && body.every(isRecord);

/**
 * @returns the block's entries; null if it isn't a route data block, its
 * invalid entries left out
 */
export function parseRouteData(json: string): RouteData | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value["loadedAt"] !== "number") return null;
  const character = entry(value["character"], isCharacters);
  const groupEntities = entry(value["groupEntities"], isGroupEntities);
  const lastTeams = entry(value["lastTeams"], isTeams);
  return {
    loadedAt: value["loadedAt"],
    ...(character === undefined ? {} : { character }),
    ...(groupEntities === undefined ? {} : { groupEntities }),
    ...(lastTeams === undefined ? {} : { lastTeams }),
  };
}
