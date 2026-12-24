import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import type { AccountRole } from "../../../core/auth/auth";
import { createMyAccount } from "../../../core/auth/myAccount";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type { CommonPersonalData } from "../../../core/queries/personal";
import type {
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../../core/queries/reports";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../../core/settings/keys";
import type { RunRequest } from "../../../core/services/requests";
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
import { AllReports } from "./AllReports";
import { ReportDialog } from "./ReportDialog";
import { ReportsTabAlert } from "./ReportsTabAlert";

const MODERATOR_ID = 2;

const ACCOUNT: CommonPersonalData = {
  account: { id: MODERATOR_ID, partition: "GLOBAL", battleTag: "Mod#1" },
  roles: ["USER", "MODERATOR"],
  characters: [],
  accountFollowings: [],
  followingCharacters: [],
  discordUser: null,
};

function vote(
  evidenceId: number,
  isFor: boolean,
  voterAccountId = MODERATOR_ID,
): LadderEvidenceVote {
  return {
    vote: {
      evidenceId,
      evidenceCreated: "2020-01-01T00:00:00Z",
      voterAccountId,
      vote: isFor,
      updated: "2020-01-02T00:00:00Z",
    },
  };
}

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
    votes: id === 1 ? [vote(1, true)] : [],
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

/** Requests, and what the app showed, in order. */
let calls: string[];
let reports: readonly LadderPlayerCharacterReport[];
/** Statuses by path; 200 by default. */
let statuses: Map<string, number>;
let gate: Gate | null;
let shownCharacterId: number | null;

const STATUS_TEXTS: ReadonlyMap<number, string> = new Map([
  [409, "Conflict"],
  [429, "Too Many Requests"],
  [500, "Internal Server Error"],
]);
const LIST = "GET /api/character/report/list";
const NEW_REPORT_PATH = "/api/character/report/new";

beforeEach(() => {
  calls = [];
  reports = [REPORT];
  statuses = new Map();
  gate = null;
  shownCharacterId = 7;
});

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const body = pathname === NEW_REPORT_PATH ? ` ${await request.text()}` : "";
  calls.push(`${request.method} ${pathname}${body}`);
  const listed = reports;
  await gate?.opened;
  const status = statuses.get(pathname) ?? 200;
  if (status !== 200)
    return new Response(null, {
      status,
      statusText: STATUS_TEXTS.get(status) ?? "",
    });
  const [, evidenceId, isFor] =
    /\/report\/vote\/(\d+)\/(\w+)$/.exec(pathname) ?? [];
  if (evidenceId !== undefined)
    return Response.json([vote(Number(evidenceId), isFor === "true")]);
  if (pathname === "/api/user/mods/tags") return Response.json(["Mod#1"]);
  return pathname === NEW_REPORT_PATH
    ? new Response("{}")
    : Response.json(listed);
}

