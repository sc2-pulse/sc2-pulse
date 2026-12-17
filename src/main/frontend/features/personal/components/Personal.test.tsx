import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createMyAccount } from "../../../core/auth/myAccount";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import type {
  CommonPersonalData,
  LadderDiscordUser,
} from "../../../core/queries/personal";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { MyAccountProvider } from "../../../ui/myAccount";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { PersonalController } from "../controller";
import { FollowingCharacters } from "./FollowingCharacters";
import { PersonalAccount } from "./PersonalAccount";
import { PersonalCharacters } from "./PersonalCharacters";
import { PersonalLogin } from "./PersonalLogin";
import { PersonalTabName } from "./PersonalTabName";

function character(id: number, name: string): LadderDistinctCharacter {
  return {
    currentStats: { rating: 3000, gamesPlayed: 10 },
    previousStats: {},
    ratingMax: 3100,
    totalGamesPlayed: 100,
    members: {
      character: {
        id,
        accountId: id,
        battlenetId: id,
        realm: 1,
        region: "EU",
        name: `${name}#1`,
      },
      account: { id, partition: "GLOBAL", battleTag: `${name}#123` },
    },
  };
}

function personalData(
  changes: Partial<CommonPersonalData> = {},
): CommonPersonalData {
  return {
    account: { id: 1, partition: "GLOBAL", battleTag: "Me#1" },
    roles: ["USER", "MODERATOR"],
    characters: [character(1, "Mine")],
    accountFollowings: [{ accountId: 1, followingAccountId: 2 }],
    followingCharacters: [character(2, "Followed")],
    discordUser: null,
    ...changes,
  };
}

const DISCORD_USER: LadderDiscordUser = {
  user: { name: "discorduser", discriminator: 1234 },
  meta: { public: true },
};

function config(battleNetGlobalLoginEnabled = false): RuntimeConfig {
  return {
    contextPath: "/ctx",
    applicationVersion: "1",
    debug: false,
    authenticatedName: null,
    roles: [],
    sessionTimeoutSeconds: 1800,
    alternativeUpdateRegions: [],
    matchBatchSize: 10,
    patchLastBuild: 0,
    streamServices: [],
    battleNetGlobalLoginEnabled,
  };
}

let controller: PersonalController & {
  unlinkDiscord: ReturnType<typeof vi.fn>;
  setDiscordPublic: ReturnType<typeof vi.fn>;
  csrfFormField: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  controller = {
    oauthError: false,
    unlinkDiscord: vi.fn(() => Promise.resolve()),
    setDiscordPublic: vi.fn(() => Promise.resolve()),
    csrfFormField: vi.fn(() =>
      Promise.resolve({ name: "_csrf", value: "token" }),
    ),
  };
});
afterEach(() => {
  vi.restoreAllMocks();
});

function renderSignedIn(
  view: ReactNode,
  data: CommonPersonalData | null,
  runtimeConfig = config(),
) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests")),
  });
  return render(view, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={runtimeConfig}>
        <SettingsProvider store={new SettingsStore(new MemoryStorage())}>
          <MyAccountProvider account={createMyAccount(client, data)}>
            {children}
          </MyAccountProvider>
        </SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
}

describe("PersonalTabName", () => {
  it("is the BattleTag when signed in, My otherwise", () => {
    const { unmount } = renderSignedIn(<PersonalTabName />, personalData());
    expect(document.body).toHaveTextContent("Me#1");
    unmount();

    renderSignedIn(<PersonalTabName />, null);
    expect(document.body).toHaveTextContent("My");
  });
});

