import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderFilter } from "../../../core/queries/stats";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type {
  FollowingLadderController,
  FollowingLadderShown,
  LadderController,
} from "../controller";
import type { LadderShown } from "../model";
import {
  FollowingLadderFilters,
  FollowingLadderTable,
} from "./FollowingLadder";
import { LadderFilters, LadderTab } from "./LadderTab";

const CONFIG: RuntimeConfig = {
  contextPath: "",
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

function season(region: string, id: number) {
  return {
    region,
    pulseSeasonId: id,
    battlenetId: id,
    year: 2020,
    number: id,
    start: `2020-0${String(id)}-01`,
    end: `2020-0${String(id + 1)}-01`,
  };
}

// Newest first, like the API; EU has the most seasons.
const SEASONS = [season("EU", 2), season("EU", 1), season("US", 1)];

const ALL_FIELDS =
  "region=US&region=EU&region=KR&region=CN&league=BRONZE&league=SILVER" +
  "&league=GOLD&league=PLATINUM&league=DIAMOND&league=MASTER" +
  "&league=GRANDMASTER";

function team(id: number, cheater = false): LadderTeam {
  return {
    id,
    rating: 4000 - id,
    wins: 10,
    losses: 10,
    ties: 0,
    divisionId: 1,
    league: { type: 4, queueType: 201, teamType: 0 },
    tierType: 0,
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    globalRank: id,
    globalTeamCount: 10,
    members: [
      {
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
        restrictions: cheater,
      },
    ],
  };
}

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set: (next: T) => {
      act(() => {
        value = next;
        for (const listener of listeners) listener();
      });
    },
  };
}

function wrapper({ children }: { children: ReactNode }) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.resolve(Response.json(SEASONS)),
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <RuntimeConfigProvider config={CONFIG}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={client}>
          <SettingsProvider store={new SettingsStore(new MemoryStorage())}>
            <EntityBufferProvider buffer={createEntityBuffer(() => 0)}>
              {/* The legacy stats section: hidden until the first page. */}
              <div id="generated-info-all" className="d-none">
                {children}
              </div>
              <div id="following-ladder" />
            </EntityBufferProvider>
          </SettingsProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </RuntimeConfigProvider>
  );
}

function ladderController() {
  const shown = createStore<LadderShown | null>(null);
  const formFilter = createStore<LadderFilter | null>(null);
  const subscribe = (listener: () => void) => {
    const unsubscribeShown = shown.subscribe(listener);
    const unsubscribeFilter = formFilter.subscribe(listener);
    return () => {
      unsubscribeShown();
      unsubscribeFilter();
    };
  };
  const controller = {
    showUrl: vi.fn<LadderController["showUrl"]>(() => Promise.resolve()),
    showForm: vi.fn<LadderController["showForm"]>(() => Promise.resolve()),
    showPage: vi.fn<LadderController["showPage"]>(() => Promise.resolve()),
    getShown: shown.get,
    getFormFilter: formFilter.get,
    subscribe,
  };
  return { controller, shown, formFilter };
}

const FILTER: LadderFilter = {
  season: 1,
  queue: "LOTV_2V2",
  teamType: "RANDOM",
  regions: ["KR"],
  leagues: ["MASTER", "GRANDMASTER"],
};

function ladderShown(teams: readonly LadderTeam[]): LadderShown {
  return {
    params: { filter: FILTER, cursor: {}, sort: "-rating" },
    teams,
    navigation: { before: null, after: "p2" },
    meta: { page: 1, pageDiff: 1, isLastPage: false },
    loadedAt: 0,
  };
}

const select = (name: string) => screen.getByLabelText<HTMLSelectElement>(name);
const checkbox = (name: string) =>
  screen.getByRole<HTMLInputElement>("checkbox", { name });

