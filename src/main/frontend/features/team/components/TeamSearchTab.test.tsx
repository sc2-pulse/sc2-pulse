import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { TeamSearchController, TeamSearchResult } from "../controller";
import { TeamSearchTab } from "./TeamSearchTab";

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

function result(teams: readonly LadderTeam[]): TeamSearchResult {
  return {
    params: {
      queue: "LOTV_1V1",
      league: "BRONZE",
      race: null,
      region: null,
      ratingMin: null,
      ratingMax: null,
      winsMin: null,
      winsMax: null,
    },
    teams,
    loadedAt: LOADED_AT,
  };
}

function renderTab(
  initial: TeamSearchResult | null,
  storage = new MemoryStorage(),
) {
  let shown = initial;
  const listeners = new Set<() => void>();
  const controller = {
    showUrl: vi.fn<TeamSearchController["showUrl"]>(() => Promise.resolve()),
    showForm: vi.fn<TeamSearchController["showForm"]>(() => Promise.resolve()),
    getShown: () => shown,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const buffer = createEntityBuffer(() => LOADED_AT);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <EntityBufferProvider buffer={buffer}>{children}</EntityBufferProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  render(<TeamSearchTab controller={controller} />, { wrapper });
  const showResult = (next: TeamSearchResult) => {
    act(() => {
      shown = next;
      for (const listener of listeners) listener();
    });
  };
  return { controller, showResult, buffer };
}

function submittedFields(
  controller: ReturnType<typeof renderTab>["controller"],
) {
  return controller.showForm.mock.lastCall?.[0].toString();
}

function rowIds(): (string | null)[] {
  return Array.from(
    document.querySelectorAll("#team-search-teams tbody tr"),
    (row) => row.getAttribute("data-team-id"),
  );
}

describe("TeamSearchTab", () => {
  it("submits the form's fields with the saved selects and hides the table until a result is shown", async () => {
    const user = userEvent.setup();
    const { controller, showResult } = renderTab(
      null,
      new MemoryStorage({
        "search-team-league": "GOLD",
        "search-team-region": "KR",
      }),
    );
    expect(document.getElementById("team-search-teams")).toHaveClass("d-none");

    await user.selectOptions(screen.getByLabelText("Race"), "ZERG");
    await user.type(screen.getByLabelText("MMR"), "1250");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submittedFields(controller)).toBe(
      "queue=LOTV_1V1&league=GOLD&race=ZERG&region=KR&rating=1250&wins=",
    );
    showResult(result([]));
    expect(document.getElementById("team-search-teams")).not.toHaveClass(
      "d-none",
    );
  });

  it("filters by race in 1v1 only and saves the format", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    const { controller } = renderTab(null, storage);

    await user.selectOptions(screen.getByLabelText("Format"), "LOTV_2V2");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(screen.getByLabelText("Race")).toBeDisabled();
    expect(submittedFields(controller)).toBe(
      "queue=LOTV_2V2&league=BRONZE&region=&rating=&wins=",
    );
    expect(storage.getItem("search-team-queue")).toBe("LOTV_2V2");
  });

  it("orders the shown teams by the saved sort and reorders them when it changes", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage({ "search-team-sort": "rating" });
    renderTab(result([TEAM, OLD_TEAM]), storage);
    expect(rowIds()).toEqual(["2", "1"]);

    await user.selectOptions(
      screen.getByLabelText("Sort"),
      "lastPlayedTimestamp",
    );

    expect(rowIds()).toEqual(["1", "2"]);
    expect(storage.getItem("search-team-sort")).toBe("lastPlayedTimestamp");
  });

  it("shows the team rows", () => {
    renderTab(result([TEAM, OLD_TEAM]));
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
    ).toHaveAttribute(
      "href",
      "/sc2/team/history?type=team-mmr&teamLegacyUid=202-0-2-1.10.1",
    );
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
    renderTab(result([TEAM]));

    await user.hover(
      within(screen.getByRole("table")).getByText(cell, {
        selector: "span, td",
      }),
    );

    expect(await screen.findByRole("tooltip")).toHaveTextContent(details);
  });

  it("toggles the team in the entity buffer", async () => {
    const user = userEvent.setup();
    const { buffer } = renderTab(result([TEAM]));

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
