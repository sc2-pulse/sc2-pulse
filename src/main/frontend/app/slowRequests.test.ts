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
// Other queues: filters of the same queue share a stats request.
const OTHER_FILTER = FILTER.replace("1V1", "2V2");
const SHOWN_FILTER = FILTER.replace("1V1", "3V3");
const VERSUS = { clan1: [1], team1: [], clan2: [2], team2: [], matchType: [] };

const EMPTY_PAGE = { result: [], navigation: {} };
/** Answers by path; the others are empty lists. */
const RESPONSES: Readonly<Record<string, unknown>> = {
  "/api/clans": EMPTY_PAGE,
  "/api/matches": EMPTY_PAGE,
  "/api/entities": {},
  "/api/versus/common": { matches: EMPTY_PAGE },
};

/**
 * The app at "/". Requests sent between `hold` and `release` wait for `open`;
 * `failing` ones fail then.
 */
async function slowApp() {
  const gate = createGate();
  let held = false;
  let isFailing = false;
  const context = testAppContext({
    fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (held) {
        const isFailed = isFailing;
        await gate.opened;
        if (isFailed) return new Response(null, { status: 500 });
      }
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
    hold: ({ failing = false } = {}) => {
      held = true;
      isFailing = failing;
    },
    release: () => {
      held = false;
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

const params = (search: string) => new URLSearchParams(search);
const versus = (clanId: number) => ({ ...VERSUS, clan1: [clanId] });
const clanSearch = (tagOrName: string) => ({
  formParams: `tagOrName=${tagOrName}`,
  sort: new SortParameter("activeMembers", SORTING_ORDER.DESC),
  cursor: null,
});
const teamUid = (id: number) => `teamLegacyUid=201-0-2-1.${String(id)}.1`;

/** Two requests of the same view: the older and the newer one. */
const SUPERSEDED: readonly (readonly [string, Start, Start])[] = [
  [
    "ladder form",
    (context) => context.ladder.showForm(params(FILTER)),
    (context) => context.ladder.showForm(params(OTHER_FILTER)),
  ],
  [
    "ladder form, back to the shown page",
    (context) => context.ladder.showForm(params(FILTER)),
    (context) => context.ladder.showUrl(params(SHOWN_FILTER)),
  ],
  [
    "ladder page",
    (context) => context.ladder.showPage({ after: "a" }),
    (context) => context.ladder.showPage({ after: "b" }),
  ],
  [
    "following ladder",
    (context) => context.followingLadder.showForm(params(FILTER)),
    (context) => context.followingLadder.showForm(params(OTHER_FILTER)),
  ],
  [
    "online",
    (context) => context.online.showForm(params("to=2020-01-02&period=DAY")),
    (context) => context.online.showForm(params("to=2020-01-03&period=DAY")),
  ],
  [
    "player search",
    (context) => context.characterSearch.showForm(params("name=a")),
    (context) => context.characterSearch.showForm(params("name=b")),
  ],
  [
    "clan search",
    (context) => context.clanSearch.show(clanSearch("a")),
    (context) => context.clanSearch.show(clanSearch("b")),
  ],
  [
    "team search",
    (context) =>
      context.teamSearch.showForm(params("queue=LOTV_1V1&league=BRONZE")),
    (context) =>
      context.teamSearch.showForm(params("queue=LOTV_1V1&league=GOLD")),
  ],
  [
    "VOD search",
    (context) => context.vodSearch.show(params("race=ZERG")),
    (context) => context.vodSearch.show(params("race=TERRAN")),
  ],
  [
    "team history",
    (context) => context.teamMmr.showUrl(params(teamUid(1))),
    (context) => context.teamMmr.showUrl(params(teamUid(2))),
  ],
  [
    "character",
    (context) => context.character.open(1),
    (context) => context.character.open(2),
  ],
  [
    "group",
    (context) => context.group.open(groupIds({ clanId: [1] })),
    (context) => context.group.open(groupIds({ clanId: [2] })),
  ],
  [
    "versus",
    (context) => context.versus.open(versus(1)),
    (context) => context.versus.open(versus(3)),
  ],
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

  it.each(SUPERSEDED)(
    "%s: shows a failure, unless a newer request superseded it",
    async (_, startOlder, startNewer) => {
      for (const isSuperseded of [false, true]) {
        const app = await slowApp();
        await app.context.ladder.showUrl(params(SHOWN_FILTER));
        app.hold({ failing: true });

        const older = startOlder(app.context);
        // The requests are sent asynchronously.
        await new Promise((resolve) => setTimeout(resolve));
        app.release();
        if (isSuperseded) await startNewer(app.context);
        app.open();
        await older;

        const { error } = app.context.requestStatus.getState();
        if (isSuperseded) expect(error).toBeNull();
        else expect(error).toMatch(/^500/);
      }
    },
  );
});
