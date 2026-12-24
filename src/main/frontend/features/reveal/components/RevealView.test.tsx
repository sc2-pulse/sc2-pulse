import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import { LOADING_STATUS } from "../../../core/domain/enums";
import { createGate } from "../../../core/services/testing/fakes";
import { REVEAL_LOG_REVEALER } from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { RevealController, RevealState } from "../controller";
import { draftOf, EMPTY_DRAFT } from "../editor";
import { NO_LOG_ENTITIES, parseLogEntry, withLogEntities } from "../model";
import { emptySelection, pickSelection } from "../selection";
import { RevealView } from "./RevealView";

const PLAYERS = [
  { id: 1, nickname: "Kestrel", name: "Mira Kestrel" },
  { id: 8, nickname: "Quill" },
  { id: 9, nickname: "Quilly" },
];

const STATE: RevealState = {
  openId: 1,
  character: { characterId: 5, accountId: 50, proPlayerId: null },
  players: PLAYERS,
  player: emptySelection(),
  blame: null,
  revealers: [{ id: 2, partition: "GLOBAL", battleTag: "staff#10" }],
  logEntities: withLogEntities(NO_LOG_ENTITIES, {
    characters: [],
    clans: [],
    accounts: [{ id: 2, partition: "GLOBAL", battleTag: "staff#10" }],
    proPlayers: [{ proPlayer: { id: 8, nickname: "Quill" } }],
  }),
  editor: { open: false, status: LOADING_STATUS.NONE, draft: EMPTY_DRAFT },
};

const LOG_PAGE = [
  parseLogEntry({
    id: 1,
    created: "2020-01-01T00:00:00Z",
    schema: "public",
    table: "pro_team_member",
    action: "UPDATE",
    data: '{"pro_player_id": 8, "name": "Ada"}',
    changedData: '{"name": "Ada Quill"}',
    authorAccountId: 2,
  }),
];

// The log's loading indicator is always in view.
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

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", VisibleIntersectionObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function revealController(changes: Partial<RevealState> = {}) {
  const state = { ...STATE, ...changes };
  return {
    getState: () => state,
    subscribe: () => () => undefined,
    open: vi.fn(),
    searchPlayer: vi.fn(),
    pickPlayer: vi.fn(),
    movePlayer: vi.fn(),
    submit: vi.fn(() => Promise.resolve()),
    importProfile: vi.fn(() => Promise.resolve()),
    editPlayer: vi.fn(() => Promise.resolve()),
    newPlayer: vi.fn(),
    toggleEditor: vi.fn(),
    updateDraft: vi.fn(),
    savePlayer: vi.fn(() => Promise.resolve()),
    loadLogPage: vi.fn(() => Promise.resolve({ items: LOG_PAGE, after: null })),
  } satisfies RevealController;
}

