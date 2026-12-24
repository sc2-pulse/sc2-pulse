import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import { SIGNED_OUT_ACCOUNT } from "../../core/auth/myAccount";
import {
  characterQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import {
  CHARACTER_REPORTS_RESOURCE,
  characterReportsQuery,
  type LadderEvidenceVote,
  type LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import {
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
import { createCharacterActions } from "./actions";

const CHARACTER: LadderDistinctCharacter = {
  currentStats: {},
  previousStats: {},
  members: {
    character: {
      id: 7,
      accountId: 3,
      battlenetId: 7,
      realm: 1,
      region: "EU",
      name: "Name#1",
    },
    account: { id: 3, partition: "GLOBAL", battleTag: "Tag#1" },
  },
};

const DATE = "2020-01-01T00:00:00Z";
const REPORT: LadderPlayerCharacterReport = {
  member: CHARACTER.members,
  report: {
    id: 1,
    playerCharacterId: 7,
    type: "CHEATER",
    status: null,
    restrictions: false,
    archived: false,
    statusChangeDateTime: DATE,
  },
  evidence: [
    {
      evidence: {
        id: 10,
        playerCharacterReportId: 1,
        description: "evidence",
        archived: false,
        created: DATE,
        statusChangeDateTime: DATE,
      },
      votes: [],
    },
  ],
};
const VOTE: LadderEvidenceVote = {
  vote: {
    evidenceId: 10,
    evidenceCreated: DATE,
    voterAccountId: 2,
    vote: true,
    updated: DATE,
  },
};

let requests: string[];

beforeEach(() => {
  requests = [];
});

function setup(path = "/") {
  const queryClient = new QueryClient();
  const navigation = recordingNavigation(path);
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => {
      const { pathname } = new URL(request.url);
      requests.push(`${request.method} ${pathname}`);
      return Promise.resolve(
        pathname.includes("/vote/")
          ? Response.json([VOTE])
          : new Response(null, { status: 200 }),
      );
    },
  });
  const actions = createCharacterActions({
    queryClient,
    client,
    account: {
      ...SIGNED_OUT_ACCOUNT,
      reload: () => {
        requests.push("reload account");
        return Promise.resolve();
      },
    },
    runRequest: recordingRequests().run,
    navigation,
  });
  queryClient.setQueryData(characterQuery(client, 7).queryKey, CHARACTER);
  return { actions, client, navigation, queryClient };
}

describe("createCharacterActions", () => {
  it.each([
    ["/ladder/race", undefined, "/character/8"],
    ["/character/7", undefined, "/character/8"],
    ["/character/7/matches", undefined, "/character/8/matches"],
    ["/character/7/matches", "links", "/character/8/links"],
  ])("opens a character from %s, tab %s", (path, tab, opened) => {
    const { actions, navigation } = setup(path);

    actions.open(8, tab);

    expect(navigation.calls).toEqual([`push: ${opened}`]);
    expect(actions.getState().reopened).toBe(0);
  });

  it("starts the shown character over when it's opened again", () => {
    const { actions, navigation } = setup("/character/7/matches");
    expect(actions.shownCharacter()).toEqual(CHARACTER.members);

    actions.open(7, "links");

    expect(actions.shownCharacter()).toBeNull();
    expect(actions.getState().reopened).toBe(1);
    expect(navigation.calls).toEqual(["push: /character/7/links"]);
  });

  it.each(["/", "/character/8", "/character/x"])(
    "has no shown character at %s",
    (path) => {
      expect(setup(path).actions.shownCharacter()).toBeNull();
    },
  );

  it("follows and unfollows, reloading the signed-in account", async () => {
    const { actions } = setup();

    await actions.follow(3);
    await actions.unfollow(3);

    expect(requests).toEqual([
      "POST /api/my/following/3",
      "reload account",
      "DELETE /api/my/following/3",
      "reload account",
    ]);
  });

  it("updates the voted evidence in every list of reports", async () => {
    const { actions, client, queryClient } = setup();
    const { queryKey } = characterReportsQuery(client, [7, 8]);
    const allReportsKey = [CHARACTER_REPORTS_RESOURCE, "all"];
    for (const key of [queryKey, allReportsKey])
      queryClient.setQueryData(key, [REPORT]);

    await actions.vote(10, true);

    expect(requests).toEqual(["POST /api/character/report/vote/10/true"]);
    for (const key of [queryKey, allReportsKey])
      expect(
        queryClient.getQueryData<LadderPlayerCharacterReport[]>(key)?.[0]
          ?.evidence[0]?.votes,
      ).toEqual([VOTE]);
  });
});
