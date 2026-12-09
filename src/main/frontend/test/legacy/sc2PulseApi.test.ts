import { describe, expect, it } from "vitest";
import { Sc2PulseApi } from "../../core/api/sc2PulseApi";
import type { UrlFetcher } from "../../core/api/sc2PulseApi";
import { Cursor } from "../../core/domain/cursor";
import * as enums from "../../core/domain/enums";
import { SortParameter } from "../../core/domain/sortParameter";
import { loadLegacyScripts } from "./loadLegacyScripts";

type ApiMethod = (...args: never[]) => Promise<unknown>;
type LegacyApi = Record<string, ApiMethod>;
type LegacyEnums = Record<string, Record<string, unknown>>;

const legacy = loadLegacyScripts(
  ["enum.js", "EnumUtil.js", "SortParameter.js", "Cursor.js", "SC2PulseAPI.js"],
  [
    "SC2PulseAPI",
    "SortParameter",
    "Cursor",
    "REGION",
    "LEAGUE",
    "RACE",
    "TEAM_FORMAT",
    "TEAM_TYPE",
    "SORTING_ORDER",
    "NAVIGATION_DIRECTION",
    "TEAM_HISTORY_HISTORY_COLUMN",
    "TEAM_HISTORY_SUMMARY_COLUMN",
  ],
) as LegacyEnums & {
  SC2PulseAPI: new (options: object) => LegacyApi;
  SortParameter: new (field: string, order: unknown) => unknown;
  Cursor: new (token: string, direction: unknown) => unknown;
};

interface Recorded {
  readonly urls: string[];
}

type Responder = (url: string) => Response;

const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), init);

/** Echoes the request URL so batched results can be compared. */
const echo: Responder = (url) =>
  json(
    url.includes("/teams") && !url.includes("id=") && !url.includes("Uid=")
      ? { result: [url], navigation: { before: "b", after: "a" } }
      : [url],
  );

function fetcher(recorded: Recorded, respond: Responder): UrlFetcher {
  return {
    fetch: (url: string) => {
      recorded.urls.push(url);
      return Promise.resolve(respond(url));
    },
  };
}

function apis(respond: Responder = echo, version?: string) {
  const portRecorded: Recorded = { urls: [] };
  const legacyRecorded: Recorded = { urls: [] };
  const options = {
    baseUrl: "/sc2/api",
    apiVersion: version,
    errorCodeOnInvalidVersion: version === undefined ? undefined : 112233,
  };
  return {
    port: new Sc2PulseApi({
      ...options,
      requestRateLimiter: fetcher(portRecorded, respond),
    }),
    legacy: new legacy.SC2PulseAPI({
      ...options,
      requestRateLimiter: fetcher(legacyRecorded, respond),
    }),
    portRecorded,
    legacyRecorded,
  };
}

/** Same name in the legacy enum object. */
function legacyEnum(enumName: string, value: { readonly fullName: string }) {
  const values = legacy[enumName];
  if (values === undefined) throw new Error("No legacy enum " + enumName);
  return Object.values(values).find(
    (v) => (v as { fullName: string }).fullName === value.fullName,
  );
}

