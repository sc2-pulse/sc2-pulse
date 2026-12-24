import { createMemoryHistory } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { createAppRouter } from "./router";
import { testAppContext } from "./testing/appContext";

async function load(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter(testAppContext(), history);
  await router.load();
  return history;
}

// Every route with URL parameters replaces a valid non-canonical URL before
// loading; the rules are tested by the shared cases.
describe("canonical routes", () => {
  it.each([
    [
      "/ladder?teamType=arranged&queue=lotv_1v1&season=1&foo=1",
      "/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED&foo=1",
    ],
    [
      "/ladder/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED&sort=-rating",
      "/ladder/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED",
    ],
    [
      "/ladder/race?league=gold&season=1&queue=LOTV_1V1&teamType=ARRANGED",
      "/ladder/race?season=1&queue=LOTV_1V1&teamType=ARRANGED&league=GOLD",
    ],
    [
      "/stats/match-up?season=01&queue=LOTV_1V1&teamType=ARRANGED",
      "/stats/match-up?season=1&queue=LOTV_1V1&teamType=ARRANGED",
    ],
    [
      "/personal/ladder?region=EU&region=US&season=1&queue=LOTV_1V1&teamType=ARRANGED",
      "/personal/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU",
    ],
    ["/search/players?name=+Serral+", "/search/players?name=Serral"],
    [
      "/search/clans?region=&tagOrName=AURA&sort=-activeMembers",
      "/search/clans?tagOrName=AURA",
    ],
    [
      "/search/teams?league=GOLD&queue=LOTV_1V1&wins=",
      "/search/teams?queue=LOTV_1V1&league=GOLD&wins=",
    ],
    // required parameters: the bare route opens the default search
    ["/search/teams?foo=1", "/search/teams?queue=LOTV_1V1&league=BRONZE&foo=1"],
    ["/search/vods?mapId=07", "/search/vods?mapId=7"],
    // only empty fields: the bare route
    ["/search/vods?race=&mapId=", "/search/vods"],
    [
      "/stats/online?period=WEEK&to=1577836800000",
      "/stats/online?to=1577836800000&period=WEEK",
    ],
    ["/versus?clan2=2&clan1=1", "/versus?clan1=1&clan2=2"],
    [
      "/group/teams?clanId=1&characterId=1",
      "/group/teams?characterId=1&clanId=1",
    ],
    [
      "/team/history/teams?foo=1&teamLegacyUid=201-0-2-1.1.1",
      "/team/history/teams?teamLegacyUid=201-0-2-1.1.1&foo=1",
    ],
    [
      "/ladder?queue=lotv_1v1&season=1&teamType=ARRANGED#stats-race",
      "/ladder/race?season=1&queue=LOTV_1V1&teamType=ARRANGED",
    ],
    ["/search/players?name=+Serral#top", "/search/players?name=Serral#top"],
  ])("replaces %s with %s", async (path, canonical) => {
    const history = await load(path);

    expect(history.location.href).toBe(canonical);
    expect(history.length).toBe(1);
  });

  it.each([
    "/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED",
    // invalid: the route reports it
    "/ladder?season=x&queue=lotv_1v1&teamType=ARRANGED",
    "/versus?clan1=1",
    "/search/teams?league=GOLD",
    "/search/players",
    "/personal/settings?foo=1",
  ])("keeps %s", async (path) => {
    const history = await load(path);

    expect(history.location.href).toBe(path);
  });
});
