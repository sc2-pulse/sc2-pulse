import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import { proPlayerQuery } from "../../../core/queries/characters";
import { proPlayersQuery } from "../../../core/queries/reveal";
import {
  createGate,
  recordingRequests,
  type Gate,
} from "../../../core/services/testing/fakes";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { RevealView } from "./RevealView";

/** Players 1 and 8; a save increments the player's version. */
function fakeApi() {
  const versions = new Map([
    [1, 1],
    [8, 3],
  ]);
  const saves: unknown[] = [];
  /** By request, e.g. "load 1" or "save 1". */
  const gates = new Map<string, Gate>();
  const failing = new Set<string>();
  const started: string[] = [];
  const answer = async (name: string, body: () => unknown) => {
    started.push(name);
    const isFailing = failing.has(name);
    await gates.get(name)?.opened;
    return isFailing
      ? new Response(null, { status: 500 })
      : Response.json(body());
  };
  const fetch = async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname === "/api/revealed/players")
      return Response.json(
        [...versions.keys()].map((id) => ({ id, nickname: `P${String(id)}` })),
      );
    if (url.pathname === "/api/entities") {
      const id = Number(url.searchParams.get("proPlayerId"));
      const version = versions.get(id);
      return answer(`load ${String(id)}`, () => ({
        proPlayers:
          version === undefined
            ? []
            : [
                {
                  proPlayer: { id, nickname: `P${String(id)}`, version },
                  links: [],
                },
              ],
      }));
    }
    if (url.pathname === "/api/reveal/player/edit") {
      const form = (await request.json()) as {
        proPlayer: { id?: number; nickname: string };
      };
      saves.push(form);
      const id = form.proPlayer.id ?? 9;
      return answer(`save ${String(id)}`, () => {
        versions.set(id, (versions.get(id) ?? 0) + 1);
        return {
          proPlayer: { ...form.proPlayer, id, version: versions.get(id) },
          links: [],
        };
      });
    }
    return Response.json([]);
  };
  return { versions, saves, gates, failing, started, fetch };
}

