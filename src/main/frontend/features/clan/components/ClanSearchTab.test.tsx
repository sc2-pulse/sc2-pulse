import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { Clan } from "../../../core/queries/clans";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { groupSearchParams, type GroupIds } from "../../../core/domain/group";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { GroupOpenerProvider } from "../../../ui/groupOpener";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { ClanSearchController, ClanSearchResult } from "../controller";
import { DEFAULT_CLAN_SORT } from "../model";
import { ClanSearchTab } from "./ClanSearchTab";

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

const CLAN: Clan = {
  id: 7,
  tag: "AURA",
  region: "EU",
  name: "Aura",
  members: 20,
  activeMembers: 10,
  avgRating: 4000,
  avgLeagueType: 0,
  games: 900,
};

function result(
  formParams: string,
  pages: ClanSearchResult["pages"] = null,
): ClanSearchResult {
  return {
    params: { formParams, sort: DEFAULT_CLAN_SORT, cursor: null },
    clans: [CLAN],
    pages,
  };
}

let openedGroups: string[];

beforeEach(() => {
  openedGroups = [];
});

// The group view's links record the opened group.
function recordGroup(ids: GroupIds): void {
  openedGroups.push(groupSearchParams(ids).toString());
}

function renderTab(
  initial: ClanSearchResult | null,
  storage = new MemoryStorage(),
) {
  let shown = initial;
  const listeners = new Set<() => void>();
  const controller = {
    show: vi.fn<ClanSearchController["show"]>(() => Promise.resolve()),
    showUrl: vi.fn<ClanSearchController["showUrl"]>(() => Promise.resolve()),
    getShown: () => shown,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const buffer = createEntityBuffer(Date.now);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <EntityBufferProvider buffer={buffer}>
          <GroupOpenerProvider open={recordGroup}>
            {children}
          </GroupOpenerProvider>
        </EntityBufferProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  render(<ClanSearchTab controller={controller} />, { wrapper });
  const showResult = (next: ClanSearchResult) => {
    act(() => {
      shown = next;
      for (const listener of listeners) listener();
    });
  };
  return { controller, showResult, buffer };
}

function submitted(controller: ReturnType<typeof renderTab>["controller"]) {
  const params = controller.show.mock.lastCall?.[0];
  if (params === undefined) throw new Error("no search submitted");
  return params;
}

function nth<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no item ${String(index)}`);
  return item;
}

describe("ClanSearchTab", () => {
  it("searches by the saved filters and order and hides the result until one is shown", async () => {
    const user = userEvent.setup();
    const { controller } = renderTab(
      null,
      new MemoryStorage({
        "clan-search-avg-mmr-min": "3000",
        "clan-search-region": "KR",
        "clan-search-sort-by": "members",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Find" }));

    const params = submitted(controller);
    expect(params.formParams).toBe(
      "activeMembersMin=&activeMembersMax=&avgRatingMin=3000&avgRatingMax=" +
        "&gamesPerActiveMemberPerDayMin=&gamesPerActiveMemberPerDayMax=" +
        "&region=KR&tagOrName=",
    );
    expect(params.sort.toPrefixedString()).toBe("-members");
    expect(document.getElementById("search-result-clan-all")).toHaveClass(
      "d-none",
    );
  });

  it("saves typed filters", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    renderTab(null, storage);

    await user.type(nth(screen.getAllByLabelText("Min"), 0), "5");
    await user.selectOptions(screen.getByLabelText("Region"), "NA");

    expect(storage.getItem("clan-search-active-members-min")).toBe("5");
    expect(storage.getItem("clan-search-region")).toBe("US");
  });

  it("searches by tag or name only, the other fields disabled", async () => {
    const user = userEvent.setup();
    const { controller } = renderTab(
      null,
      new MemoryStorage({ "clan-search-sort-by": "members" }),
    );

    await user.type(screen.getByRole("searchbox"), "AURA");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(screen.getByLabelText("Order by")).toBeDisabled();
    expect(screen.getAllByLabelText("Max")[0]).toBeDisabled();
    const params = submitted(controller);
    expect(params.formParams).toBe("tagOrName=AURA");
    expect(params.sort.toPrefixedString()).toBe("-activeMembers");
  });

  it("doesn't search while a max is below its min", async () => {
    const user = userEvent.setup();
    const { controller } = renderTab(
      null,
      new MemoryStorage({
        "clan-search-active-members-min": "10",
        "clan-search-active-members-max": "9",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(controller.show).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "Active members Max must be greater than or equal to Active members Min",
      ),
    ).not.toHaveClass("d-none");
  });

  it("fills and saves the fields of a restored search", () => {
    const storage = new MemoryStorage();
    const { showResult } = renderTab(null, storage);

    showResult(result("avgRatingMin=3000&region=EU&tagOrName=AURA"));

    expect(screen.getByRole("searchbox")).toHaveValue("AURA");
    expect(screen.getAllByLabelText("Min")[1]).toHaveValue(3000);
    expect(storage.getItem("clan-search-avg-mmr-min")).toBe("3000");
    expect(storage.getItem("clan-search-region")).toBe("EU");
  });

  it("shows the clans with their stats, group link and buffer toggle", async () => {
    const user = userEvent.setup();
    const { buffer } = renderTab(result("tagOrName=AURA"));

    const table = screen.getByRole("table");
    const [, row] = within(table).getAllByRole("row");
    if (row === undefined) throw new Error("a clan row expected");
    expect(
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["", "", "AURA", "10", "20", "4000", "1.50", "Aura", ""]);
    // Bronze average league.
    expect(within(row).getByAltText("bronze")).toBeInTheDocument();
    // Tag or name results have one page.
    expect(screen.queryByRole("navigation")).toBeNull();

    const link = within(row).getByRole("link", { name: "AURA" });
    expect(link).toHaveAttribute(
      "href",
      "/sc2/?type=group&clanId=7#group-group",
    );
    await user.click(link);
    expect(openedGroups).toEqual(["clanId=7"]);

    await user.click(
      within(row).getByRole("button", { name: "Add to buffer" }),
    );
    expect(buffer.getState().clans.get(7)?.item).toBe(CLAN);
  });

  it("follows the entity buffer", () => {
    const { buffer } = renderTab(result("tagOrName=AURA"));

    act(() => {
      buffer.toggleClan(CLAN);
    });

    expect(
      screen.getByRole("button", { name: "Remove from buffer" }),
    ).toHaveClass("team-buffer-toggle remove");
  });

  it("navigates pages of the shown search", async () => {
    const user = userEvent.setup();
    const { controller } = renderTab(
      result("region=EU", {
        navigation: { after: "next" },
        meta: { page: 1, pageDiff: 1, isLastPage: false },
      }),
    );

    expect(screen.getAllByRole("navigation")).toHaveLength(2);
    await user.click(nth(screen.getAllByRole("link", { name: ">" }), 0));

    const params = submitted(controller);
    expect(params.formParams).toBe("region=EU");
    expect(params.cursor?.token).toBe("next");
  });
});
