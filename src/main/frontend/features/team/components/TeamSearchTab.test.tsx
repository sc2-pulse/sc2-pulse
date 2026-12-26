import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { NavigatorProvider } from "../../../ui/links";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { parseTeamSearchParams } from "../model";
import { teamSearchQuery } from "../urlQuery";
import { TeamSearchTab } from "./TeamSearchTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CONFIG = testRuntimeConfig({ contextPath: "/sc2" });

const LOADED_AT = Date.parse("2020-01-15T00:00:00Z");

function member(
  id: number,
  restrictions: boolean | null = null,
): LadderTeamMember {
  return {
    character: {
      id,
      accountId: id,
      battlenetId: id,
      name: `player${String(id)}#1`,
      realm: 1,
      region: "EU",
    },
    account: { id, battleTag: `tag${String(id)}#1`, partition: "GLOBAL" },
    raceGames: { ZERG: 10 },
    restrictions,
  };
}

const TEAM: LadderTeam = {
  id: 1,
  rating: 1250,
  wins: 30,
  losses: 10,
  ties: 1,
  divisionId: 1,
  league: { type: 4, queueType: 202, teamType: 0 },
  tierType: 1,
  legacyId: "1.10.1",
  queueType: 202,
  teamType: 0,
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
  globalRank: 25,
  globalTeamCount: 1000,
  regionRank: 5,
  regionTeamCount: 100,
  leagueRank: 1,
  leagueTeamCount: 10,
  // 30 minutes before the load
  lastPlayed: "2020-01-14T23:30:00Z",
  members: [member(10), member(11)],
};
const OLD_TEAM: LadderTeam = {
  ...TEAM,
  id: 2,
  rating: 2000,
  lastPlayed: "2020-01-01T00:00:00Z",
  members: [member(20, true)],
};

const CLIENT = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: () => Promise.reject(new Error("no requests")),
});

const URL_SEARCH = "?queue=LOTV_1V1&league=BRONZE";

let submitted: string[];
let errors: unknown[];

beforeEach(() => {
  submitted = [];
  errors = [];
});

/** The tab at the default search with its teams; null: they aren't loaded. */
function renderTab(
  teams: readonly LadderTeam[] | null,
  storage = new MemoryStorage(),
) {
  const queryClient = new QueryClient();
  const load = (loaded: readonly LadderTeam[]) =>
    queryClient.setQueryData(
      teamSearchQuery(
        CLIENT,
        parseTeamSearchParams(new URLSearchParams(URL_SEARCH)),
      ).queryKey,
      { teams: loaded, loadedAt: LOADED_AT },
    );
  if (teams !== null) load(teams);
  const settings = new SettingsStore(storage);
  const buffer = createEntityBuffer(() => LOADED_AT);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={settings}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={CLIENT}>
            <NavigatorProvider
              navigate={(href, options) => {
                if (options?.submitted === true) submitted.push(href);
              }}
            >
              <EntityBufferProvider buffer={buffer}>
                {children}
              </EntityBufferProvider>
            </NavigatorProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  render(
    <TeamSearchTab
      search={URL_SEARCH}
      showError={(error) => {
        errors.push(error);
      }}
    />,
    { wrapper },
  );
  return { buffer, load };
}

const rows = () =>
  Array.from(document.querySelectorAll("#team-search-teams tbody tr"));
const rowIds = () => rows().map((row) => row.getAttribute("data-team-id"));

