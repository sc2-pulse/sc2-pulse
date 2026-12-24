import { createMemoryHistory } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { createRouterNavigation, keepsScroll, isSubmitted } from "./navigation";

function bound(contextPath: string, initial: string, path = "/") {
  const history = createMemoryHistory({ initialEntries: [initial] });
  const navigation = createRouterNavigation(contextPath);
  navigation.bind({
    history,
    currentPath: () => path,
    currentSearch: () => new URLSearchParams(),
  });
  return { navigation, history };
}

describe("createRouterNavigation", () => {
  it("records a URL with the context path as a new entry", () => {
    const { navigation, history } = bound("/sc2", "/sc2/");

    navigation.prepareShow()(
      "/ladder",
      new URLSearchParams("season=1&region=EU"),
    );

    expect(history.location.href).toBe("/sc2/ladder?season=1&region=EU");
    expect(history.length).toBe(2);
  });

  it("replaces the entry when the URL is the current one", () => {
    const { navigation, history } = bound("", "/stats/online?to=1&period=DAY");

    navigation.prepareShow()(
      "/stats/online",
      new URLSearchParams("to=1&period=DAY"),
    );

    expect(history.location.href).toBe("/stats/online?to=1&period=DAY");
    expect(history.length).toBe(1);
  });

  it("marks the entries views record, not links", () => {
    const { navigation, history } = bound("", "/");

    navigation.prepareShow()("/ladder", new URLSearchParams("season=1"));
    expect(keepsScroll(history.location.state)).toBe(true);
    navigation.navigate("/settings");

    expect(keepsScroll(history.location.state)).toBe(false);
  });

  it("submits a form's URL as a new entry, the current one as the same entry", () => {
    const { navigation, history } = bound("/sc2", "/sc2/search/players");

    navigation.submit("/sc2/search/players?name=a");
    navigation.submit("/sc2/search/players?name=a");

    expect(history.location.href).toBe("/sc2/search/players?name=a");
    expect(history.length).toBe(2);
    expect(isSubmitted(history.location.state)).toBe(true);
    navigation.navigate("/sc2/settings");
    expect(isSubmitted(history.location.state)).toBe(false);
  });

  it("marks a link that keeps the scroll position", () => {
    const { navigation, history } = bound("", "/");

    navigation.navigate("/search/clans?region=EU", false, false);

    expect(keepsScroll(history.location.state)).toBe(true);
  });

  it.each([
    ["push", false],
    ["replace", true],
  ])(
    "records nothing after a navigation since the start (%s)",
    (_, replace) => {
      const { navigation, history } = bound("", "/search/players");

      const recordUrl = navigation.prepareShow();
      navigation.navigate("/settings", replace);
      recordUrl("/search/players", new URLSearchParams("name=a"));

      expect(history.location.href).toBe("/settings");
    },
  );

  it("writes no question mark without parameters", () => {
    const { navigation, history } = bound("", "/");

    navigation.prepareShow()("/search/vods", new URLSearchParams());

    expect(history.location.href).toBe("/search/vods");
  });

  it("navigates to full hrefs and reads the router's path", () => {
    const { navigation, history } = bound("", "/", "/ladder/race");

    navigation.navigate("/settings");
    navigation.navigate("/stats/online", true);

    expect(history.location.href).toBe("/stats/online");
    expect(history.length).toBe(2);
    expect(navigation.currentPath()).toBe("/ladder/race");
  });

  describe("overlays", () => {
    const isOverlayPath = (path: string) => path.startsWith("/character/");

    function overlayNavigation(initial: string) {
      const history = createMemoryHistory({ initialEntries: [initial] });
      const navigation = createRouterNavigation("/sc2", isOverlayPath);
      navigation.bind({
        history,
        currentPath: () => "/",
        currentSearch: () => new URLSearchParams(),
      });
      return { navigation, history };
    }

    it("closes back to the entry the overlays were opened from", () => {
      const { navigation, history } = overlayNavigation("/sc2/ladder?season=1");
      navigation.navigate("/sc2/search/players?name=a");

      navigation.prepareShow()("/character/1", new URLSearchParams());
      navigation.navigate("/sc2/character/1/matches");
      navigation.prepareShow()("/character/2/matches", new URLSearchParams());
      navigation.closeOverlay();

      expect(history.location.href).toBe("/sc2/search/players?name=a");
      expect(history.length).toBe(5);
    });

    it("closes a directly loaded overlay to the home route", () => {
      const { navigation, history } = overlayNavigation("/sc2/character/1");
      navigation.navigate("/sc2/character/1/teams");

      navigation.closeOverlay();

      expect(history.location.href).toBe("/sc2/");
      expect(history.length).toBe(3);
    });

    it("goes back in history", () => {
      const { navigation, history } = overlayNavigation("/sc2/ladder");
      navigation.navigate("/sc2/character/1");
      navigation.navigate("/sc2/character/2");

      navigation.back();

      expect(history.location.href).toBe("/sc2/character/1");
    });
  });

  it("refuses to navigate before the router exists", () => {
    const navigation = createRouterNavigation("");

    expect(() => {
      navigation.navigate("/");
    }).toThrow("Navigation before the router exists");
  });
});
