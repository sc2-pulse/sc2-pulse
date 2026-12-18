import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApiClient } from "../../core/api/client";
import { LOADING_STATUS } from "../../core/domain/enums";
import type { LadderTeamMember } from "../../core/queries/characters";
import type { AuditLogEntry, ProPlayer } from "../../core/queries/reveal";
import { createRevealController } from "./controller";
import { EMPTY_DRAFT } from "./editor";

const PLAYERS: readonly ProPlayer[] = [
  { id: 1, nickname: "Kestrel", name: "Mira Kestrel" },
  { id: 8, nickname: "Quill" },
];

function member(proId: number | null): LadderTeamMember {
  return {
    character: {
      id: 5,
      accountId: 50,
      battlenetId: 5,
      realm: 1,
      region: "US",
      name: "Name#1",
    },
    account: { id: 50, partition: "GLOBAL", battleTag: "tag#1" },
    ...(proId === null ? {} : { proId }),
  };
}

function logEntry(id: number, changes: Partial<AuditLogEntry> = {}) {
  return {
    id,
    created: `2020-01-0${String(id)}T00:00:00Z`,
    schema: "public",
    table: "pro_player_account",
    action: "INSERT",
    data: `{"account_id": 50, "pro_player_id": 8}`,
    changedData: null,
    authorAccountId: 2,
    ...changes,
  } satisfies AuditLogEntry;
}

const server = setupServer();
let requests: string[];
let legacyCalls: string[];

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function path(request: Request): string {
  const url = new URL(request.url);
  return `${request.method} ${url.pathname}${url.search}`;
}

beforeEach(() => {
  requests = [];
  legacyCalls = [];
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", {
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    updateApplicationVersion: () => legacyCalls.push("version"),
  });
  document.body.innerHTML =
    '<div id="modal-reveal-player" class="modal show"></div>';
  const resolvers = new Map<string, (id: string) => void>();
  Reflect.set(globalThis, "ElementUtil", { ELEMENT_RESOLVERS: resolvers });
  Reflect.set(globalThis, "$", (selector: string) => ({
    modal: (action: string) => {
      legacyCalls.push(`${action}: ${selector}`);
      resolvers.get(selector.slice(1))?.(selector.slice(1));
    },
    on: () => undefined,
  }));
  Reflect.set(globalThis, "BootstrapUtil", {
    showTab: (id: string) => {
      legacyCalls.push(`tab: ${id}`);
      return Promise.resolve();
    },
  });
  server.use(
    http.get("*/api/revealed/players", ({ request }) => {
      requests.push(path(request));
      return HttpResponse.json(PLAYERS);
    }),
    http.get("*/api/user/role/REVEALER", ({ request }) => {
      requests.push(path(request));
      return HttpResponse.json([
        { id: 3, partition: "GLOBAL", battleTag: "b#3" },
        { id: 2, partition: "GLOBAL", battleTag: "a#2" },
      ]);
    }),
    http.get("*/api/reveal/log", ({ request }) => {
      requests.push(path(request));
      const url = new URL(request.url);
      if (url.searchParams.has("idCursor"))
        return new HttpResponse(null, { status: 404 });
      return HttpResponse.json({
        result: [logEntry(2), logEntry(1, { authorAccountId: null })],
        navigation: {},
      });
    }),
    http.get("*/api/entities", ({ request }) => {
      requests.push(path(request));
      const url = new URL(request.url);
      return HttpResponse.json({
        characters: [],
        clans: [],
        accounts: url.searchParams.getAll("accountId").map((id) => ({
          id: Number(id),
          partition: "GLOBAL",
          battleTag: `a#${id}`,
        })),
        proPlayers: url.searchParams.getAll("proPlayerId").map((id) => ({
          proPlayer: { id: Number(id), nickname: "Quill", version: 3 },
          links: [],
        })),
      });
    }),
  );
});

function revealController(proId: number | null = null) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => "token",
    fetch: (request) => fetch(request),
  });
  const openCharacter = vi.fn((characterId: number) => {
    legacyCalls.push(`open: ${String(characterId)}`);
    return Promise.resolve();
  });
  const reportError = vi.fn();
  const controller = createRevealController({
    client,
    shownCharacter: () => member(proId),
    openCharacter,
    reportError,
  });
  return { controller, openCharacter, reportError };
}