describe("LadderFilters", () => {
  it("lists the seasons newest first and submits the form's fields", async () => {
    const user = userEvent.setup();
    const { controller } = ladderController();
    render(<LadderFilters controller={controller} />, { wrapper });

    await waitFor(() => {
      expect(select("Season").options).toHaveLength(2);
    });
    expect(
      Array.from(select("Season").options, (option) => option.value),
    ).toEqual(["2", "1"]);
    expect(select("Season").options[0]?.text).toMatch(/^2020 season 2 \(2\) /);
    await user.click(screen.getByRole("button", { name: "Show" }));

    expect(controller.showForm.mock.calls.map(([f]) => f.toString())).toEqual([
      `season=2&queue=LOTV_1V1&teamType=ARRANGED&${ALL_FIELDS}`,
    ]);
  });

  it("offers solo teams for formats with random teams only", async () => {
    const user = userEvent.setup();
    const { controller } = ladderController();
    render(<LadderFilters controller={controller} />, { wrapper });
    const solo = () =>
      within(select("Team type")).getByRole<HTMLOptionElement>("option", {
        name: "Solo",
      });

    expect(solo()).toBeDisabled();
    await user.selectOptions(select("Format"), "LOTV_2V2");
    await user.selectOptions(select("Team type"), "RANDOM");
    expect(select("Team type").value).toBe("RANDOM");
    await user.selectOptions(select("Format"), "LOTV_ARCHON");

    expect(solo()).toBeDisabled();
    expect(select("Team type").value).toBe("ARRANGED");
  });

  it("reports missing regions and leagues instead of submitting", async () => {
    const user = userEvent.setup();
    const { controller } = ladderController();
    render(<LadderFilters controller={controller} />, { wrapper });

    for (const name of ["US", "EU", "KR", "CN", "BRONZE", "SILVER", "GOLD"])
      await user.click(checkbox(name));
    for (const name of ["PLATINUM", "DIAMOND", "MASTER", "GRANDMASTER"])
      await user.click(checkbox(name));
    await user.click(screen.getByRole("button", { name: "Show" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "You must select at least one region. You must select at least one league",
    );
    expect(controller.showForm).not.toHaveBeenCalled();
  });

  it("follows the requested filter", async () => {
    const { controller, formFilter } = ladderController();
    render(<LadderFilters controller={controller} />, { wrapper });
    await waitFor(() => {
      expect(select("Season").options).toHaveLength(2);
    });

    formFilter.set(FILTER);

    expect(select("Season").value).toBe("1");
    expect(select("Format").value).toBe("LOTV_2V2");
    expect(select("Team type").value).toBe("RANDOM");
    expect(
      screen
        .getAllByRole<HTMLInputElement>("checkbox")
        .filter((input) => input.checked)
        .map((input) => input.value),
    ).toEqual(["KR", "MASTER", "GRANDMASTER"]);
  });
});

describe("LadderTab", () => {
  it("shows the page without top%, then the stats section", () => {
    const { controller, shown } = ladderController();
    render(<LadderTab controller={controller} />, { wrapper });
    const section = document.getElementById("generated-info-all");

    expect(section).toHaveClass("d-none");
    shown.set(ladderShown([team(1), team(2)]));

    expect(section).not.toHaveClass("d-none");
    const rows = within(
      document.getElementById("ladder") ?? document.body,
    ).getAllByRole("row");
    expect(rows[1]?.querySelector("th")).toHaveTextContent(/^1$/);
  });

  it("loads the next page of a pagination button", async () => {
    const user = userEvent.setup();
    const { controller, shown } = ladderController();
    render(<LadderTab controller={controller} />, { wrapper });
    shown.set(ladderShown([team(1)]));
    const top = screen.getByRole("navigation", {
      name: "Ladder navigation top",
    });

    expect(within(top).getByText("<")).toHaveAttribute("aria-disabled", "true");
    await user.click(within(top).getByText(">"));

    expect(controller.showPage).toHaveBeenCalledWith({ after: "p2" });
  });

  it("hides the paginations without teams", () => {
    const { controller, shown } = ladderController();
    render(<LadderTab controller={controller} />, { wrapper });

    shown.set(ladderShown([]));

    for (const list of document.querySelectorAll(".pagination-ladder"))
      expect(list).toHaveClass("d-none");
  });
});

describe("FollowingLadder", () => {
  function followingController() {
    const shown = createStore<FollowingLadderShown | null>(null);
    const controller: FollowingLadderController = {
      showUrl: () => Promise.resolve(),
      showForm: vi.fn<FollowingLadderController["showForm"]>(() =>
        Promise.resolve(),
      ),
      getShown: shown.get,
      getFormFilter: () => null,
      subscribe: shown.subscribe,
    };
    return { controller, shown };
  }

  it("submits its own form's fields", async () => {
    const user = userEvent.setup();
    const { controller } = followingController();
    render(<FollowingLadderFilters controller={controller} />, { wrapper });
    await waitFor(() => {
      expect(select("Season").options).toHaveLength(2);
    });

    await user.click(screen.getByRole("button", { name: "Show" }));

    expect(controller.showForm).toHaveBeenCalledOnce();
    expect(select("Season").id).toBe("form-following-ladder-season-picker");
  });

  it("shows the top% of the position among the followed non-cheater teams", () => {
    const { controller, shown } = followingController();
    render(<FollowingLadderTable controller={controller} />, { wrapper });
    const table = () => screen.getByRole("table", { hidden: true });

    expect(table()).toHaveClass("d-none");
    shown.set({
      filter: FILTER,
      teams: [team(1), team(2, true), team(3), team(4)],
      loadedAt: 0,
    });

    expect(table()).not.toHaveClass("d-none");
    const ranks = Array.from(table().querySelectorAll("tbody th"), (th) =>
      th.textContent.replace(/\s+/g, " ").trim(),
    );
    expect(ranks).toEqual(["1 (25.00%)", "-", "3 (50.00%)", "4 (75.00%)"]);
  });
});
