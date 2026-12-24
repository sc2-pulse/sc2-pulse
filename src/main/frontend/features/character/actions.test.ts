import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import {
  characterQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import { recordingNavigation } from "../../core/services/testing/fakes";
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

function setup(path = "/") {
  const queryClient = new QueryClient();
  const navigation = recordingNavigation(path);
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests")),
  });
  const actions = createCharacterActions({
    queryClient,
    client,
    navigation,
  });
  queryClient.setQueryData(characterQuery(client, 7).queryKey, CHARACTER);
  return { actions, navigation };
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
});