async function renderEditor() {
  const api = fakeApi();
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => "token",
    fetch: api.fetch,
  });
  const showError = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const settings = new SettingsStore(new MemoryStorage());
  render(
    <RuntimeConfigProvider config={testRuntimeConfig({})}>
      <SettingsProvider store={settings}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={client}>
            <RevealView
              shownCharacter={() => null}
              onRevealed={vi.fn()}
              runRequest={recordingRequests().run}
              showError={showError}
            />
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>,
  );
  const players = () =>
    queryClient.getQueryData(proPlayersQuery(client).queryKey);
  await waitFor(() => {
    expect(players()).toHaveLength(2);
  });
  const user = userEvent.setup();
  const click = (name: string) =>
    user.click(screen.getByRole("button", { name }));
  return {
    api,
    client,
    players,
    queryClient,
    showError,
    user,
    click,
    edit: async (proPlayerId: number) => {
      await user.clear(playerSearch());
      await user.type(playerSearch(), `P${String(proPlayerId)}`);
      await click("Edit");
    },
    /** Opens the gate, waits until the answer is handled. */
    finish: async (gate: Gate) => {
      await act(async () => {
        gate.open();
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
    },
  };
}

const playerSearch = () => screen.getByLabelText("Player search");
const tag = () => screen.getByLabelText("Tag");
const isOpen = () =>
  screen.getByLabelText("Pro player form").getAttribute("aria-expanded") ===
  "true";
const version = () =>
  document.querySelector<HTMLInputElement>('[name="pro-player-version"]')
    ?.value;
const loading = () => screen.queryByLabelText("Loading...");
const failure = () => screen.queryByLabelText("Failed to load data");

describe("pro player editor of the reveal view", () => {
  it("opens the picked player once it's loaded, saves it and shows the saved one", async () => {
    const { api, client, players, queryClient, user, click, edit } =
      await renderEditor();
    const gate = createGate();
    api.gates.set("load 8", gate);

    await edit(8);
    expect(loading()).toBeInTheDocument();
    expect(isOpen()).toBe(false);
    gate.open();
    await waitFor(() => {
      expect(tag()).toHaveValue("P8");
    });
    expect(isOpen()).toBe(true);
    expect(loading()).toBeNull();
    const input = tag();
    await user.type(input, "x");
    await click("Save");

    await waitFor(() => {
      expect(version()).toBe("4");
    });
    expect(api.saves).toEqual([
      { proPlayer: { id: 8, nickname: "P8x", version: 3 }, links: [] },
    ]);
    // The same form, not a new one.
    expect(tag()).toBe(input);
    const saved = { id: 8, nickname: "P8x", version: 4 };
    expect(players()).toContainEqual(saved);
    expect(
      queryClient.getQueryData(proPlayerQuery(client, 8).queryKey),
    ).toMatchObject({ proPlayer: saved });
  });

  it("creates a player in an empty form and picks it", async () => {
    const { api, user, click, edit } = await renderEditor();
    await edit(8);
    await waitFor(() => {
      expect(tag()).toHaveValue("P8");
    });

    await click("New");
    expect(tag()).toHaveValue("");
    await user.type(tag(), "Ada");
    await click("Save");

    await waitFor(() => {
      expect(version()).toBe("1");
    });
    expect(api.saves).toEqual([{ proPlayer: { nickname: "Ada" }, links: [] }]);
    expect(playerSearch()).toHaveValue("Ada");
  });

  it("opens an empty form if no player is picked", async () => {
    const { api, click } = await renderEditor();

    await click("Edit");

    expect(isOpen()).toBe(true);
    expect(tag()).toBeEnabled();
    expect(tag()).toHaveValue("");
    expect(api.started).toEqual([]);
  });

  it("keeps the unsaved changes and shows the error if saving fails", async () => {
    const { api, showError, user, click, edit } = await renderEditor();
    api.failing.add("save 8");
    await edit(8);
    await waitFor(() => {
      expect(tag()).toHaveValue("P8");
    });
    await user.type(tag(), "x");

    await click("Save");

    await waitFor(() => {
      expect(failure()).toBeInTheDocument();
    });
    expect(showError).toHaveBeenCalledOnce();
    expect(tag()).toHaveValue("P8x");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it.each([false, true])(
    "shows no other player while the next one loads (failing: %s)",
    async (isFailing) => {
      const { api, edit, finish } = await renderEditor();
      await edit(8);
      await waitFor(() => {
        expect(tag()).toHaveValue("P8");
      });
      const gate = createGate();
      api.gates.set("load 1", gate);
      if (isFailing) api.failing.add("load 1");

      await edit(1);

      expect(loading()).toBeInTheDocument();
      expect(isOpen()).toBe(true);
      expect(tag()).toHaveValue("");
      expect(tag()).toBeDisabled();
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
      await finish(gate);
      expect(loading()).toBeNull();
      expect(tag()).toHaveValue(isFailing ? "" : "P1");
      if (isFailing) expect(failure()).toBeInTheDocument();
      else expect(tag()).toBeEnabled();
    },
  );

  it("marks a player that doesn't exist anymore", async () => {
    const { api, edit } = await renderEditor();
    api.versions.delete(8);

    await edit(8);

    await waitFor(() => {
      expect(failure()).toBeInTheDocument();
    });
    expect(isOpen()).toBe(false);
  });

  it("loads the shown player again without its unsaved changes or older version", async () => {
    const { api, user, edit } = await renderEditor();
    await edit(8);
    await waitFor(() => {
      expect(version()).toBe("3");
    });
    await user.type(tag(), "x");
    api.versions.set(8, 5);

    await edit(8);

    expect(version()).not.toBe("3");
    await waitFor(() => {
      expect(version()).toBe("5");
    });
    expect(tag()).toHaveValue("P8");
  });

  it("keeps unsaved changes if the player is loaded again elsewhere", async () => {
    const { client, queryClient, user, edit } = await renderEditor();
    await edit(8);
    await waitFor(() => {
      expect(tag()).toHaveValue("P8");
    });
    await user.type(tag(), "x");

    await act(() =>
      queryClient.invalidateQueries({
        queryKey: proPlayerQuery(client, 8).queryKey,
      }),
    );

    expect(tag()).toHaveValue("P8x");
    expect(tag()).toBeEnabled();
  });

  it.each([false, true])(
    "ignores a slower older player (failing: %s)",
    async (isFailing) => {
      const { api, edit, finish } = await renderEditor();
      const gate = createGate();
      api.gates.set("load 1", gate);
      if (isFailing) api.failing.add("load 1");

      await edit(1);
      await edit(8);
      await waitFor(() => {
        expect(tag()).toHaveValue("P8");
      });
      await finish(gate);

      expect(tag()).toHaveValue("P8");
      expect(failure()).toBeNull();
    },
  );

  it("keeps a new player's form when an older one is loaded", async () => {
    const { api, user, click, edit, finish } = await renderEditor();
    const gate = createGate();
    api.gates.set("load 1", gate);

    await edit(1);
    await click("New");
    await user.type(tag(), "Ada");
    await finish(gate);

    expect(tag()).toHaveValue("Ada");
    expect(loading()).toBeNull();
  });

  it.each([false, true])(
    "keeps the player opened since a slow save (failing: %s)",
    async (isFailing) => {
      const { api, players, showError, user, click, edit, finish } =
        await renderEditor();
      await edit(1);
      await waitFor(() => {
        expect(tag()).toHaveValue("P1");
      });
      const gate = createGate();
      api.gates.set("save 1", gate);
      if (isFailing) api.failing.add("save 1");
      await user.type(tag(), "x");
      await click("Save");
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

      await edit(8);
      await waitFor(() => {
        expect(tag()).toHaveValue("P8");
      });
      await finish(gate);

      expect(tag()).toHaveValue("P8");
      expect(failure()).toBeNull();
      expect(playerSearch()).toHaveValue("P8");
      expect(showError).toHaveBeenCalledTimes(isFailing ? 1 : 0);
      if (!isFailing)
        expect(players()).toContainEqual({
          id: 1,
          nickname: "P1x",
          version: 2,
        });
    },
  );
});
