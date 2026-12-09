// Port of legacy static/script/SC2PulseAPI.js, the public API client of the
// util bundle (plan §9.4). Its names, parameters and results are an external
// contract. The app itself uses the typed client (client.ts).

import { SERVER_CONSTANTS } from "../config/serverConstants";
import { Cursor } from "../domain/cursor";
import type { CursorNavigation } from "../domain/cursor";
import type { NavigationDirection } from "../domain/enums";
import { SORTING_ORDER } from "../domain/enums";
import { SortParameter } from "../domain/sortParameter";
import { changedServerVersion } from "./middleware";

export const DEFAULT_PUBLIC_API_BASE_URL =
  "https://sc2pulse.nephest.com/sc2/api";

export interface UrlFetcher {
  fetch(url: string): Promise<Response>;
}

export interface Sc2PulseApiOptions {
  readonly baseUrl?: string | undefined;
  /** Usually the cross-tab rate limiter. */
  readonly requestRateLimiter: UrlFetcher;
  readonly beforeRequest?: (() => Promise<unknown>) | undefined;
  /** Added to cached requests and checked against responses. */
  readonly apiVersion?: string | undefined;
  /** Enables the version check; prefixes its error message. */
  readonly errorCodeOnInvalidVersion?: string | number | undefined;
}

interface ValidStatuses {
  readonly validStatuses?: readonly number[];
}

interface FullNamed {
  readonly fullName: string;
}

interface CursorParam {
  readonly direction: Pick<NavigationDirection, "relativePosition">;
  readonly token: string;
}

type Id = string | number;

export interface TeamGroupParameters {
  readonly ids?: readonly Id[] | null | undefined;
  readonly legacyUids?: readonly string[] | null | undefined;
  readonly fromSeason?: number | null | undefined;
  readonly toSeason?: number | null | undefined;
}

export interface TeamHistoryParameters {
  readonly legacyUids?: readonly string[] | null | undefined;
  readonly from?: Date | null | undefined;
  readonly to?: Date | null | undefined;
}

export interface CharacterGroupParameters {
  readonly characterIds?: readonly Id[] | null | undefined;
  readonly clanIds?: readonly Id[] | null | undefined;
  readonly proPlayerIds?: readonly Id[] | null | undefined;
  readonly accountIds?: readonly Id[] | null | undefined;
  readonly toonHandles?: readonly string[] | null | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function appendAll(
  params: URLSearchParams,
  name: string,
  values: readonly (Id | boolean)[] | null | undefined,
): void {
  if (values) for (const value of values) params.append(name, String(value));
}

function parameterString(params: URLSearchParams): string {
  return params.size > 0 ? "?" + params.toString() : "";
}

export class Sc2PulseApi {
  readonly #baseUrl: string;
  readonly #requestRateLimiter: UrlFetcher;
  readonly #beforeRequest: () => Promise<unknown>;
  readonly #apiVersion: string | undefined;
  readonly #errorCodeOnInvalidVersion: string | number | undefined;

  constructor({
    baseUrl = DEFAULT_PUBLIC_API_BASE_URL,
    requestRateLimiter,
    beforeRequest = () => Promise.resolve(),
    apiVersion,
    errorCodeOnInvalidVersion,
  }: Sc2PulseApiOptions) {
    this.#baseUrl = baseUrl;
    this.#requestRateLimiter = requestRateLimiter;
    this.#beforeRequest = beforeRequest;
    this.#apiVersion = apiVersion;
    this.#errorCodeOnInvalidVersion = errorCodeOnInvalidVersion;
  }

