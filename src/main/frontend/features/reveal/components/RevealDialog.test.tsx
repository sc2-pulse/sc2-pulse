import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { AuditLogEntry, ProPlayer } from "../../../core/queries/reveal";
import {
  createGate,
  recordingRequests,
  type Gate,
} from "../../../core/services/testing/fakes";
import {
  REVEAL_LOG_ACTION,
  REVEAL_LOG_REVEALER,
} from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { RevealDialog } from "./RevealDialog";

const PLAYERS: readonly ProPlayer[] = [
  { id: 1, nickname: "Kestrel", name: "Mira Kestrel" },
  { id: 8, nickname: "Quill" },
  { id: 9, nickname: "Quilly" },
];

function member(id: number, proId?: number): LadderTeamMember {
  return {
    character: {
      id,
      accountId: id * 10,
      battlenetId: id,
      realm: 1,
      region: "US",
      name: "Name#1",
    },
    account: { id: id * 10, partition: "GLOBAL", battleTag: "tag#1" },
    ...(proId === undefined ? {} : { proId }),
  };
}

function logEntry(id: number, changes: Partial<AuditLogEntry> = {}) {
  return {
    id,
    created: `2020-01-0${String(id)}T00:00:00Z`,
    schema: "public",
    table: "pro_team_member",
    action: "UPDATE",
    data: '{"pro_player_id": 8, "name": "Ada"}',
    changedData: '{"name": "Ada Quill"}',
    authorAccountId: 2,
    ...changes,
  } satisfies AuditLogEntry;
}

/** The log's loading indicator is always in view. */
class VisibleIntersectionObserver {
  constructor(readonly callback: IntersectionObserverCallback) {}