async function settle(promise: Promise<unknown>) {
  try {
    return { value: await promise };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

async function expectSame(
  method: string,
  portArgs: object,
  legacyArgs: object = portArgs,
  respond?: Responder,
  version?: string,
) {
  const api = apis(respond, version);
  const portMethod = Reflect.get(api.port, method) as ApiMethod;
  const legacyMethod = api.legacy[method];
  if (legacyMethod === undefined) throw new Error("No legacy " + method);
  const call = (fn: ApiMethod, target: object, args: object) =>
    settle(Reflect.apply(fn, target, [args]) as Promise<unknown>);
  const portResult = await call(portMethod, api.port, portArgs);
  const legacyResult = await call(legacyMethod, api.legacy, legacyArgs);
  expect(portResult).toEqual(legacyResult);
  expect(api.portRecorded.urls).toEqual(api.legacyRecorded.urls);
  return portResult;
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const uids = (count: number) =>
  ids(count).map((i) => `201-0-2-1.${String(i)}.1`);

describe("Sc2PulseApi", () => {
  it.each([{}, { season: 55 }])("getSeasons(%j) like legacy", async (args) => {
    await expectSame("getSeasons", args, args, echo, "1.2.3");
    await expectSame("getSeasons", args);
  });

  it.each([{}, { buildMin: 0 }, { buildMin: 12 }])(
    "getPatches(%j) like legacy",
    async (args) => {
      await expectSame("getPatches", args);
    },
  );

  it("getTeamLadder like legacy", async () => {
    const portArgs = {
      queue: enums.TEAM_FORMAT._1V1,
      teamType: enums.TEAM_TYPE.ARRANGED,
      season: 55,
      regions: [enums.REGION.EU, enums.REGION.US],
      leagues: [enums.LEAGUE.MASTER, enums.LEAGUE.GRANDMASTER],
      sort: new SortParameter("wins", enums.SORTING_ORDER.ASC),
      cursor: new Cursor("token", enums.NAVIGATION_DIRECTION.FORWARD),
    };
    const legacyArgs = {
      queue: legacyEnum("TEAM_FORMAT", portArgs.queue),
      teamType: legacyEnum("TEAM_TYPE", portArgs.teamType),
      season: 55,
      regions: portArgs.regions.map((r) => legacyEnum("REGION", r)),
      leagues: portArgs.leagues.map((l) => legacyEnum("LEAGUE", l)),
      sort: new legacy.SortParameter(
        "wins",
        legacyEnum("SORTING_ORDER", enums.SORTING_ORDER.ASC),
      ),
      cursor: new legacy.Cursor(
        "token",
        legacyEnum("NAVIGATION_DIRECTION", enums.NAVIGATION_DIRECTION.FORWARD),
      ),
    };
    const result = await expectSame("getTeamLadder", portArgs, legacyArgs);
    // Cursors are class instances with private fields; toEqual can't see them.
    expect(result).toMatchObject({
      value: {
        navigation: {
          cursors: {
            BACKWARD: { token: "b", direction: { fullName: "BACKWARD" } },
            FORWARD: { token: "a", direction: { fullName: "FORWARD" } },
          },
        },
      },
    });
    await expectSame("getTeamLadder", {}, {});
  });

  it.each([
    { ids: ids(600) },
    { legacyUids: uids(25), fromSeason: 50, toSeason: 55 },
    { ids: ids(3), legacyUids: uids(150), last: true },
    { ids: ids(5), idBatchSize: 2, legacyUids: uids(5), legacyUidBatchSize: 3 },
    { ids: [], legacyUids: [] },
    {},
  ])("getTeams(%j) like legacy", async (args) => {
    await expectSame("getTeams", args);
  });

  it.each(["getTeamHistories", "getTeamHistorySummaries"])(
    "%s like legacy",
    async (method) => {
      const columns =
        method === "getTeamHistories"
          ? Object.values(enums.TEAM_HISTORY_HISTORY_COLUMN).slice(0, 2)
          : Object.values(enums.TEAM_HISTORY_SUMMARY_COLUMN).slice(0, 2);
      const columnsKey =
        method === "getTeamHistories" ? "historyColumns" : "summaryColumns";
      const enumName =
        method === "getTeamHistories"
          ? "TEAM_HISTORY_HISTORY_COLUMN"
          : "TEAM_HISTORY_SUMMARY_COLUMN";
      const common = {
        legacyUids: uids(23),
        from: new Date("2025-01-01T00:00:00Z"),
        to: new Date("2025-02-01T00:00:00Z"),
      };
      await expectSame(
        method,
        { ...common, [columnsKey]: columns },
        {
          ...common,
          [columnsKey]: columns.map((c) => legacyEnum(enumName, c)),
        },
      );
      await expectSame(method, { legacyUids: uids(3), batchSize: 2 });
    },
  );

  it("getCharacterTeams like legacy", async () => {
    const group = {
      characterIds: [1, 2],
      clanIds: [3],
      proPlayerIds: [4],
      accountIds: [5],
      toonHandles: ["2-S2-1-1"],
      season: 55,
      limit: 10,
    };
    await expectSame(
      "getCharacterTeams",
      {
        ...group,
        queue: enums.TEAM_FORMAT._2V2,
        races: [enums.RACE.ZERG, enums.RACE.TERRAN],
      },
      {
        ...group,
        queue: legacyEnum("TEAM_FORMAT", enums.TEAM_FORMAT._2V2),
        races: [enums.RACE.ZERG, enums.RACE.TERRAN].map((r) =>
          legacyEnum("RACE", r),
        ),
      },
    );
    await expectSame("getCharacterTeams", { characterIds: [] });
  });

  it.each<[string, Responder]>([
    ["non-JSON body", () => new Response("plain")],
    ["empty body", () => new Response("")],
    ["error details", () => json({ status: 404, type: "about:blank" })],
    [
      "invalid status",
      () => new Response("[]", { status: 500, statusText: "Boom" }),
    ],
    [
      "changed version",
      () => json([], { headers: { "X-Application-Version": "2.0.0" } }),
    ],
    [
      "cached response of another version",
      () =>
        json([], {
          headers: {
            "X-Application-Version": "2.0.0",
            "Cache-Control": "max-age=3600",
          },
        }),
    ],
  ])("verifies a response with %s like legacy", async (_, respond) => {
    await expectSame("getPatches", {}, {}, respond, "1.2.3");
  });
});
