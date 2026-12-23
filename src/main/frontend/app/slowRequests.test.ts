import { createMemoryHistory } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { SORTING_ORDER } from "../core/domain/enums";
import { groupIds } from "../core/domain/group";
import { SortParameter } from "../core/domain/sortParameter";
import { createGate } from "../core/services/testing/fakes";
import type { AppContext } from "./AppProviders";
import { createAppRouter } from "./router";
import { testAppContext } from "./testing/appContext";

const FILTER = "season=1&queue=LOTV_1V1&teamType=ARRANGED";
const VERSUS = { clan1: [1], team1: [], clan2: [2], team2: [], matchType: [] };

const EMPTY_PAGE = { result: [], navigation: {} };
/** Answers by path; the others are empty lists. */
const RESPONSES: Readonly<Record<string, unknown>> = {
  "/api/clans": EMPTY_PAGE,
  "/api/matches": EMPTY_PAGE,
  "/api/entities": {},
  "/api/versus/common": { matches: EMPTY_PAGE },
};

/** The app at "/", its requests held back by the gate once `hold` is called. */
async function slowApp() {
  const gate = createGate();
  let held = false;
  const context = testAppContext({
    fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (held) await gate.opened;
      const isLadder =
        url.pathname === "/api/teams" && !url.searchParams.has("recent");
      return Response.json(
        isLadder ? EMPTY_PAGE : (RESPONSES[url.pathname] ?? []),
      );
    },
  });
  const history = createMemoryHistory({ initialEntries: ["/"] });
  await createAppRouter(context, history).load();
  return {
    context,
    history,
    open: gate.open,
    hold: () => {
      held = true;
    },
  };
}

type Start = (context: AppContext) => Promise<void>;

const REQUESTS: readonly (readonly [string, string, Start])[] = [
  [
    "ladder form",
    "/ladder",
    (context) => context.ladder.showForm(new URLSearchParams(FILTER)),
  ],
  [
    "ladder page",
    "/ladder",
    (context) => context.ladder.showPage({ after: "a" }),
  ],
  [
    "following ladder",
    "/personal/ladder",
    (context) => context.followingLadder.showForm(new URLSearchParams(FILTER)),
  ],
  [
    "online",
    "/stats/online",
    (context) =>
      context.online.showForm(new URLSearchParams("to=2020-01-02&period=DAY")),
  ],
  [
    "player search",
    "/search/players",
    (context) =>
      context.characterSearch.showForm(new URLSearchParams("name=a")),
  ],
  [
    "clan search",
    "/search/clans",
    (context) =>
      context.clanSearch.show({
        formParams: "region=EU",
        sort: new SortParameter("activeMembers", SORTING_ORDER.DESC),
        cursor: null,
      }),
  ],
  [
    "team search",
    "/search/teams",
    (context) =>
      context.teamSearch.showForm(
        new URLSearchParams("queue=LOTV_1V1&league=BRONZE"),
      ),
  ],
  [
    "VOD search",
    "/search/vods",
    (context) => context.vodSearch.show(new URLSearchParams("race=ZERG")),
  ],
  ["character", "/character/1", (context) => context.character.open(1)],
  [
    "group",
    "/group",
    (context) => context.group.open(groupIds({ clanId: [1] })),
  ],
  ["versus", "/versus", (context) => context.versus.open(VERSUS)],
];

describe("slow requests", () => {
  it.each(REQUESTS)(
    "%s: records %s, unless the user left meanwhile",
    async (_, path, start) => {
      for (const isLeaving of [false, true]) {
        const app = await slowApp();
        // The page to paginate.
        await app.context.ladder.showUrl(new URLSearchParams(FILTER));
        app.hold();

        const request = start(app.context);
        if (isLeaving) app.context.navigation.navigate("/settings");
        app.open();
        await request;

        expect(app.context.requestStatus.getState().error).toBeNull();
        expect(app.history.location.pathname).toBe(
          isLeaving ? "/settings" : path,
        );
      }
    },
  );
});
