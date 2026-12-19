import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import type { AccountRole } from "../../../core/auth/auth";
import { createMyAccount } from "../../../core/auth/myAccount";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { CommonPersonalData } from "../../../core/queries/personal";
import type { LadderPlayerCharacterReport } from "../../../core/queries/reports";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { MyAccountProvider } from "../../../ui/myAccount";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { ReportsController, ReportsState } from "../controller";
import { AllReports } from "./AllReports";
import { ReportForm } from "./ReportForm";
import { ReportsTabAlert } from "./ReportsTabAlert";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const MODERATOR_ID = 2;

const ACCOUNT: CommonPersonalData = {
  account: { id: MODERATOR_ID, partition: "GLOBAL", battleTag: "Mod#1" },
  roles: ["USER", "MODERATOR"],
  characters: [],
  accountFollowings: [],
  followingCharacters: [],
  discordUser: null,
};

// Evidence 1 reviewed by the moderator, evidence 2 and 3 not.
const REPORT: LadderPlayerCharacterReport = {
  member: {
    character: {
      id: 7,
      accountId: 3,
      battlenetId: 11,
      realm: 2,
      region: "EU",
      name: "Serral#123",
    },
    account: { id: 3, partition: "GLOBAL", battleTag: "Serral#456" },
  },
  report: {
    id: 1,
    playerCharacterId: 7,
    type: "CHEATER",
    status: null,
    restrictions: false,
    archived: false,
    statusChangeDateTime: "2020-01-01T00:00:00Z",
  },
  evidence: [1, 2, 3].map((id) => ({
    evidence: {
      id,
      playerCharacterReportId: 1,
      description: `evidence ${String(id)}`,
      archived: false,
      created: "2020-01-01T00:00:00Z",
      statusChangeDateTime: "2020-01-01T00:00:00Z",
    },
    votes:
      id === 1
        ? [
            {
              vote: {
                evidenceId: 1,
                evidenceCreated: "2020-01-01T00:00:00Z",
                voterAccountId: MODERATOR_ID,
                vote: true,
                updated: "2020-01-02T00:00:00Z",
              },
            },
          ]
        : [],
  })),
};

function config(
  roles: readonly AccountRole[],
  playerComplaintPolicyLink: string | null = "https://localhost/policy",
): RuntimeConfig {
  return testRuntimeConfig({
    authenticatedName: "Mod#1",
    roles: [...roles],
    playerComplaintPolicyLink,
  });
}

function reportsController(
  reports: readonly LadderPlayerCharacterReport[] = [REPORT],
) {
  const state: ReportsState = { reports };
  return {
    getState: () => state,
    subscribe: () => () => undefined,
    start: vi.fn(() => Promise.resolve()),
    load: vi.fn(() => Promise.resolve()),
    vote: vi.fn(() => Promise.resolve()),
    updateEvidenceVotes: vi.fn(),
    report: vi.fn(() => Promise.resolve()),
  } satisfies ReportsController;
}

function renderWith(
  view: ReactNode,
  {
    roles = ["USER", "MODERATOR"],
    settings = new SettingsStore(new MemoryStorage()),
    policyLink = "https://localhost/policy",
  }: {
    roles?: readonly AccountRole[];
    settings?: SettingsStore;
    policyLink?: string | null;
  } = {},
) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests")),
  });
  return render(view, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={config(roles, policyLink)}>
        <SettingsProvider store={settings}>
          <MyAccountProvider account={createMyAccount(client, ACCOUNT)}>
            {children}
          </MyAccountProvider>
        </SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
}