function renderView(
  controller: RevealController,
  settings = new SettingsStore(new MemoryStorage()),
) {
  return render(<RevealView controller={controller} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={testRuntimeConfig({})}>
        <SettingsProvider store={settings}>{children}</SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
}

function revealButton(): HTMLElement {
  const button = document.querySelector(
    '#modal-reveal-player-form button[type="submit"]',
  );
  if (!(button instanceof HTMLElement)) throw new Error("no submit button");
  return button;
}

describe("RevealView", () => {
  it("can't reveal without a matching player", () => {
    renderView(revealController());

    expect(revealButton()).toHaveTextContent("Reveal");
    expect(revealButton()).toBeDisabled();
    expect(screen.getByLabelText("Player search")).toHaveClass("text-danger");
  });

  it("searches players, moves and picks with keys, reveals", async () => {
    const user = userEvent.setup();
    const search = pickSelection(
      PLAYERS.map((p) => ({ value: p.id, label: p.nickname })),
      8,
    );
    const controller = revealController({
      player: { ...search, shown: true },
    });
    renderView(controller);

    expect(screen.getByLabelText("Quill")).toBeChecked();
    expect(screen.getByLabelText("Quilly")).not.toBeChecked();
    await user.type(screen.getByLabelText("Player search"), "y");
    expect(controller.searchPlayer).toHaveBeenLastCalledWith("Quilly");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(controller.movePlayer).toHaveBeenCalledWith(true);
    expect(controller.pickPlayer).toHaveBeenCalledWith(8);
    await user.click(screen.getByLabelText("Quilly"));
    expect(controller.pickPlayer).toHaveBeenLastCalledWith(9);
    await user.click(revealButton());
    expect(controller.submit).toHaveBeenCalled();
  });

  it("unlinks a revealed account's player", () => {
    renderView(
      revealController({
        character: { characterId: 5, accountId: 50, proPlayerId: 8 },
        player: { search: "Quill", selected: 8, shown: false },
        blame: { author: "staff#10", created: "2020-01-01T00:00:00Z" },
      }),
    );

    expect(revealButton()).toHaveTextContent("Unlink");
    expect(revealButton()).toHaveClass("btn-danger");
    expect(revealButton()).toBeEnabled();
    expect(screen.getByLabelText("Player search")).toBeDisabled();
    expect(document.querySelector(".blame")).toHaveTextContent(
      /^Revealed by staff#10 on /,
    );
  });

  it("imports a profile", async () => {
    const user = userEvent.setup();
    const controller = revealController();
    renderView(controller);

    await user.type(
      screen.getByLabelText("Aligulac profile URL"),
      "http://aligulac.com/players/1",
    );
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(controller.importProfile).toHaveBeenCalledWith(
      "http://aligulac.com/players/1",
    );
  });

  it("edits, creates and saves pro players", async () => {
    const user = userEvent.setup();
    const controller = revealController({
      editor: {
        open: true,
        status: LOADING_STATUS.COMPLETE,
        draft: draftOf({
          proPlayer: { id: 8, version: 3, nickname: "Quill", country: "GB" },
          links: [
            {
              proPlayerId: 8,
              type: "TWITCH",
              url: "https://www.twitch.tv/quill",
              updated: "2020-01-01T00:00:00Z",
            },
          ],
        }),
      },
    });
    renderView(controller);

    expect(screen.getByLabelText("Tag")).toHaveValue("Quill");
    expect(screen.getByLabelText("Country")).toHaveValue("United Kingdom");
    expect(screen.getByLabelText("Link")).toHaveValue(
      "https://www.twitch.tv/quill",
    );
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(controller.editPlayer).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "New" }));
    expect(controller.newPlayer).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(controller.savePlayer).toHaveBeenCalledWith({
      proPlayer: { id: 8, version: 3, nickname: "Quill", country: "GB" },
      links: ["https://www.twitch.tv/quill"],
    });
  });

  it("shows the log with the stored filter", async () => {
    const settings = new SettingsStore(new MemoryStorage());
    settings.set(REVEAL_LOG_REVEALER, "2");
    const controller = revealController();
    renderView(controller, settings);

    expect(
      await screen.findByText("UPDATE", { selector: ".action" }),
    ).toHaveClass("text-warning");
    expect(controller.loadLogPage).toHaveBeenCalledWith(
      { authorAccountId: 2, excludeSystemAuthor: false },
      null,
    );
    expect(screen.getByLabelText("Revealer")).toHaveValue("2");
    const entry = document.querySelector("#reveal-log-entries .entry");
    expect(entry?.querySelector(".author")).toHaveTextContent("staff#10");
    expect(entry?.querySelector(".entities a")).toHaveTextContent("Quill");
    expect(entry?.querySelector("td.text-danger")).toHaveTextContent("Ada");
    expect(
      entry?.querySelectorAll("tr")[2]?.querySelector("td.text-success"),
    ).toHaveTextContent("Ada Quill");
  });

  it("keeps the shown entries until another filter's replace them", async () => {
    const user = userEvent.setup();
    const gate = createGate();
    const controller = revealController();
    renderView(controller);
    const shownAction = (name: string) =>
      screen.queryByText(name, { selector: ".action" });
    await waitFor(() => {
      expect(shownAction("UPDATE")).toBeInTheDocument();
    });
    vi.mocked(controller.loadLogPage).mockImplementation(async () => {
      await gate.opened;
      return { items: [], after: null };
    });

    await user.selectOptions(screen.getByLabelText("Action"), "DELETE");

    expect(controller.loadLogPage).toHaveBeenLastCalledWith(
      { action: "DELETE", excludeSystemAuthor: true },
      null,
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
