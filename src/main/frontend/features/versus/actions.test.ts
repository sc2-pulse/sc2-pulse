import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import { recordingNavigation } from "../../core/services/testing/fakes";
import { createVersusActions } from "./actions";
import { versusUrlQuery } from "./urlQuery";

const PARAMS = {
  clan1: [1],
  team1: [],
  clan2: [2],
  team2: [],
  matchType: [],
};

function setup(url: string) {
  const queryClient = new QueryClient();
  const navigation = recordingNavigation(url);
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("unexpected request")),
  });
  const { queryKey } = versusUrlQuery(
    client,
    new URLSearchParams("clan1=1&clan2=2"),
  );
  queryClient.setQueryData(queryKey, {});
  return {
    actions: createVersusActions({ queryClient, client, navigation }),
    navigation,
    cached: () => queryClient.getQueryData(queryKey),
  };
}

describe("createVersusActions", () => {
  it.each(["/", "/versus?clan1=1&clan2=2&matchType=_1V1"])(
    "opens a versus from %s",
    (url) => {
      const { actions, navigation, cached } = setup(url);

      actions.open(PARAMS);

      expect(navigation.calls).toEqual(["push: /versus?clan1=1&clan2=2"]);
      expect(actions.getState().reopened).toBe(0);
      expect(cached()).toEqual({});
    },
  );

  it("starts the shown versus over when it's opened again", () => {
    const { actions, navigation, cached } = setup("/versus?clan1=1&clan2=2");

    actions.open(PARAMS);

    expect(navigation.calls).toEqual(["push: /versus?clan1=1&clan2=2"]);
    expect(actions.getState().reopened).toBe(1);
    expect(cached()).toBeUndefined();
  });
});
