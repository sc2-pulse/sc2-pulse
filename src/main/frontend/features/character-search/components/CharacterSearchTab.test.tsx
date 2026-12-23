import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createMyAccount } from "../../../core/auth/myAccount";
import {
  characterSearchQuery,
  type LadderDistinctCharacter,
} from "../../../core/queries/characters";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { CharacterOpenerProvider } from "../../../ui/characterOpener";
import { NavigatorProvider } from "../../../ui/links";
import { MyAccountProvider } from "../../../ui/myAccount";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { CharacterSearchTab } from "./CharacterSearchTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CONFIG = testRuntimeConfig({ contextPath: "/sc2" });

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
let submitted: string[];
let errors: unknown[];
// Accounts the signed-in account follows; null if signed out.
let following: readonly number[] | null;

beforeEach(() => {
  openedCharacters = [];
  submitted = [];
  errors = [];
  following = null;
});

const CLIENT = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: () => Promise.reject(new Error("no requests")),
});

function myAccount() {
  return createMyAccount(
    CLIENT,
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

/** The tab at `?name=Name` with its characters loaded; null: the bare route. */
function renderTab(
  characters: readonly LadderDistinctCharacter[] | null,
  storage = new MemoryStorage(),
) {
  const queryClient = new QueryClient();
  if (characters !== null)
    queryClient.setQueryData(
      characterSearchQuery(CLIENT, "Name").queryKey,
      characters,
    );
  const account = myAccount();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={CLIENT}>
          <NavigatorProvider
            navigate={(href, options) => {
              if (options?.submitted === true) submitted.push(href);
            }}
          >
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
          </NavigatorProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </RuntimeConfigProvider>
  );
  render(
    <CharacterSearchTab
      search={characters === null ? "" : "?name=Name"}
      showError={(error) => {
        errors.push(error);
      }}
    />,
    { wrapper },
  );
}

function rows() {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}

describe("CharacterSearchTab", () => {
  it("submits the typed name's URL and shows no result on the bare route", async () => {
    const user = userEvent.setup();
    renderTab(null);

    await user.type(screen.getByRole("searchbox"), " [[clan ");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submitted).toEqual(["/sc2/search/players?name=%5Bclan%5D"]);
    expect(document.getElementById("search-result-all")).toHaveClass("d-none");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("reports a blank name without changing the URL", async () => {
    const user = userEvent.setup();
    renderTab([character(1, "Tag#1", 4500)]);

    await user.type(screen.getByRole("searchbox"), " {Enter}");

    expect(errors.map(String)).toEqual([
      expect.stringContaining("Invalid parameters: name= "),
    ]);
    expect(submitted).toEqual([]);
    expect(rows()).toHaveLength(1);
  });

  it("shows characters with previous season stats grayed out", () => {
    renderTab([character(1, "Tag#1", null), character(2, "Tag#2", 4500)]);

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
      [character(1, "Tag#1", null), character(2, "Tag#2", 4500)],
      new MemoryStorage({ "player-search-stats-include-previous": "false" }),
    );

    expect(
      rows().map((row) => within(row).getAllByRole("cell")[4]?.textContent),
    ).toEqual(["4500", ""]);
  });

  it("hides fake BattleTags", () => {
    renderTab([character(1, "f#1", 4500)]);

    expect(screen.getByText("f#1")).toHaveClass("d-none");
  });

  it("opens the character view and highlights followed players", async () => {
    const user = userEvent.setup();
    following = [2];
    renderTab([character(1, "Tag#1", 4500), character(2, "Tag#2", 4000)]);

    const [notFollowed, followed] = screen.getAllByRole("link");
    if (notFollowed === undefined || followed === undefined)
      throw new Error("two links expected");
    expect(notFollowed).toHaveAttribute("href", "/sc2/character/1");
    expect(notFollowed).not.toHaveClass("text-success");
    expect(followed).toHaveClass("text-success");

    await user.click(notFollowed);

    expect(openedCharacters).toEqual([1]);
  });
});