describe("createRevealController", () => {
  it("picks the revealed account's player, blames its revealer", async () => {
    const { controller } = revealController(8);

    controller.open();

    await vi.waitFor(() => {
      expect(controller.getState().blame).not.toBeNull();
    });
    const state = controller.getState();
    expect(state.player).toEqual({
      search: "Quill",
      selected: 8,
      shown: false,
    });
    // the first pro_player_account insert of the account's log
    expect(state.blame).toEqual({
      author: "a#2",
      created: "2020-01-02T00:00:00Z",
    });
    expect(state.revealers.map((account) => account.id)).toEqual([2, 3]);
    expect(requests).toContain(
      "GET /api/reveal/log?limit=30&accountId=50&action=INSERT",
    );
  });

  it("loads the players and revealers once", async () => {
    const { controller } = revealController();

    controller.open();
    controller.open();
    await vi.waitFor(() => {
      expect(controller.getState().players).toHaveLength(2);
    });

    expect(
      requests.filter((request) => !request.includes("/api/reveal/log")),
    ).toEqual(["GET /api/revealed/players", "GET /api/user/role/REVEALER"]);
    expect(controller.getState().openId).toBe(2);
  });

  it("reveals the account, opens the character's links again", async () => {
    server.use(
      http.post("*/api/reveal/:accountId/:proPlayerId", ({ request }) => {
        requests.push(path(request));
        return new HttpResponse(null, { status: 200 });
      }),
    );
    const { controller } = revealController();
    controller.open();
    await vi.waitFor(() => {
      expect(controller.getState().players).toHaveLength(2);
    });
    controller.searchPlayer("qui");

    await controller.submit();

    expect(requests).toContain("POST /api/reveal/50/8");
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "open: 5",
      "hide: #modal-reveal-player",
      "tab: player-stats-player-tab",
    ]);
  });

  it("keeps the view if the reveal fails", async () => {
    server.use(
      http.delete(
        "*/api/reveal/:accountId/:proPlayerId",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
    const { controller, openCharacter } = revealController(8);
    controller.open();
    await vi.waitFor(() => {
      expect(controller.getState().player.selected).toBe(8);
    });

    await controller.submit();

    expect(openCharacter).not.toHaveBeenCalled();
    expect(legacyCalls).toEqual(["BEGIN", expect.stringMatching(/^error: /)]);
  });

  it("imports a profile as a form body and picks it", async () => {
    let body = "";
    server.use(
      http.post("*/api/reveal/import", async ({ request }) => {
        body = await request.text();
        return HttpResponse.json({ id: 9, nickname: "Imported" });
      }),
    );
    const { controller } = revealController();

    await controller.importProfile("http://aligulac.com/players/9");

    expect(body).toBe(
      new URLSearchParams({ url: "http://aligulac.com/players/9" }).toString(),
    );
    expect(controller.getState().player).toEqual({
      search: "Imported",
      selected: 9,
      shown: false,
    });
  });

  it("edits the picked player, saves it and shows the saved one", async () => {
    let saved: unknown = null;
    server.use(
      http.post("*/api/reveal/player/edit", async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({
          proPlayer: { id: 8, nickname: "Quill2", version: 4 },
          links: [],
        });
      }),
    );
    const { controller } = revealController(8);
    controller.open();
    await vi.waitFor(() => {
      expect(controller.getState().player.selected).toBe(8);
    });

    await controller.editPlayer();
    expect(controller.getState().editor).toMatchObject({
      open: true,
      status: LOADING_STATUS.COMPLETE,
      draft: { id: "8", nickname: "Quill", version: "3" },
    });
    await controller.savePlayer({
      proPlayer: { id: 8, nickname: "Quill2", version: 3 },
      links: [],
    });

    expect(saved).toEqual({
      proPlayer: { id: 8, nickname: "Quill2", version: 3 },
      links: [],
    });
    expect(controller.getState().editor.draft).toMatchObject({
      nickname: "Quill2",
      version: "4",
    });
    expect(controller.getState().players).toContainEqual({
      id: 8,
      nickname: "Quill2",
      version: 4,
    });
  });

  it("opens an empty form without a picked player", async () => {
    const { controller } = revealController();

    await controller.editPlayer();

    expect(controller.getState().editor).toEqual({
      open: true,
      status: LOADING_STATUS.NONE,
      draft: EMPTY_DRAFT,
    });
  });

  it("marks the form and shows the error if saving fails", async () => {
    server.use(
      http.post(
        "*/api/reveal/player/edit",
        () => new HttpResponse(null, { status: 400 }),
      ),
    );
    const { controller } = revealController();

    await controller.savePlayer({ proPlayer: { nickname: "x" }, links: [] });

    expect(controller.getState().editor.status).toBe(LOADING_STATUS.ERROR);
    expect(legacyCalls).toEqual(["BEGIN", expect.stringMatching(/^error: /)]);
  });

  it("pages the log, loads only unknown entities", async () => {
    const { controller } = revealController();
    const filter = { excludeSystemAuthor: true };

    const first = await controller.loadLogPage(filter, null);
    expect(first.items.map((item) => item.entry.id)).toEqual([2, 1]);
    const again = await controller.loadLogPage(filter, null);
    const last = await controller.loadLogPage(filter, again.after);

    expect(last).toEqual({ items: [], after: null });
    expect(requests).toEqual([
      "GET /api/reveal/log?limit=30&excludeSystemAuthor=true",
      "GET /api/entities?proPlayerId=8&accountId=50&accountId=2",
      "GET /api/reveal/log?limit=30&excludeSystemAuthor=true",
      "GET /api/reveal/log?limit=30&idCursor=1" +
        "&createdCursor=2020-01-01T00%3A00%3A00Z&excludeSystemAuthor=true",
    ]);
    expect(controller.getState().logEntities.accounts.get(2)?.battleTag).toBe(
      "a#2",
    );
  });
});
