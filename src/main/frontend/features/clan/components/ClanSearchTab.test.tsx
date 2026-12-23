import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { Clan } from "../../../core/queries/clans";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { groupSearchParams, type GroupIds } from "../../../core/domain/group";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { GroupOpenerProvider } from "../../../ui/groupOpener";
import { NavigatorProvider } from "../../../ui/links";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { parseClanSearchParams } from "../model";
import { clanSearchUrlQuery, type ClanSearchPages } from "../urlQuery";
import { ClanSearchTab } from "./ClanSearchTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CONFIG = testRuntimeConfig({ contextPath: "/sc2" });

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

const CLIENT = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: () => Promise.reject(new Error("no requests")),
});

let openedGroups: string[];
let submitted: string[];

beforeEach(() => {
  openedGroups = [];
  submitted = [];
});

// The group view's links record the opened group.
function recordGroup(ids: GroupIds): void {
  openedGroups.push(groupSearchParams(ids).toString());
}

/** Loaded results by URL search; the others aren't loaded. */
type Results = Readonly<
  Record<string, { clans: readonly Clan[]; pages?: ClanSearchPages }>
>;

function renderTab(
  search: string,
  results: Results = {},
  storage = new MemoryStorage(),
) {
  const queryClient = new QueryClient();
  for (const [url, { clans, pages = null }] of Object.entries(results)) {
    const urlSearch = new URLSearchParams(url);
    queryClient.setQueryData(clanSearchUrlQuery(CLIENT, urlSearch).queryKey, {
      params: parseClanSearchParams(urlSearch),
      clans,
      pages,
    });
  }
  const buffer = createEntityBuffer(Date.now);
  const settings = new SettingsStore(storage);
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
                <GroupOpenerProvider open={recordGroup}>
                  {children}
                </GroupOpenerProvider>
              </EntityBufferProvider>
            </NavigatorProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  const tab = (url: string) => (
    <ClanSearchTab
      search={url}
      showError={(error) => {
        throw error;
      }}
    />
  );
  const { rerender } = render(tab(search), { wrapper });
  return {
    buffer,
    storage,
    showUrl: (url: string) => {
      rerender(tab(url));
    },
  };
}