  observe() {
    const entry = {
      isIntersecting: true,
    } satisfies Partial<IntersectionObserverEntry>;
    this.callback(
      [entry as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }

  disconnect() {
    // nothing observed
  }
}

/** Requests, and what the app showed, in order. */
let calls: string[];
/** Statuses by path; 200 by default. */
let statuses: Map<string, number>;
let gates: Map<string, Gate>;
let shown: LadderTeamMember | null;
let settings: SettingsStore;

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", VisibleIntersectionObserver);
  calls = [];
  statuses = new Map();
  gates = new Map();
  shown = member(5);
  settings = new SettingsStore(new MemoryStorage());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function answer(request: Request): Promise<Response> {
  const { pathname, search, searchParams } = new URL(request.url);
  const body = pathname === "/api/reveal/import" ? await request.text() : "";
  calls.push(`${request.method} ${pathname}${search}${body}`);
  await gates.get(pathname)?.opened;
  const status = statuses.get(pathname) ?? 200;
  if (status !== 200)
    return new Response(null, { status, statusText: "Failed" });
  switch (pathname) {
    case "/api/revealed/players":
      return Response.json(PLAYERS);
    case "/api/user/role/REVEALER":
      return Response.json([
        { id: 3, partition: "GLOBAL", battleTag: "b#3" },
        { id: 2, partition: "GLOBAL", battleTag: "staff#10" },
      ]);
    case "/api/reveal/log":
      // The blame, the first page, the end.
      if (searchParams.has("accountId"))
        return Response.json({
          result: [
            logEntry(4, { action: "INSERT" }),
            logEntry(3, { action: "INSERT", table: "pro_player_account" }),
          ],
          navigation: {},
        });
      return searchParams.has("idCursor")
        ? new Response(null, { status: 404 })
        : Response.json({
            result:
              searchParams.get("action") === "DELETE" ? [] : [logEntry(1)],
            navigation: {},
          });
    case "/api/entities":
      return Response.json({
        characters: [],
        clans: [],
        accounts: searchParams.getAll("accountId").map((id) => ({
          id: Number(id),
          partition: "GLOBAL",
          battleTag: `staff#${id}0`,
        })),
        proPlayers: searchParams.getAll("proPlayerId").map((id) => ({
          proPlayer: { id: Number(id), nickname: "Quill" },
        })),
      });
    case "/api/reveal/import":
      return Response.json({ id: 10, nickname: "Imported" });
    default:
      return new Response("{}");
  }
}

function renderDialog() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => "token",
    fetch: answer,
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = (open: boolean) => (
    <RuntimeConfigProvider config={testRuntimeConfig({})}>
      <SettingsProvider store={settings}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={client}>
            <RevealDialog
              open={open}
              onClose={() => calls.push("close")}
              shownCharacter={() => shown}
              showRevealed={(id) => calls.push(`show ${String(id)}`)}
              runRequest={recordingRequests(calls).run}
              showError={vi.fn()}
            />
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  const { rerender } = render(view(true));
  return {
    user: userEvent.setup(),
    setOpen: (open: boolean) => {
      rerender(view(open));
    },
  };
}

const playerSearch = () => screen.getByLabelText("Player search");

function revealButton(): HTMLElement {
  const button = document.querySelector(
    '#modal-reveal-player-form button[type="submit"]',
  );
  if (!(button instanceof HTMLElement)) throw new Error("no submit button");
  return button;
}

const playersLoaded = () =>
  waitFor(() => {
    expect(
      document.querySelector("#modal-reveal-player-form .indicator-loading"),
    ).toBeNull();
  });
/** The calls from the first user request on, without the log's. */
const actions = () => calls.slice(calls.indexOf("begin"));
const logRequests = () =>
  calls.filter((call) => call.startsWith("GET /api/reveal/log"));
const shownAction = (name: string) =>
  screen.queryByText(name, { selector: ".action" });

describe("RevealDialog", () => {
  it("can't reveal without a matching player", async () => {
    const { user } = renderDialog();
    await playersLoaded();

    await user.type(playerSearch(), "nobody");

    expect(revealButton()).toHaveTextContent("Reveal");
    expect(revealButton()).toBeDisabled();
    expect(playerSearch()).toHaveClass("text-danger");
  });

  it("marks players that failed to load", async () => {
    statuses.set("/api/revealed/players", 500);
    renderDialog();

    await waitFor(() => {
      expect(
        document.querySelector("#modal-reveal-player-form .loading-error"),
      ).toBeInTheDocument();
    });
  });

  it("searches players, moves and picks with keys, reveals", async () => {
    const { user } = renderDialog();
    await playersLoaded();

    await user.type(playerSearch(), "quil");
    expect(screen.getByLabelText("Quill")).toBeChecked();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByLabelText("Quilly")).toBeChecked();
    await user.keyboard("{Enter}");
    expect(playerSearch()).toHaveValue("Quilly");
    await user.click(revealButton());

    await waitFor(() => {
      expect(actions()).toEqual([
        "begin",
        "POST /api/reveal/50/9",
        "close",
        "show 5",
        "success",
      ]);
    });
  });

  it("stays open if the reveal fails", async () => {
    const { user } = renderDialog();
    await playersLoaded();
    statuses.set("/api/reveal/50/1", 500);

    await user.type(playerSearch(), "kes");
    await user.click(revealButton());

    await waitFor(() => {
      expect(actions()).toEqual([
        "begin",
        "POST /api/reveal/50/1",
        "error: 500 Failed",
      ]);
    });
    expect(revealButton()).toBeEnabled();
  });

  it("unlinks a revealed account's player, says who revealed it", async () => {
    shown = member(5, 8);
    const { user } = renderDialog();
    await waitFor(() => {
      expect(playerSearch()).toHaveValue("Quill");
    });

    expect(playerSearch()).toBeDisabled();
    expect(revealButton()).toHaveTextContent("Unlink");
    expect(revealButton()).toHaveClass("btn-danger");
    await waitFor(() => {
      expect(document.querySelector(".blame")).toHaveTextContent(
        /^Revealed by staff#20 on /,
      );
    });
    expect(logRequests()).toContain(
      "GET /api/reveal/log?limit=30&accountId=50&action=INSERT",
    );
    await user.click(revealButton());
    await waitFor(() => {
      expect(actions()).toContain("DELETE /api/reveal/50/8");
    });
  });

  it.each([false, true])(
    "imports a profile as a form body and picks it (players still loading: %s)",
    async (isLoading) => {
      const gate = createGate();
      if (isLoading) gates.set("/api/revealed/players", gate);
      const { user } = renderDialog();
      if (!isLoading) await playersLoaded();
      const url = "http://aligulac.com/players/10";

      await user.type(screen.getByLabelText("Aligulac profile URL"), url);
      await user.click(screen.getByRole("button", { name: "Import" }));

      await waitFor(() => {
        expect(playerSearch()).toHaveValue("Imported");
      });
      expect(revealButton()).toBeEnabled();
      expect(actions()).toContain(
        `POST /api/reveal/import${new URLSearchParams({ url }).toString()}`,
      );
      // The running request may not know the new player.
      expect(
        calls.filter((call) => call === "GET /api/revealed/players"),
      ).toHaveLength(isLoading ? 2 : 1);
      gate.open();
    },
  );

  it("starts over with the character shown when it's opened again", async () => {
    const { user, setOpen } = renderDialog();
    await playersLoaded();
    await user.type(playerSearch(), "kes");
    setOpen(false);
    shown = member(6, 8);

    // The first one still fades out.
    setOpen(true);

    await waitFor(() => {
      expect(playerSearch()).toHaveValue("Quill");
    });
    await user.click(revealButton());
    await waitFor(() => {
      expect(actions()).toContain("DELETE /api/reveal/60/8");
    });
    expect(
      calls.filter((call) => call === "GET /api/revealed/players"),
    ).toHaveLength(1);
  });

  it("shows the log with the stored filter, pages until an empty one", async () => {
    settings.set(REVEAL_LOG_REVEALER, "2");
    renderDialog();

    await waitFor(() => {
      expect(shownAction("UPDATE")).toHaveClass("text-warning");
    });
    expect(screen.getByLabelText("Revealer")).toHaveValue("2");
    expect(
      Array.from(
        screen.getByLabelText("Revealer").querySelectorAll("option"),
        (option) => option.textContent,
      ),
    ).toEqual(["All", "Non-system", "staff#10", "b#3"]);
    const entry = document.querySelector("#reveal-log-entries .entry");
    expect(entry?.querySelector(".author")).toHaveTextContent("staff#20");
    expect(entry?.querySelector(".entities a")).toHaveTextContent("Quill");
    expect(entry?.querySelector("td.text-danger")).toHaveTextContent("Ada");
    expect(
      entry?.querySelectorAll("tr")[2]?.querySelector("td.text-success"),
    ).toHaveTextContent("Ada Quill");
    await waitFor(() => {
      expect(logRequests()).toEqual([
        "GET /api/reveal/log?limit=30&authorAccountId=2&excludeSystemAuthor=false",
        "GET /api/reveal/log?limit=30&idCursor=1&createdCursor=2020-01-01T00%3A00%3A00Z&authorAccountId=2&excludeSystemAuthor=false",
      ]);
    });
  });

  it("keeps the shown entries until another filter's replace them", async () => {
    const { user } = renderDialog();
    await waitFor(() => {
      expect(shownAction("UPDATE")).toBeInTheDocument();
      expect(logRequests()).toHaveLength(2);
    });
    const gate = createGate();
    gates.set("/api/reveal/log", gate);

    await user.selectOptions(screen.getByLabelText("Action"), "DELETE");

    expect(settings.get(REVEAL_LOG_ACTION)).toBe("DELETE");
    expect(logRequests().at(-1)).toBe(
      "GET /api/reveal/log?limit=30&action=DELETE&excludeSystemAuthor=true",
    );
    expect(shownAction("UPDATE")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    gate.open();
    await waitFor(() => {
      expect(shownAction("UPDATE")).toBeNull();
    });
    expect(screen.queryByLabelText("Loading...")).toBeNull();
  });
});