describe("TeamSearchTab", () => {
  it("submits the URL of the fuzzy search, hiding the table until one is loaded", async () => {
    const user = userEvent.setup();
    renderTab(null);
    expect(document.getElementById("team-search-teams")).toHaveClass("d-none");

    await user.selectOptions(screen.getByLabelText("League"), "GOLD");
    await user.selectOptions(screen.getByLabelText("Region"), "KR");
    await user.selectOptions(screen.getByLabelText("Race"), "ZERG");
    await user.type(screen.getByLabelText("MMR"), "1250");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submitted).toEqual([
      "/sc2/search/teams?queue=LOTV_1V1&league=GOLD&region=KR&race=ZERG" +
        "&ratingMin=1200&ratingMax=1300",
    ]);
  });

  it("filters by race in 1v1 only and saves the format", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    renderTab(null, storage);

    await user.selectOptions(screen.getByLabelText("Race"), "ZERG");
    await user.selectOptions(screen.getByLabelText("Format"), "LOTV_2V2");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(screen.getByLabelText("Race")).toBeDisabled();
    expect(submitted).toEqual([
      "/sc2/search/teams?queue=LOTV_2V2&league=BRONZE",
    ]);
    expect(storage.getItem("search-team-queue")).toBe("LOTV_2V2");
  });

  it("reports an invalid form without changing the URL", () => {
    renderTab([TEAM]);
    const mmr = screen.getByLabelText<HTMLInputElement>("MMR");
    if (mmr.form === null) throw new Error("no form");

    fireEvent.change(mmr, { target: { value: "1.5" } });
    fireEvent.submit(mmr.form);

    expect(errors.map(String)).toEqual([
      expect.stringContaining("Invalid parameters: rating=1.5"),
    ]);
    expect(submitted).toEqual([]);
    expect(rowIds()).toEqual(["1"]);
  });

  it("orders the shown teams by the saved sort and reorders them when it changes", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage({ "search-team-sort": "rating" });
    renderTab([TEAM, OLD_TEAM], storage);
    expect(rowIds()).toEqual(["2", "1"]);

    await user.selectOptions(
      screen.getByLabelText("Sort"),
      "lastPlayedTimestamp",
    );

    expect(rowIds()).toEqual(["1", "2"]);
    expect(storage.getItem("search-team-sort")).toBe("lastPlayedTimestamp");
  });

  it("moves the rows for another sort and updates them in place for other teams", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage({ "search-team-sort": "rating" });
    const { load } = renderTab([TEAM, OLD_TEAM], storage);
    const [oldTeamRow, teamRow] = rows();

    await user.selectOptions(
      screen.getByLabelText("Sort"),
      "lastPlayedTimestamp",
    );
    expect(rows()[0]).toBe(teamRow);
    expect(rows()[1]).toBe(oldTeamRow);
    load([
      { ...TEAM, id: 3 },
      { ...OLD_TEAM, id: 4 },
    ]);

    await waitFor(() => {
      expect(rowIds()).toEqual(["3", "4"]);
    });
    expect(rows()[0]).toBe(teamRow);
    expect(rows()[1]).toBe(oldTeamRow);
  });

  it("shows the team rows", () => {
    renderTab([TEAM, OLD_TEAM]);
    const [row, cheaterRow] = document.querySelectorAll<HTMLTableRowElement>(
      "#team-search-teams tbody tr",
    );
    if (row === undefined || cheaterRow === undefined)
      throw new Error("no rows");

    expect(Array.from(row.cells, (cell) => cell.textContent.trim())).toEqual([
      "25 (2.50%)",
      "1250",
      "",
      "",
      expect.stringContaining("player10"),
      "41",
      "75",
      "30 min",
      "",
    ]);
    expect(
      within(row).getAllByRole("link", { name: /player1\d/ }),
    ).toHaveLength(2);
    expect(row.querySelector(".last-played")).toHaveClass("text-success");
    expect(
      within(row).getByRole("button", { name: "Team MMR history" }),
    ).toHaveAttribute("href", "/sc2/team/history?teamLegacyUid=202-0-2-1.10.1");
    // A cheater member: no rank; the team is old.
    expect(cheaterRow).toHaveClass("team-cheater");
    expect(cheaterRow.cells[0]?.textContent.trim()).toBe("-");
    expect(cheaterRow.querySelector(".last-played")).toHaveClass(
      "text-secondary",
    );
  });

  it.each([
    ["25", "ScopeRankTotalTop%global251,0002.50region51005.00league11010.00"],
    ["41", "TypeCountwins30losses10ties1"],
  ])("details the cell %s on hover", async (cell, details) => {
    const user = userEvent.setup();
    renderTab([TEAM]);

    await user.hover(
      within(screen.getByRole("table")).getByText(cell, {
        selector: "span, td",
      }),
    );

    expect(await screen.findByRole("tooltip")).toHaveTextContent(details);
  });

  it("toggles the team in the entity buffer", async () => {
    const user = userEvent.setup();
    const { buffer } = renderTab([TEAM]);

    await user.click(screen.getByRole("button", { name: "Add to buffer" }));
    expect(buffer.getState().teams.get(1)?.item).toBe(TEAM);
    expect(
      screen.getByRole("button", { name: "Remove from buffer" }),
    ).toHaveClass("team-buffer-toggle remove");

    act(() => {
      buffer.clear();
    });
    expect(screen.getByRole("button", { name: "Add to buffer" })).toHaveClass(
      "team-buffer-toggle add",
    );
  });
});
