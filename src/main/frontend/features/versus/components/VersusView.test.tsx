import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import {
  versusSearchParams,
  type VersusParams,
} from "../../../core/domain/versus";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { Clan } from "../../../core/queries/clans";
import type {
  LadderMatch,
  LadderMatchParticipant,
} from "../../../core/queries/matches";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { VersusOpenerProvider } from "../../../ui/versusOpener";
import type { VersusController, VersusShown } from "../controller";
import { VersusView } from "./VersusView";

const CLAN_1: Clan = { id: 1, tag: "AURA", region: "EU", name: "Aurora" };
const CLAN_2: Clan = { id: 2, tag: "NRTH", region: "EU", name: "North" };

function member(id: number, clan: Clan): LadderTeamMember {
  return {
    character: {
      id,
      accountId: id,
      battlenetId: id,
      realm: 1,
      region: "EU",
      name: `Name${String(id)}#123`,
    },
    account: { id, partition: "GLOBAL", battleTag: `Tag${String(id)}#456` },
    clan,
  };
}

function team(id: number, clan: Clan): LadderTeam {
  return {
    id,
    rating: 3000,
    wins: 10,
    losses: 10,
    ties: 0,
    divisionId: 1,
    league: { type: 4, queueType: 201, teamType: 0 },
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    members: [member(id, clan)],
  };
}

function participant(
  owner: LadderTeam,
  decision: "WIN" | "LOSS",
): LadderMatchParticipant {
  return {
    participant: { decision, matchId: 1, playerCharacterId: owner.id ?? 0 },
    team: owner,
    teamState: {
      league: { type: 4, queueType: 201, teamType: 0 },
      tier: 1,
      teamState: {
        dateTime: "2020-01-01T00:00:00Z",
        games: 20,
        wins: 10,
        rating: 3000,
        teamId: owner.id ?? 0,
      },
    },
  };
}

const TEAM_1 = team(11, CLAN_1);
const TEAM_2 = team(12, CLAN_2);
const MATCH: LadderMatch = {
  map: { id: 1, name: "Map" },
  match: {
    date: "2020-01-02T00:00:00Z",
    discriminator: "d",
    duration: 600,
    mapId: 1,
    region: "EU",
    type: "_1V1",
    updated: "2020-01-02T00:00:00Z",
  },
  participants: [participant(TEAM_2, "LOSS"), participant(TEAM_1, "WIN")],
};

const PARAMS: VersusParams = {
  clan1: [1],
  team1: [],
  clan2: [2],
  team2: [],
  matchType: ["_1V1"],
};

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

function shown(changes: Partial<VersusShown> = {}): VersusShown {
  return {
    params: PARAMS,
    versus: {
      clansGroup1: [CLAN_1],
      teamsGroup1: [],
      clansGroup2: [],
      teamsGroup2: [TEAM_2],
      summary: { matches: 3, wins: 2, losses: 1 },
      matches: { navigation: {}, result: [MATCH] },
    },
    matches: [MATCH],
    more: true,
    loadedAt: 0,
    ...changes,
  };
}

function renderView(state: VersusShown | null, storage = new MemoryStorage()) {
  const opened: string[] = [];
  const versusState = { shown: state };
  const controller: VersusController = {
    open: vi.fn(() => Promise.resolve()),
    showUrl: vi.fn(() => Promise.resolve()),
    changeMatchType: vi.fn(() => Promise.resolve()),
    loadMoreMatches: vi.fn(() => Promise.resolve()),
    getState: () => versusState,
    subscribe: () => () => undefined,
    title: () => "",
  };
  render(<VersusView controller={controller} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={CONFIG}>
        <SettingsProvider store={new SettingsStore(storage)}>
          <EntityBufferProvider buffer={createEntityBuffer(() => 0)}>
            <VersusOpenerProvider
              open={(params) =>
                opened.push(versusSearchParams(params).toString())
              }
            >
              {children}
            </VersusOpenerProvider>
          </EntityBufferProvider>
        </SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
  return { controller, opened };
}

function table(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`#${id} expected`);
  return element;
}

describe("VersusView", () => {
  it("shows an empty summary before a versus", () => {
    renderView(null);

    expect(table("versus-clans1")).toHaveClass("d-none");
    expect(table("versus-teams2")).toHaveClass("d-none");
    expect(table("versus-result-1")).toHaveTextContent("0");
    expect(screen.getByText("More matches")).toHaveClass("d-none");
  });

  it("shows the groups that have entities, the summary and the matches", () => {
    renderView(shown());

    expect(table("versus-clans1")).not.toHaveClass("d-none");
    expect(within(table("versus-clans1")).getByText("AURA")).toBeVisible();
    expect(table("versus-teams1")).toHaveClass("d-none");
    expect(table("versus-clans2")).toHaveClass("d-none");
    expect(table("versus-teams2")).toHaveTextContent("Name12");
    expect(table("versus-result-1")).toHaveTextContent("2");
    expect(table("versus-result-2")).toHaveTextContent("1");
    expect(screen.getByText("More matches")).not.toHaveClass("d-none");
  });

  it("highlights the first group's members and links it to the other teams", async () => {
    const user = userEvent.setup();
    const { opened } = renderView(shown());
    const rows = table("matches-versus").querySelectorAll("tbody tr");

    // The first clan's team won: first, bold, an invisible link.
    expect(rows[0]?.querySelector(".team")).toHaveClass("font-weight-bold");
    expect(rows[1]?.querySelector(".team")).not.toHaveClass("font-weight-bold");
    const link = within(rows[1] as HTMLElement).getByRole("button", {
      name: "VS",
    });
    expect(link).toHaveAttribute(
      "href",
      "/?type=versus&m=1&clan1=1&team2=201-0-2-1.12.1&matchType=_1V1",
    );
    await user.click(link);
    expect(opened).toEqual(["clan1=1&team2=201-0-2-1.12.1&matchType=_1V1"]);
  });

  it("reloads with the selected match type and loads more matches", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    storage.setItem("matches-type-versus", "_1V1");
    const { controller } = renderView(shown(), storage);

    expect(screen.getByLabelText("Type")).toHaveValue("_1V1");
    await user.selectOptions(screen.getByLabelText("Type"), "all");
    expect(controller.changeMatchType).toHaveBeenCalledWith("all");
    expect(storage.getItem("matches-type-versus")).toBe("all");

    await user.click(screen.getByRole("button", { name: "More matches" }));
    expect(controller.loadMoreMatches).toHaveBeenCalledOnce();
  });

  it("hides More matches after the last batch", () => {
    renderView(shown({ more: false }));

    expect(screen.getByText("More matches")).toHaveClass("d-none");
  });
});