const run: RunRequest = (task) => recordingRequests(calls).run(task);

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
    fetch: answer,
  });
  const account = createMyAccount(client, ACCOUNT);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(view, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={config(roles, policyLink)}>
        <SettingsProvider store={settings}>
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

const evidence = () =>
  Array.from(document.querySelectorAll(".evidence"), (element) =>
    Number(element.getAttribute("data-evidence-id")),
  );
const shown = (ids: readonly number[]) =>
  waitFor(() => {
    expect(evidence()).toEqual(ids);
  });
const voteElement = (evidenceId: number, isFor: boolean) => {
  const element = document.querySelector(
    `[data-evidence-id="${String(evidenceId)}"] [data-vote="${String(isFor)}"]`,
  );
  if (!(element instanceof HTMLElement)) throw new Error("no vote count");
  return element;
};
const alert = () => document.querySelector(".tab-alert");
const refresh = () => screen.getByRole("button", { name: "Refresh" });

describe("AllReports", () => {
  it("loads the list once for the tab and its alerts", async () => {
    renderWith(
      <>
        <ReportsTabAlert />
        <AllReports runRequest={run} />
      </>,
    );

    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    await shown([1, 2, 3]);
    expect(screen.queryByLabelText("Loading...")).toBeNull();
    // Not a user request: no loading overlay.
    expect(calls).toEqual([LIST]);
  });

  it("applies a changed filter on refresh, the shown reports stay until it's loaded", async () => {
    const user = userEvent.setup();
    const settings = new SettingsStore(new MemoryStorage());
    renderWith(<AllReports runRequest={run} />, { settings });
    await shown([1, 2, 3]);
    gate = createGate();

    await user.click(screen.getByLabelText("Only unreviewed"));
    expect(settings.get(CHARACTER_REPORT_ONLY_UNREVIEWED)).toBe(true);
    expect(calls).toEqual([LIST]);
    await user.click(refresh());

    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    expect(evidence()).toEqual([1, 2, 3]);
    gate.open();
    await shown([2, 3]);
    expect(calls).toEqual([LIST, LIST]);
  });

  it("starts with the stored filter", async () => {
    const settings = new SettingsStore(new MemoryStorage());
    settings.set(CHARACTER_REPORT_ONLY_UNREVIEWED, true);

    renderWith(<AllReports runRequest={run} />, { settings });

    expect(screen.getByLabelText("Only unreviewed")).toBeChecked();
    await shown([2, 3]);
  });

  it("shows only the error mark after a failed refresh, the next one retries", async () => {
    const user = userEvent.setup();
    renderWith(<AllReports runRequest={run} />);
    await shown([1, 2, 3]);
    statuses.set("/api/character/report/list", 500);

    await user.click(refresh());

    expect(
      await screen.findByLabelText("Failed to load data"),
    ).toBeInTheDocument();
    expect(evidence()).toEqual([]);
    statuses.clear();
    await user.click(refresh());
    await shown([1, 2, 3]);
  });

  it("shows a moderator's vote, the evidence stays until refresh", async () => {
    const user = userEvent.setup();
    const settings = new SettingsStore(new MemoryStorage());
    settings.set(CHARACTER_REPORT_ONLY_UNREVIEWED, true);
    renderWith(
      <>
        <ReportsTabAlert />
        <AllReports runRequest={run} />
      </>,
      { settings },
    );
    await shown([2, 3]);
    expect(alert()).toHaveTextContent("2");

    await user.click(voteElement(2, false));

    await waitFor(() => {
      expect(voteElement(2, false)).toHaveClass("bg-danger");
    });
    expect(evidence()).toEqual([2, 3]);
    expect(alert()).toHaveTextContent("1");
    expect(calls).toEqual([
      LIST,
      "begin",
      "POST /api/character/report/vote/2/false",
      "success",
    ]);
  });
});

describe("ReportsTabAlert", () => {
  it("counts the evidence the moderator hasn't voted on", async () => {
    renderWith(<ReportsTabAlert />);

    await waitFor(() => {
      expect(alert()).toHaveTextContent("2");
    });
    expect(alert()).not.toHaveClass("d-none");
  });

  it.each([
    [["USER", "MODERATOR"], [], 1],
    [["USER", "ADMIN"], [REPORT], 1],
    [["USER"], [REPORT], 0],
  ] as const)(
    "is hidden for %j with %j, requests: %d",
    async (roles, listed, requests) => {
      reports = listed;
      renderWith(<ReportsTabAlert />, { roles });

      // Long enough for the answer.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(calls).toHaveLength(requests);
      expect(alert()).toHaveClass("d-none");
    },
  );
});

describe("ReportDialog", () => {
  const dialog = () => (
    <ReportDialog
      open
      onClose={() => calls.push("close")}
      shownCharacterId={() => shownCharacterId}
      runRequest={run}
      showMessage={(header) => calls.push(`message: ${header}`)}
    />
  );
  const MODS = "GET /api/user/mods/tags";

  async function report(text: string) {
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Report type"), "GRIEFER");
    await user.type(
      document.querySelector("#report-character-evidence") ?? document.body,
      text,
    );
    await user.click(screen.getByRole("button", { name: "Report" }));
  }

  it("offers the public report types and links the policy", () => {
    renderWith(dialog());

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
    renderWith(dialog(), { policyLink: null });

    expect(document.body).not.toHaveTextContent("complaint policy");
    expect(document.body).toHaveTextContent("Upload your replay to drop.sc");
  });

  it("reports the shown character in a form body, then closes", async () => {
    renderWith(dialog());

    await report("Sniped me & more");

    await waitFor(() => {
      expect(calls).toEqual([
        MODS,
        "begin",
        `POST ${NEW_REPORT_PATH} playerCharacterId=7&type=GRIEFER&evidence=Sniped+me+%26+more`,
        "close",
        "message: Report submitted",
        "success",
      ]);
    });
  });

  it.each([
    [429, "429 Too Many Requests Daily report cap reached"],
    [409, "409 Conflict Confirmed evidence per report cap reached"],
    [500, "500 Internal Server Error"],
  ])("shows a failed report (%d) in the error dialog", async (status, text) => {
    statuses.set(NEW_REPORT_PATH, status);
    renderWith(dialog());

    await report("Sniped my stream");

    await waitFor(() => {
      expect(calls.at(-1)).toBe(`error: ${text}`);
    });
    expect(calls).not.toContain("close");
  });

  it("reports nothing without a shown character", async () => {
    shownCharacterId = null;
    renderWith(dialog());

    await report("Sniped my stream");

    expect(calls).toEqual([MODS, "begin", "error: No character shown"]);
  });
});