function nth<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no item ${String(index)}`);
  return item;
}

describe("ClanSearchTab", () => {
  it("submits the changed fields as the URL, hiding the result until one is loaded", async () => {
    const user = userEvent.setup();
    renderTab("");

    await user.type(nth(screen.getAllByLabelText("Min"), 1), "3000");
    await user.selectOptions(screen.getByLabelText("Region"), "KR");
    await user.selectOptions(
      screen.getByLabelText("Order by"),
      "Total members",
    );
    expect(submitted).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submitted).toEqual([
      "/sc2/search/clans?avgRatingMin=3000&region=KR&sort=-members",
    ]);
    expect(document.getElementById("search-result-clan-all")).toHaveClass(
      "d-none",
    );
  });

  it("submits the default search as the bare URL", async () => {
    const user = userEvent.setup();
    renderTab("");

    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submitted).toEqual(["/sc2/search/clans"]);
  });

  it("saves the changed fields only", async () => {
    const user = userEvent.setup();
    const { storage } = renderTab(
      "?avgRatingMin=3000&region=EU",
      {},
      new MemoryStorage({ "clan-search-avg-mmr-min": "4000" }),
    );

    await user.type(nth(screen.getAllByLabelText("Min"), 0), "5");
    await user.selectOptions(screen.getByLabelText("Region"), "NA");

    expect(storage.getItem("clan-search-active-members-min")).toBe("5");
    expect(storage.getItem("clan-search-region")).toBe("US");
    expect(storage.getItem("clan-search-avg-mmr-min")).toBe("4000");
  });

  it("searches by tag or name only, the other fields disabled", async () => {
    const user = userEvent.setup();
    const { showUrl } = renderTab("?region=EU&sort=-members");

    await user.type(screen.getByRole("searchbox"), "AURA");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(screen.getByLabelText("Order by")).toBeDisabled();
    expect(screen.getAllByLabelText("Max")[0]).toBeDisabled();
    expect(submitted).toEqual(["/sc2/search/clans?tagOrName=AURA"]);
    // The disabled filters come back once the tag is removed.
    showUrl("?tagOrName=AURA");
    await user.clear(screen.getByRole("searchbox"));
    expect(screen.getByLabelText("Region")).toHaveValue("EU");
  });

  it("doesn't search while a max is below its min", async () => {
    const user = userEvent.setup();
    renderTab("");

    await user.type(nth(screen.getAllByLabelText("Min"), 0), "10");
    await user.type(nth(screen.getAllByLabelText("Max"), 0), "9");
    await user.click(screen.getByRole("button", { name: "Find" }));

    expect(submitted).toEqual([]);
    expect(
      screen.getByText(
        "Active members Max must be greater than or equal to Active members Min",
      ),
    ).not.toHaveClass("d-none");
  });

  it("shows the fields of the URL, not the saved ones", () => {
    const { storage, showUrl } = renderTab(
      "?avgRatingMin=3000&region=EU",
      {},
      new MemoryStorage({ "clan-search-region": "KR" }),
    );
    expect(screen.getAllByLabelText("Min")[1]).toHaveValue(3000);
    expect(screen.getByLabelText("Region")).toHaveValue("EU");

    showUrl("?tagOrName=AURA");
    expect(screen.getByRole("searchbox")).toHaveValue("AURA");
    showUrl("");

    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByLabelText("Region")).toHaveValue("");
    expect(storage.getItem("clan-search-region")).toBe("KR");
  });

  it("keeps unsubmitted changes when a page of the search is shown", async () => {
    const user = userEvent.setup();
    const { showUrl } = renderTab("?region=EU");

    await user.type(nth(screen.getAllByLabelText("Min"), 0), "5");
    showUrl("?region=EU&after=next");

    expect(screen.getAllByLabelText("Min")[0]).toHaveValue(5);
  });

  it("shows the clans with their stats, group link and buffer toggle", async () => {
    const user = userEvent.setup();
    const { buffer } = renderTab("?tagOrName=AURA", {
      "?tagOrName=AURA": { clans: [CLAN] },
    });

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
    expect(link).toHaveAttribute("href", "/sc2/group?clanId=7");
    await user.click(link);
    expect(openedGroups).toEqual(["clanId=7"]);

    await user.click(
      within(row).getByRole("button", { name: "Add to buffer" }),
    );
    expect(buffer.getState().clans.get(7)?.item).toBe(CLAN);
  });

  it("follows the entity buffer", () => {
    const { buffer } = renderTab("?tagOrName=AURA", {
      "?tagOrName=AURA": { clans: [CLAN] },
    });

    act(() => {
      buffer.toggleClan(CLAN);
    });

    expect(
      screen.getByRole("button", { name: "Remove from buffer" }),
    ).toHaveClass("team-buffer-toggle remove");
  });

  it("links pages of the shown search; the end of the list links the first one", async () => {
    const user = userEvent.setup();
    const { showUrl } = renderTab("?region=EU", {
      "?region=EU": {
        clans: [CLAN],
        pages: {
          navigation: { after: "next" },
          meta: { page: 1, pageDiff: 1, isLastPage: false },
        },
      },
      "?region=EU&after=next": {
        clans: [],
        pages: {
          navigation: {},
          meta: { page: 3, pageDiff: 1, isLastPage: true },
        },
      },
    });

    expect(screen.getAllByRole("navigation")).toHaveLength(2);
    await user.click(nth(screen.getAllByRole("link", { name: ">" }), 0));
    expect(submitted).toEqual(["/sc2/search/clans?region=EU&after=next"]);
    showUrl("?region=EU&after=next");

    expect(screen.queryByRole("link", { name: "AURA" })).toBeNull();
    for (const label of ["<", ">"])
      expect(nth(screen.getAllByText(label), 0)).toHaveAttribute(
        "aria-disabled",
        "true",
      );
    await user.click(nth(screen.getAllByRole("link", { name: "First" }), 0));
    expect(submitted.at(-1)).toBe("/sc2/search/clans?region=EU");
  });
});