describe("AllReports", () => {
  it("starts loading and shows the reports", () => {
    const controller = reportsController();

    renderWith(<AllReports controller={controller} />);

    expect(controller.start).toHaveBeenCalled();
    expect(document.querySelectorAll(".evidence")).toHaveLength(3);
    expect(screen.getByText("evidence 2")).toBeInTheDocument();
  });

  it("stores the filter and refreshes with it", async () => {
    const user = userEvent.setup();
    const controller = reportsController();
    const settings = new SettingsStore(new MemoryStorage());
    renderWith(<AllReports controller={controller} />, { settings });

    await user.click(screen.getByLabelText("Only unreviewed"));
    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(settings.get(CHARACTER_REPORT_ONLY_UNREVIEWED)).toBe(true);
    expect(controller.load).toHaveBeenCalledWith(true);
  });

  it("restores the stored filter", () => {
    const settings = new SettingsStore(new MemoryStorage());
    settings.set(CHARACTER_REPORT_ONLY_UNREVIEWED, true);

    renderWith(<AllReports controller={reportsController()} />, { settings });

    expect(screen.getByLabelText("Only unreviewed")).toBeChecked();
  });

  it("votes as a moderator", async () => {
    const user = userEvent.setup();
    const controller = reportsController();
    renderWith(<AllReports controller={controller} />);

    const evidence = document.querySelector('[data-evidence-id="2"]');
    const against = evidence?.querySelector('[data-vote="false"]');
    if (!(against instanceof HTMLElement)) throw new Error("no vote count");
    await user.click(against);

    expect(controller.vote).toHaveBeenCalledWith(2, false);
  });
});

describe("ReportsTabAlert", () => {
  it("counts the evidence the moderator hasn't voted on", () => {
    renderWith(<ReportsTabAlert controller={reportsController()} />);

    const alert = document.querySelector(".tab-alert");
    expect(alert).toHaveTextContent("2");
    expect(alert).not.toHaveClass("d-none");
  });

  it("is hidden without unreviewed evidence", () => {
    renderWith(<ReportsTabAlert controller={reportsController([])} />);

    expect(document.querySelector(".tab-alert")).toHaveClass("d-none");
  });

  it.each([
    [["USER", "MODERATOR"], 1],
    [["USER", "ADMIN"], 1],
    [["USER"], 0],
  ] as const)("loads the reports for %j: %d", (roles, starts) => {
    const controller = reportsController();
    renderWith(<ReportsTabAlert controller={controller} />, { roles });

    expect(controller.start).toHaveBeenCalledTimes(starts);
  });

  it("is hidden without the moderator role", () => {
    renderWith(<ReportsTabAlert controller={reportsController()} />, {
      roles: ["USER", "ADMIN"],
    });

    expect(document.querySelector(".tab-alert")).toHaveClass("d-none");
  });
});

describe("ReportForm", () => {
  it("offers the public report types and links the policy", () => {
    renderWith(<ReportForm controller={reportsController()} />);

    const type = screen.getByLabelText("Report type");
    expect(
      Array.from(type.querySelectorAll("option"), (option) => [
        option.value,
        option.textContent,
      ]),
    ).toEqual([
      ["CHEATER", "Cheater"],
      ["GRIEFER", "Stream sniper/team killer"],
    ]);
    expect(type).toHaveValue("CHEATER");
    expect(
      screen.getByRole("link", { name: "player complaint policy" }),
    ).toHaveAttribute("href", "https://localhost/policy");
  });

  it("leaves out the policy if none is configured", () => {
    renderWith(<ReportForm controller={reportsController()} />, {
      policyLink: null,
    });

    expect(document.body).not.toHaveTextContent("complaint policy");
    expect(document.body).toHaveTextContent("Upload your replay to drop.sc");
  });

  it("reports the chosen type with the evidence", async () => {
    const user = userEvent.setup();
    const controller = reportsController();
    renderWith(<ReportForm controller={controller} />);

    await user.selectOptions(screen.getByLabelText("Report type"), "GRIEFER");
    await user.type(
      document.querySelector("#report-character-evidence") ?? document.body,
      "Sniped my stream",
    );
    await user.click(screen.getByRole("button", { name: "Report" }));

    expect(controller.report).toHaveBeenCalledWith({
      type: "GRIEFER",
      evidence: "Sniped my stream",
    });
  });
});
