import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import { groupIds } from "../../core/domain/group";
import { recordingNavigation } from "../../core/services/testing/fakes";
import { createGroupActions } from "./actions";
import { groupUrlQuery } from "./urlQuery";

function setup(url: string) {
  const queryClient = new QueryClient();
  const navigation = recordingNavigation(url);
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("unexpected request")),
  });
  const { queryKey } = groupUrlQuery(client, new URLSearchParams("clanId=1"));
  queryClient.setQueryData(queryKey, {});
  return {
    actions: createGroupActions({ queryClient, client, navigation }),
    navigation,
    cached: () => queryClient.getQueryData(queryKey),
  };
}

describe("createGroupActions", () => {
  it.each(["/", "/group/teams?clanId=2", "/versus?clanId=1"])(
    "opens a group's Group tab from %s",
    (url) => {
      const { actions, navigation, cached } = setup(url);

      actions.open(groupIds({ clanId: [1] }));

      expect(navigation.calls).toEqual(["push: /group?clanId=1"]);
      expect(actions.getState().reopened).toBe(0);
      expect(cached()).toEqual({});
    },
  );

  it.each(["/group?clanId=1", "/group/teams?clanId=1"])(
    "starts the shown group over when it's opened again from %s",
    (url) => {
      const { actions, navigation, cached } = setup(url);

      actions.open(groupIds({ clanId: [1] }));

      expect(navigation.calls).toEqual(["push: /group?clanId=1"]);
      expect(actions.getState().reopened).toBe(1);
      expect(cached()).toBeUndefined();
    },
  );
});