  /** Rejects (never throws) like the legacy async method. */
  verifyResponse(
    resp: Response,
    { validStatuses = [200] }: ValidStatuses = {},
  ): Promise<Response> {
    return Promise.resolve().then(() => {
      if (!validStatuses.includes(resp.status))
        throw new Error(`${String(resp.status)} ${resp.statusText}`);

      if (this.#errorCodeOnInvalidVersion != null)
        this.verifyResponseVersion(resp);
      return resp;
    });
  }

  verifyResponseVersion(resp: Response): void {
    if (changedServerVersion(resp.headers, this.#apiVersion) !== undefined)
      throw new Error(
        `${String(this.#errorCodeOnInvalidVersion)} API version has changed`,
      );
  }

  /** JSON body, null if the body isn't JSON or is error details. */
  async verifyJsonResponse(
    resp: Response,
    { validStatuses = [200] }: ValidStatuses = {},
  ): Promise<unknown> {
    const body = await (
      await this.verifyResponse(resp, { validStatuses })
    ).text();
    const json: unknown =
      body && (body.startsWith("{") || body.startsWith("["))
        ? JSON.parse(body)
        : null;
    return Sc2PulseApi.isErrorDetails(json) ? null : json;
  }

  async #fetch(url: string, options: ValidStatuses = {}): Promise<unknown> {
    await this.#beforeRequest();
    const resp = await this.#requestRateLimiter.fetch(url);
    return this.verifyJsonResponse(resp, options);
  }

  /** Problem details (`{status, type, ...}`). */
  static isErrorDetails(json: unknown): boolean {
    return isRecord(json) && json["status"] != null && json["type"] != null;
  }

  /** Splits params into batches executed in parallel; results are flattened. */
  static async batchExecute<P, R>(
    params: readonly P[] | null | undefined,
    batchSize: number,
    consumer: (batch: P[]) => Promise<R>,
  ): Promise<R | FlatArray<R[], 1>[]> {
    if (params == null || params.length === 0) return [];
    if (params.length <= batchSize) return consumer([...params]);

    const promises: Promise<R>[] = [];
    for (let i = 0; i < params.length; i += batchSize)
      promises.push(consumer(params.slice(i, i + batchSize)));
    const allBatchResults = await Promise.all(promises);
    return allBatchResults.flat();
  }

  getSeasons({ season }: { season?: number | null } = {}): Promise<unknown> {
    const params = new URLSearchParams();
    if (season != null) params.append("season", String(season));
    // Seasons are cached for a long time, avoid data of previous versions.
    if (this.#apiVersion != null) params.append("v", this.#apiVersion);
    return this.#fetch(this.#baseUrl + "/seasons" + parameterString(params));
  }

  getPatches({
    buildMin,
  }: { buildMin?: number | null } = {}): Promise<unknown> {
    const params = new URLSearchParams();
    if (buildMin != null) params.append("buildMin", String(buildMin));
    return this.#fetch(this.#baseUrl + "/patches" + parameterString(params));
  }

  /** The response's `navigation.cursors` holds the parsed cursors. */
  async getTeamLadder({
    queue,
    teamType,
    season,
    regions,
    leagues,
    sort = new SortParameter("rating", SORTING_ORDER.DESC),
    cursor,
  }: {
    queue?: FullNamed | null | undefined;
    teamType?: FullNamed | null | undefined;
    season?: number | null | undefined;
    regions?: readonly FullNamed[] | null | undefined;
    leagues?: readonly FullNamed[] | null | undefined;
    sort?: SortParameter | null | undefined;
    cursor?: CursorParam | null | undefined;
  } = {}): Promise<unknown> {
    const params = new URLSearchParams();
    if (queue != null) params.append("queue", queue.fullName);
    if (teamType != null) params.append("teamType", teamType.fullName);
    if (season != null) params.append("season", String(season));
    for (const region of regions ?? [])
      params.append("region", region.fullName);
    for (const league of leagues ?? [])
      params.append("league", league.fullName);
    if (cursor != null)
      params.append(cursor.direction.relativePosition, cursor.token);
    if (sort != null) params.append("sort", sort.toPrefixedString());

    const json = await this.#fetch(
      this.#baseUrl + "/teams" + parameterString(params),
    );
    const navigation = isRecord(json) ? json["navigation"] : undefined;
    // Legacy threw a TypeError for responses without navigation.
    if (!isRecord(navigation))
      throw new TypeError("No navigation in the team ladder response");
    navigation["cursors"] = Cursor.parseNavigation(
      toCursorNavigation(navigation),
    );
    return json;
  }

  static createTeamGroupParameters({
    ids,
    legacyUids,
    fromSeason,
    toSeason,
  }: TeamGroupParameters = {}): URLSearchParams {
    const params = new URLSearchParams();
    appendAll(params, "id", ids);
    appendAll(params, "teamLegacyUid", legacyUids);
    if (fromSeason != null) params.append("seasonMin", String(fromSeason));
    if (toSeason != null) params.append("seasonMax", String(toSeason));
    return params;
  }

  static createTeamHistoryParameters({
    legacyUids,
    from,
    to,
  }: TeamHistoryParameters = {}): URLSearchParams {
    const params = Sc2PulseApi.createTeamGroupParameters({ legacyUids });
    if (from) params.append("from", from.toISOString());
    if (to) params.append("to", to.toISOString());
    return params;
  }

  getTeamHistories({
    legacyUids,
    from,
    to,
    historyColumns,
    batchSize = SERVER_CONSTANTS.teamLegacyUidCountMax,
  }: TeamHistoryParameters & {
    historyColumns?: readonly FullNamed[] | null | undefined;
    batchSize?: number;
  } = {}): Promise<unknown> {
    return Sc2PulseApi.batchExecute(legacyUids, batchSize, (batch) => {
      const params = Sc2PulseApi.createTeamHistoryParameters({
        legacyUids: batch,
        from,
        to,
      });
      for (const column of historyColumns ?? [])
        params.append("history", column.fullName);
      return this.#fetch(
        this.#baseUrl + "/team-histories" + parameterString(params),
      );
    });
  }

  getTeamHistorySummaries({
    legacyUids,
    from,
    to,
    summaryColumns,
    batchSize = SERVER_CONSTANTS.teamLegacyUidCountMax,
  }: TeamHistoryParameters & {
    summaryColumns?: readonly FullNamed[] | null | undefined;
    batchSize?: number;
  } = {}): Promise<unknown> {
    return Sc2PulseApi.batchExecute(legacyUids, batchSize, (batch) => {
      const params = Sc2PulseApi.createTeamHistoryParameters({
        legacyUids: batch,
        from,
        to,
      });
      for (const column of summaryColumns ?? [])
        params.append("summary", column.fullName);
      return this.#fetch(
        this.#baseUrl + "/team-history-summaries" + parameterString(params),
      );
    });
  }