describe("PersonalLogin", () => {
  it("offers the login when signed out", () => {
    renderSignedIn(
      <PersonalLogin controller={controller} />,
      null,
      config(true),
    );

    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "BattleNet Global" }),
    ).toHaveAttribute("href", "/ctx/oauth2/authorization/sc2-lg-us");
    expect(screen.queryByText(/The authentication attempt failed/)).toBeNull();
  });

  it("shows the login error and no disabled login", () => {
    controller = { ...controller, oauthError: true };
    renderSignedIn(<PersonalLogin controller={controller} />, null);

    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getByText(/The authentication attempt failed/),
    ).toBeInTheDocument();
  });

  it("is empty when signed in", () => {
    const { container } = renderSignedIn(
      <PersonalLogin controller={controller} />,
      personalData(),
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe("PersonalCharacters and FollowingCharacters", () => {
  it("list the account's and the followed characters", () => {
    renderSignedIn(
      <>
        <PersonalCharacters />
        <FollowingCharacters />
      </>,
      personalData(),
    );

    const mine = document.getElementById("personal-characters-table");
    const followed = document.getElementById("following-characters-table");
    expect(mine).toHaveTextContent("Your characters");
    expect(mine?.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(mine).toHaveTextContent("Mine#123");
    expect(followed).toHaveTextContent("Players you follow");
    expect(followed?.querySelectorAll("tbody tr")).toHaveLength(1);
    // Followed players are highlighted.
    expect(followed?.querySelector(".player-link")).toHaveClass("text-success");
    expect(
      screen.getByRole("link", { name: "Import your BattleNet profile" }),
    ).toHaveAttribute("href", "/ctx/data/battle-net");
  });
});

describe("PersonalAccount", () => {
  it("shows the BattleTag, the sorted roles and the Discord link", () => {
    renderSignedIn(<PersonalAccount controller={controller} />, personalData());

    expect(document.getElementById("login-battletag")).toHaveTextContent(
      "Me#1",
    );
    expect(document.getElementById("login-roles")).toHaveTextContent(
      "MODERATOR, USER",
    );
    expect(screen.getByRole("link", { name: "Link" })).toHaveAttribute(
      "href",
      "/ctx/verify/discord",
    );
    expect(document.querySelector(".ineligible")).toHaveClass("d-none");
  });

  it("unlinks the linked Discord user and changes its visibility", async () => {
    const user = userEvent.setup();
    renderSignedIn(
      <PersonalAccount controller={controller} />,
      personalData({ discordUser: DISCORD_USER }),
    );
    const row = document.getElementById("account-connection-discord");
    expect(row).toHaveTextContent("discorduser#1234");
    const isPublic = screen.getByRole("checkbox", { name: "Public" });
    expect(isPublic).toBeChecked();

    await user.click(isPublic);
    await user.click(screen.getByRole("button", { name: "Unlink" }));

    expect(controller.setDiscordPublic).toHaveBeenCalledWith(false);
    expect(controller.unlinkDiscord).toHaveBeenCalledOnce();
  });

  it("leaves out the discriminator of new Discord names", () => {
    renderSignedIn(
      <PersonalAccount controller={controller} />,
      personalData({
        discordUser: { user: { name: "newname", discriminator: 0 } },
      }),
    );

    expect(
      document.querySelector(".account-connection-name"),
    ).toHaveTextContent(/^newname$/);
    expect(screen.getByRole("checkbox", { name: "Public" })).not.toBeChecked();
  });

  it("disables the linked services without characters", () => {
    renderSignedIn(
      <PersonalAccount controller={controller} />,
      personalData({ characters: [] }),
    );

    expect(document.querySelector(".eligible")).toHaveClass("d-none");
    expect(document.querySelector(".ineligible")).not.toHaveClass("d-none");
  });

  it("logs out with the CSRF field", async () => {
    const user = userEvent.setup();
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(() => undefined);
    renderSignedIn(<PersonalAccount controller={controller} />, personalData());

    await user.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(submit).toHaveBeenCalledOnce();
    });
    const form = document.querySelector('form[action="/ctx/logout"]');
    expect(form?.querySelector('input[name="_csrf"]')).toHaveValue("token");
  });

  it("doesn't log out without the CSRF field", async () => {
    const user = userEvent.setup();
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(() => undefined);
    controller.csrfFormField.mockResolvedValue(null);
    renderSignedIn(<PersonalAccount controller={controller} />, personalData());

    await user.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(controller.csrfFormField).toHaveBeenCalledOnce();
    });
    expect(submit).not.toHaveBeenCalled();
  });
});
