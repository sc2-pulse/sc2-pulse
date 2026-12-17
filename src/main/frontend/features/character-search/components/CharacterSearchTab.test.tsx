import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createMyAccount } from "../../../core/auth/myAccount";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { CharacterOpenerProvider } from "../../../ui/characterOpener";
import { MyAccountProvider } from "../../../ui/myAccount";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type {
  CharacterSearchController,
  CharacterSearchResult,
} from "../controller";
import { CharacterSearchTab } from "./CharacterSearchTab";

const CONFIG: RuntimeConfig = {
  contextPath: "/sc2",
  applicationVersion: "1",
  debug: false,
  authenticatedName: null,
  roles: [],
  sessionTimeoutSeconds: 1800,
  alternativeUpdateRegions: [],
  matchBatchSize: 10,
  patchLastBuild: 0,
  streamServices: [],
  battleNetGlobalLoginEnabled: false,
};

function character(
  id: number,
  battleTag: string,
  currentRating: number | null,
): LadderDistinctCharacter {
  return {
    leagueMax: 5,
    ratingMax: 5000,
    totalGamesPlayed: 300,
    currentStats: { rating: currentRating, gamesPlayed: 30 },
    previousStats: { rating: 4000, gamesPlayed: 40 },
    members: {
      character: {
        id,
        accountId: id,
        battlenetId: id,
        realm: 1,
        region: "EU",
        name: `Name${String(id)}#1`,
      },
      account: { id, partition: "GLOBAL", battleTag },
      raceGames: { ZERG: 10 },
    },
  };
}

let openedCharacters: number[];
// Accounts the signed-in account follows; null if signed out.
let following: readonly number[] | null;

beforeEach(() => {
  openedCharacters = [];
  following = null;
});

function myAccount() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests")),
  });
  return createMyAccount(
    client,
    following === null
      ? null
      : {
          account: { id: 100, partition: "GLOBAL", battleTag: "Me#1" },
          roles: ["USER"],
          characters: [],
          accountFollowings: following.map((followingAccountId) => ({
            accountId: 100,
            followingAccountId,
          })),
          followingCharacters: [],
        },
  );
}

function renderTab(
  shown: CharacterSearchResult | null,
  storage = new MemoryStorage(),
) {
  const controller: CharacterSearchController = {
    showParams: vi.fn<CharacterSearchController["showParams"]>(() =>
      Promise.resolve(),
    ),
    getShown: () => shown,
    subscribe: () => () => undefined,
  };
  const account = myAccount();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <MyAccountProvider account={account}>
          <CharacterOpenerProvider
            open={(characterId) => {
              openedCharacters.push(characterId);
            }}
          >
            {children}
          </CharacterOpenerProvider>
        </MyAccountProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  render(<CharacterSearchTab controller={controller} />, { wrapper });
  return controller;
}

function rows() {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}

describe("CharacterSearchTab", () => {
  it("searches the typed name and hides the result until one is shown", async () => {
    const user = userEvent.setup();
    const controller = renderTab(null);

    await user.type(screen.getByRole("searchbox"), "Serral");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(
      vi
        .mocked(controller.showParams)
        .mock.calls.map(([params]) => params.toString()),
    ).toEqual(["name=Serral"]);
    expect(document.getElementById("search-result-all")).toHaveClass("d-none");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows characters with previous season stats grayed out", () => {
    renderTab({
      name: "Name",
      characters: [character(1, "Tag#1", null), character(2, "Tag#2", 4500)],
    });

    expect(document.getElementById("search-result-all")).not.toHaveClass(
      "d-none",
    );
    const [previous, current] = rows();
    if (previous === undefined || current === undefined)
      throw new Error("two rows expected");
    expect(
      within(previous)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["", "", "5000", "300", "4000", "40", "Name1Tag#1"]);
    expect(within(previous).getByText("4000")).toHaveClass("text-secondary");
    expect(within(current).getByText("4500")).not.toHaveClass("text-secondary");
  });

  it("shows current stats only, by current rating, when previous stats are excluded", () => {
    renderTab(
      {
        name: "Name",
        characters: [character(1, "Tag#1", null), character(2, "Tag#2", 4500)],
      },
      new MemoryStorage({ "player-search-stats-include-previous": "false" }),
    );

    expect(
      rows().map((row) => within(row).getAllByRole("cell")[4]?.textContent),
    ).toEqual(["4500", ""]);
  });

  it("hides fake BattleTags", () => {
    renderTab({ name: "f", characters: [character(1, "f#1", 4500)] });

    expect(screen.getByText("f#1")).toHaveClass("d-none");
  });

  it("opens the character view and highlights followed players", async () => {
    const user = userEvent.setup();
    following = [2];
    renderTab({
      name: "Name",
      characters: [character(1, "Tag#1", 4500), character(2, "Tag#2", 4000)],
    });

    const [notFollowed, followed] = screen.getAllByRole("link");
    if (notFollowed === undefined || followed === undefined)
      throw new Error("two links expected");
    expect(notFollowed).toHaveAttribute(
      "href",
      "/sc2/?type=character&id=1&m=1",
    );
    expect(notFollowed).not.toHaveClass("text-success");
    expect(followed).toHaveClass("text-success");

    await user.click(notFollowed);

    expect(openedCharacters).toEqual([1]);
  });
});