  async getTeams({
    ids,
    legacyUids,
    fromSeason,
    toSeason,
    last,
    idBatchSize = SERVER_CONSTANTS.teamIdCountMax,
    legacyUidBatchSize = last === true
      ? SERVER_CONSTANTS.lastTeamLegacyUidCountMax
      : SERVER_CONSTANTS.teamLegacyUidCountMax,
  }: TeamGroupParameters & {
    last?: boolean | null | undefined;
    idBatchSize?: number;
    legacyUidBatchSize?: number;
  } = {}): Promise<unknown[]> {
    const getBatch = (batch: TeamGroupParameters) => {
      const params = Sc2PulseApi.createTeamGroupParameters({
        ...batch,
        fromSeason,
        toSeason,
      });
      if (last != null) params.append("last", String(last));
      return this.#fetch(this.#baseUrl + "/teams" + parameterString(params));
    };
    const byIds =
      ids != null
        ? await Sc2PulseApi.batchExecute(ids, idBatchSize, (batch) =>
            getBatch({ ids: batch }),
          )
        : [];
    const byLegacyUids =
      legacyUids != null
        ? await Sc2PulseApi.batchExecute(
            legacyUids,
            legacyUidBatchSize,
            (batch) => getBatch({ legacyUids: batch }),
          )
        : [];
    const teams: unknown[] = [];
    return teams.concat(byIds, byLegacyUids);
  }

  static createCharacterGroupParameters({
    characterIds,
    clanIds,
    proPlayerIds,
    accountIds,
    toonHandles,
  }: CharacterGroupParameters = {}): URLSearchParams {
    const params = new URLSearchParams();
    appendAll(params, "characterId", characterIds);
    appendAll(params, "clanId", clanIds);
    appendAll(params, "proPlayerId", proPlayerIds);
    appendAll(params, "accountId", accountIds);
    appendAll(params, "toonHandle", toonHandles);
    return params;
  }

  getCharacterTeams({
    queue,
    season,
    races,
    limit,
    ...group
  }: CharacterGroupParameters & {
    queue?: FullNamed | null | undefined;
    season?: number | null | undefined;
    races?: readonly FullNamed[] | null | undefined;
    limit?: number | null | undefined;
  } = {}): Promise<unknown> {
    const params = Sc2PulseApi.createCharacterGroupParameters(group);
    if (queue != null) params.append("queue", queue.fullName);
    if (season != null) params.append("season", String(season));
    for (const race of races ?? []) params.append("race", race.fullName);
    if (limit != null) params.append("limit", String(limit));
    return this.#fetch(
      this.#baseUrl + "/character-teams" + parameterString(params),
    );
  }
}

function toCursorNavigation(
  navigation: Record<string, unknown>,
): CursorNavigation {
  const token = (value: unknown) => (typeof value === "string" ? value : null);
  return {
    before: token(navigation["before"]),
    after: token(navigation["after"]),
  };
}
