import { describe, expect, it } from "vitest";
import { Cursor } from "../domain/cursor";
import {
  LEAGUE,
  NAVIGATION_DIRECTION,
  RACE,
  REGION,
  SORTING_ORDER,
  TEAM_FORMAT,
  TEAM_HISTORY_HISTORY_COLUMN,
  TEAM_HISTORY_SUMMARY_COLUMN,
  TEAM_TYPE,
} from "../domain/enums";
import { SortParameter } from "../domain/sortParameter";
import { Sc2PulseApi } from "./sc2PulseApi";

const BASE_URL = "/sc2/api";
const VERSION_ERROR_CODE = 112233;

const json = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), init);

/** Answers with the request's URL, so batched results can be checked. */
const echo = (url: string) => json([url]);

function createApi(
  respond: (url: string) => Response = echo,
  apiVersion?: string,
) {
  const urls: string[] = [];
  const api = new Sc2PulseApi({
    baseUrl: BASE_URL,
    apiVersion,
    errorCodeOnInvalidVersion:
      apiVersion === undefined ? undefined : VERSION_ERROR_CODE,
    requestRateLimiter: {
      fetch: (url) => {
        urls.push(url);
        return Promise.resolve(respond(url));
      },
    },
  });
  return { api, urls };
}

/** Batches: the ids of every request, and its other parameters. */
function batches(urls: readonly string[], idParameter: string) {
  return urls.map((url) => {
    const params = new URLSearchParams(url.substring(url.indexOf("?")));
    const ids = params.getAll(idParameter);
    params.delete(idParameter);
    return { ids, otherParameters: params.toString() };
  });
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const uids = (count: number) =>
  ids(count).map((i) => `201-0-2-1.${String(i)}.1`);

describe("Sc2PulseApi", () => {
  it.each([
    [{}, undefined, "/seasons"],
    [{ season: 55 }, undefined, "/seasons?season=55"],
    // seasons are cached for a long time, per version
    [{}, "1.2.3", "/seasons?v=1.2.3"],
    [{ season: 55 }, "1.2.3", "/seasons?season=55&v=1.2.3"],
  ])("getSeasons(%j) of version %s", async (args, version, url) => {
    const { api, urls } = createApi(echo, version);
    expect(await api.getSeasons(args)).toEqual([BASE_URL + url]);
    expect(urls).toEqual([BASE_URL + url]);
  });

  it.each([
    [{}, "/patches"],
    [{ buildMin: 0 }, "/patches?buildMin=0"],
    [{ buildMin: 12 }, "/patches?buildMin=12"],
  ])("getPatches(%j)", async (args, url) => {
    const { api } = createApi();
    expect(await api.getPatches(args)).toEqual([BASE_URL + url]);
  });

  describe("getTeamLadder", () => {
    const ladder = () =>
      json({ result: [], navigation: { before: "b", after: "a" } });

    it("sends every filter, the cursor and the sort", async () => {
      const { api, urls } = createApi(ladder);
      await api.getTeamLadder({
        queue: TEAM_FORMAT._1V1,
        teamType: TEAM_TYPE.ARRANGED,
        season: 55,
        regions: [REGION.EU, REGION.US],
        leagues: [LEAGUE.MASTER, LEAGUE.GRANDMASTER],
        sort: new SortParameter("wins", SORTING_ORDER.ASC),
        cursor: new Cursor("token", NAVIGATION_DIRECTION.FORWARD),
      });
      expect(urls).toEqual([
        BASE_URL +
          "/teams?queue=LOTV_1V1&teamType=ARRANGED&season=55&region=EU&region=US" +
          "&league=MASTER&league=GRANDMASTER&after=token&sort=wins",
      ]);
    });

    it("sorts by rating by default and adds parsed cursors", async () => {
      const { api, urls } = createApi(ladder);
      expect(await api.getTeamLadder()).toMatchObject({
        result: [],
        navigation: {
          before: "b",
          after: "a",
          cursors: {
            BACKWARD: { token: "b", direction: { fullName: "BACKWARD" } },
            FORWARD: { token: "a", direction: { fullName: "FORWARD" } },
          },
        },
      });
      expect(urls).toEqual([BASE_URL + "/teams?sort=-rating"]);
    });
  });

  describe("getTeams", () => {
    it("batches ids, then legacy uids, and joins the results", async () => {
      const { api, urls } = createApi();
      const teams = await api.getTeams({
        ids: ids(5),
        idBatchSize: 2,
        legacyUids: uids(5),
        legacyUidBatchSize: 3,
      });
      expect(urls).toEqual(
        [
          "?id=1&id=2",
          "?id=3&id=4",
          "?id=5",
          "?teamLegacyUid=201-0-2-1.1.1&teamLegacyUid=201-0-2-1.2.1&teamLegacyUid=201-0-2-1.3.1",
          "?teamLegacyUid=201-0-2-1.4.1&teamLegacyUid=201-0-2-1.5.1",
        ].map((query) => BASE_URL + "/teams" + query),
      );
      expect(teams).toEqual(urls);
    });

    it("has default batch sizes and sends the seasons", async () => {
      const byIds = createApi();
      await byIds.api.getTeams({ ids: ids(600) });
      expect(batches(byIds.urls, "id").map((b) => b.ids.length)).toEqual([
        250, 250, 100,
      ]);

      const byUids = createApi();
      await byUids.api.getTeams({
        legacyUids: uids(25),
        fromSeason: 50,
        toSeason: 55,
      });
      expect(batches(byUids.urls, "teamLegacyUid")).toEqual(
        [
          [0, 10],
          [10, 20],
          [20, 25],
        ].map(([from, to]) => ({
          ids: uids(25).slice(from, to),
          otherParameters: "seasonMin=50&seasonMax=55",
        })),
      );
    });

    it("has larger batches of last teams", async () => {
      const { api, urls } = createApi();
      await api.getTeams({ ids: ids(3), legacyUids: uids(150), last: true });
      expect(urls[0]).toBe(BASE_URL + "/teams?id=1&id=2&id=3&last=true");
      expect(
        batches(urls.slice(1), "teamLegacyUid").map((b) => [
          b.ids.length,
          b.otherParameters,
        ]),
      ).toEqual([
        [100, "last=true"],
        [50, "last=true"],
      ]);
    });

    it.each([{}, { ids: [], legacyUids: [] }])(
      "requests nothing for %j",
      async (args) => {
        const { api, urls } = createApi();
        expect(await api.getTeams(args)).toEqual([]);
        expect(urls).toEqual([]);
      },
    );
  });

  describe("team histories", () => {
    const from = new Date("2025-01-01T00:00:00Z");
    const to = new Date("2025-02-01T00:00:00Z");
    const PERIOD =
      "from=2025-01-01T00%3A00%3A00.000Z&to=2025-02-01T00%3A00%3A00.000Z";

    it("getTeamHistories", async () => {
      const { api, urls } = createApi();
      const histories = await api.getTeamHistories({
        legacyUids: uids(23),
        from,
        to,
        historyColumns: [
          TEAM_HISTORY_HISTORY_COLUMN.TIMESTAMP,
          TEAM_HISTORY_HISTORY_COLUMN.RATING,
        ],
      });
      expect(histories).toEqual(urls);
      expect(urls[0]).toMatch(/^\/sc2\/api\/team-histories\?/);
      expect(batches(urls, "teamLegacyUid")).toEqual(
        [
          [0, 10],
          [10, 20],
          [20, 23],
        ].map(([start, end]) => ({
          ids: uids(23).slice(start, end),
          otherParameters: PERIOD + "&history=TIMESTAMP&history=RATING",
        })),
      );
    });

    it("getTeamHistorySummaries", async () => {
      const { api, urls } = createApi();
      await api.getTeamHistorySummaries({
        legacyUids: uids(3),
        from,
        to,
        summaryColumns: [
          TEAM_HISTORY_SUMMARY_COLUMN.GAMES,
          TEAM_HISTORY_SUMMARY_COLUMN.RATING_LAST,
        ],
        batchSize: 2,
      });
      expect(urls[0]).toMatch(/^\/sc2\/api\/team-history-summaries\?/);
      expect(batches(urls, "teamLegacyUid")).toEqual(
        [uids(2), uids(3).slice(2)].map((batch) => ({
          ids: batch,
          otherParameters: PERIOD + "&summary=GAMES&summary=RATING_LAST",
        })),
      );
    });
  });

  it("getCharacterTeams", async () => {
    const { api, urls } = createApi();
    await api.getCharacterTeams({
      characterIds: [1, 2],
      clanIds: [3],
      proPlayerIds: [4],
      accountIds: [5],
      toonHandles: ["2-S2-1-1"],
      season: 55,
      limit: 10,
      queue: TEAM_FORMAT._2V2,
      races: [RACE.ZERG, RACE.TERRAN],
    });
    await api.getCharacterTeams({ characterIds: [] });
    expect(urls).toEqual([
      BASE_URL +
        "/character-teams?characterId=1&characterId=2&clanId=3&proPlayerId=4" +
        "&accountId=5&toonHandle=2-S2-1-1&queue=LOTV_2V2&season=55" +
        "&race=ZERG&race=TERRAN&limit=10",
      BASE_URL + "/character-teams",
    ]);
  });

  describe("responses", () => {
    it.each([
      ["a non-JSON body", () => new Response("plain")],
      ["an empty body", () => new Response("")],
      ["error details", () => json({ status: 404, type: "about:blank" })],
    ])("with %s are null", async (_, respond) => {
      const { api } = createApi(respond, "1.2.3");
      expect(await api.getPatches()).toBeNull();
    });

    it("with an invalid status are rejected", async () => {
      const { api } = createApi(
        () => new Response("[]", { status: 500, statusText: "Boom" }),
        "1.2.3",
      );
      await expect(api.getPatches()).rejects.toThrow(/^500 Boom$/);
    });

    it("of another version are rejected, unless they are cached", async () => {
      const headers = { "X-Application-Version": "2.0.0" };
      const changed = createApi(() => json([], { headers }), "1.2.3");
      await expect(changed.api.getPatches()).rejects.toThrow(
        "112233 API version has changed",
      );

      const cached = createApi(
        () =>
          json([], {
            headers: { ...headers, "Cache-Control": "max-age=3600" },
          }),
        "1.2.3",
      );
      expect(await cached.api.getPatches()).toEqual([]);
    });
  });
});
