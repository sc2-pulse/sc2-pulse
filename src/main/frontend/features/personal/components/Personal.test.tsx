import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { errorMessage } from "../../../core/api/errorMessages";
import { createMyAccount } from "../../../core/auth/myAccount";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import type {
  CommonPersonalData,
  LadderDiscordUser,
} from "../../../core/queries/personal";
import {
  createGate,
  recordingRequests,
  type Gate,
} from "../../../core/services/testing/fakes";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { MyAccountProvider } from "../../../ui/myAccount";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { FollowingCharacters } from "./FollowingCharacters";
import { PersonalAccount } from "./PersonalAccount";
import { PersonalCharacters } from "./PersonalCharacters";
import { PersonalLogin } from "./PersonalLogin";
import { PersonalTabName } from "./PersonalTabName";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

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
  return testRuntimeConfig({
    contextPath: "/ctx",
    battleNetGlobalLoginEnabled,
  });
}

/** The requests and what the app showed, in order. */
let calls: string[];
/** The account after a change. */
let changedAccount: CommonPersonalData;
let failing: string | null;
let gate: Gate | null;

beforeEach(() => {
  calls = [];
  changedAccount = personalData();
  failing = null;
  gate = null;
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
    getCsrfToken: () => "cookie-token",
    fetch: async (request) => {
      const { pathname } = new URL(request.url);
      calls.push(`${request.method} ${pathname}`);
      await gate?.opened;
      if (pathname === failing)
        return new Response(null, {
          status: 500,
          statusText: "Internal Server Error",
        });
      if (pathname === "/api/my/common") return Response.json(changedAccount);
      if (pathname === "/api/security/csrf")
        return Response.json({
          parameterName: "_csrf",
          token: "form-token",
          headerName: "X-XSRF-TOKEN",
        });
      return new Response(null, { status: 200 });
    },
  });
  const account = createMyAccount(client, data);
  const queryClient = new QueryClient();
  return render(view, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={runtimeConfig}>
        <SettingsProvider store={new SettingsStore(new MemoryStorage())}>
          <QueryClientProvider client={queryClient}>
            <ApiClientProvider client={client}>
              <MyAccountProvider account={account}>
                {children}
              </MyAccountProvider>
            </ApiClientProvider>
          </QueryClientProvider>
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
    renderSignedIn(<PersonalLogin oauthError={false} />, null, config(true));

    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "BattleNet Global" }),
    ).toHaveAttribute("href", "/ctx/oauth2/authorization/sc2-lg-us");
    expect(screen.queryByText(/The authentication attempt failed/)).toBeNull();
  });

  it("shows the login error and no disabled login", () => {
    renderSignedIn(<PersonalLogin oauthError />, null);

    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getByText(/The authentication attempt failed/),
    ).toBeInTheDocument();
  });

  it("is empty when signed in", () => {
    const { container } = renderSignedIn(
      <PersonalLogin oauthError={false} />,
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

function accountPane() {
  return (
    <PersonalAccount
      runRequest={recordingRequests(calls).run}
      showError={(error) => {
        calls.push(`shown: ${errorMessage(error)}`);
      }}
    />
  );
}

describe("PersonalAccount", () => {
  it("shows the BattleTag, the sorted roles and the Discord link", () => {
    renderSignedIn(accountPane(), personalData());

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

  it("changes the linked Discord user's visibility, shows the clicked value until then", async () => {
    const user = userEvent.setup();
    renderSignedIn(accountPane(), personalData({ discordUser: DISCORD_USER }));
    const row = document.getElementById("account-connection-discord");
    expect(row).toHaveTextContent("discorduser#1234");
    const isPublic = screen.getByRole("checkbox", { name: "Public" });
    expect(isPublic).toBeChecked();
    gate = createGate();
    // The server has the last word.
    changedAccount = personalData({ discordUser: DISCORD_USER });

    await user.click(isPublic);

    expect(isPublic).not.toBeChecked();
    gate.open();
    await waitFor(() => {
      expect(calls).toEqual([
        "begin",
        "POST /api/my/discord/public/false",
        "GET /api/my/common",
        "success",
      ]);
    });
    expect(isPublic).toBeChecked();
  });

  it("unlinks the linked Discord user, then reloads the account", async () => {
    const user = userEvent.setup();
    renderSignedIn(accountPane(), personalData({ discordUser: DISCORD_USER }));

    await user.click(screen.getByRole("button", { name: "Unlink" }));

    expect(await screen.findByRole("link", { name: "Link" })).toBeVisible();
    expect(calls).toEqual([
      "begin",
      "POST /api/my/discord/unlink",
      "GET /api/my/common",
      "success",
    ]);
  });

  it("shows a failure in the error dialog and keeps the account", async () => {
    const user = userEvent.setup();
    failing = "/api/my/discord/unlink";
    renderSignedIn(accountPane(), personalData({ discordUser: DISCORD_USER }));

    await user.click(screen.getByRole("button", { name: "Unlink" }));

    await waitFor(() => {
      expect(calls).toEqual([
        "begin",
        "POST /api/my/discord/unlink",
        "error: 500 Internal Server Error",
      ]);
    });
    expect(screen.getByRole("button", { name: "Unlink" })).toBeVisible();
  });

  it("leaves out the discriminator of new Discord names", () => {
    renderSignedIn(
      accountPane(),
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
    renderSignedIn(accountPane(), personalData({ characters: [] }));

    expect(document.querySelector(".eligible")).toHaveClass("d-none");
    expect(document.querySelector(".ineligible")).not.toHaveClass("d-none");
  });

  it("logs out with the CSRF field", async () => {
    const user = userEvent.setup();
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(() => undefined);
    renderSignedIn(accountPane(), personalData());

    await user.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(submit).toHaveBeenCalledOnce();
    });
    const form = document.querySelector('form[action="/ctx/logout"]');
    expect(form?.querySelector('input[name="_csrf"]')).toHaveValue(
      "form-token",
    );
  });

  it("shows the error instead of logging out without the CSRF field", async () => {
    const user = userEvent.setup();
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(() => undefined);
    failing = "/api/security/csrf";
    renderSignedIn(accountPane(), personalData());

    await user.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(calls).toEqual([
        "GET /api/security/csrf",
        "shown: 500 Internal Server Error",
      ]);
    });
    expect(submit).not.toHaveBeenCalled();
  });
});
