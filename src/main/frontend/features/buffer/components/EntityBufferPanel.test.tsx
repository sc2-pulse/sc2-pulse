import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { Clan } from "../../../core/queries/clans";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { groupSearchParams, type GroupIds } from "../../../core/domain/group";
import {
  versusSearchParams,
  type VersusParams,
} from "../../../core/domain/versus";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { GroupOpenerProvider } from "../../../ui/groupOpener";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { VersusOpenerProvider } from "../../../ui/versusOpener";
import { EntityBufferPanel } from "./EntityBufferPanel";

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

const MEMBER: LadderTeamMember = {
  character: {
    id: 10,
    accountId: 10,
    battlenetId: 10,
    name: "player#1",
    realm: 1,
    region: "EU",
  },
  account: { id: 10, battleTag: "tag#1", partition: "GLOBAL" },
  clan: CLAN,
};

const TEAM: LadderTeam = {
  id: 1,
  rating: 1250,
  wins: 30,
  losses: 10,
  ties: 1,
  divisionId: 1,
  league: { type: 4, queueType: 201, teamType: 0 },
  tierType: 1,
  legacyId: "1.10.1",
  queueType: 201,
  teamType: 0,
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
  members: [MEMBER],
};

let openedGroups: string[];
let openedVersus: string[];

beforeEach(() => {
  openedGroups = [];
  openedVersus = [];
});

// The group view's links record the opened group.
function recordGroup(ids: GroupIds): void {
  openedGroups.push(groupSearchParams(ids).toString());
}

// The versus view's links record the opened versus.
function recordVersus(params: VersusParams): void {
  openedVersus.push(versusSearchParams(params).toString());
}

function renderPanel(storage = new MemoryStorage()) {
  const buffer = createEntityBuffer(Date.now);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <EntityBufferProvider buffer={buffer}>
          <GroupOpenerProvider open={recordGroup}>
            <VersusOpenerProvider open={recordVersus}>
              {children}
            </VersusOpenerProvider>
          </GroupOpenerProvider>
        </EntityBufferProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  const { container } = render(<EntityBufferPanel />, { wrapper });
  return { buffer, container };
}

describe("EntityBufferPanel", () => {
  it("renders nothing while the buffer is empty", () => {
    const { buffer, container } = renderPanel();
    expect(container).toBeEmptyDOMElement();

    act(() => {
      buffer.toggleTeam(TEAM);
    });
    expect(screen.getByRole("button", { name: /Buffer/ })).toHaveTextContent(
      "Buffer(1 teams, 0 clans)",
    );

    act(() => {
      buffer.clear();
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("links the teams' MMR history and the clans' group", async () => {
    const user = userEvent.setup();
    const { buffer } = renderPanel();
    act(() => {
      buffer.toggleTeam(TEAM);
    });
    expect(screen.getByRole("button", { name: "MMR" })).toHaveAttribute(
      "href",
      "/sc2/team/history?type=team-mmr&teamLegacyUid=201-0-2-1.10.1",
    );
    expect(screen.queryByTitle("Group")).toBeNull();

    act(() => {
      buffer.toggleClan(CLAN);
    });
    const group = screen.getByTitle("Group");
    expect(group).toHaveAttribute("href", "/sc2/?type=group&m=1&clanId=7");
    await user.click(group);
    expect(openedGroups).toEqual(["clanId=7"]);
  });

  it("compares the groups once both have items", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    storage.setItem("matches-type-versus", "_1V1");
    const { buffer } = renderPanel(storage);
    act(() => {
      buffer.toggleTeam(TEAM);
      buffer.toggleClan(CLAN);
    });
    expect(screen.queryByRole("button", { name: "VS" })).toBeNull();

    await user.click(screen.getByRole("button", { name: /Buffer/ }));
    const [, clanSelect] = screen.getAllByRole("combobox", {
      name: "Versus group",
    });
    if (clanSelect === undefined) throw new Error("a clan group expected");
    await user.selectOptions(clanSelect, "2");

    const versus = screen.getByRole("button", { name: "VS" });
    const expected = "team1=201-0-2-1.10.1&clan2=7&matchType=_1V1";
    expect(versus).toHaveAttribute("href", `/sc2/?type=versus&m=1&${expected}`);
    await user.click(versus);
    expect(openedVersus).toEqual([expected]);
  });

  it("copies ids; team ids need teams", async () => {
    const user = userEvent.setup();
    const { buffer } = renderPanel();
    act(() => {
      buffer.toggleClan(CLAN);
    });

    await user.click(screen.getByTitle("Copy to clipboard"));
    const menu = screen.getByRole("button", { name: "clanId" }).parentElement;
    if (menu === null) throw new Error("a menu expected");
    expect(
      within(menu).getByRole("button", { name: "characterId" }),
    ).toBeDisabled();
    await user.click(within(menu).getByRole("button", { name: "clanId" }));
    expect(await navigator.clipboard.readText()).toBe("7");

    act(() => {
      buffer.toggleTeam(TEAM);
    });
    await user.click(screen.getByTitle("Copy to clipboard"));
    await user.click(screen.getByRole("button", { name: "characterId" }));
    expect(await navigator.clipboard.readText()).toBe("10");
  });

  it("clears the buffer", async () => {
    const user = userEvent.setup();
    const { buffer, container } = renderPanel();
    act(() => {
      buffer.toggleTeam(TEAM);
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(buffer.getState().teams.size).toBe(0);
    expect(container).toBeEmptyDOMElement();
  });
});
