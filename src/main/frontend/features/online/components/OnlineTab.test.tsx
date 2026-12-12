import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { seasonStateQuery } from "../../../core/queries/seasonState";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { SettingsProvider } from "../../../ui/settings";
import type { OnlineController } from "../controller";
import { exclusiveEnd, type OnlineParams } from "../model";
import { OnlineTab } from "./OnlineTab";

const API = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: () => Promise.reject(new Error("the controller loads data")),
});

function renderTab(shown: OnlineParams | null, storage = new MemoryStorage()) {
  const queryClient = new QueryClient();
  if (shown !== null)
    queryClient.setQueryData(
      seasonStateQuery(API, shown.to, shown.period).queryKey,
      [],
    );
  const controller: OnlineController = {
    showUrl: () => Promise.resolve(),
    showForm: vi.fn<OnlineController["showForm"]>(() => Promise.resolve()),
    getShown: () => shown,
    subscribe: () => () => undefined,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SettingsProvider store={new SettingsStore(storage)}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={API}>{children}</ApiClientProvider>
      </QueryClientProvider>
    </SettingsProvider>
  );
  render(<OnlineTab controller={controller} />, { wrapper });
  return controller;
}

describe("OnlineTab", () => {
  it("submits the picked period", async () => {
    const user = userEvent.setup();
    const controller = renderTab(null);

    const date = screen.getByLabelText("Last day");
    await user.clear(date);
    await user.type(date, "2020-01-02");
    await user.selectOptions(screen.getByLabelText("Period"), "DAY");
    await user.click(screen.getByRole("button", { name: "Show" }));

    expect(
      vi
        .mocked(controller.showForm)
        .mock.calls.map(([fields]) => fields.toString()),
    ).toEqual(["to=2020-01-02&period=DAY"]);
    expect(document.getElementById("online-data")).toBeNull();
  });

  it("shows the charts of the shown period and starts the form with it", () => {
    const shown = { to: exclusiveEnd("2020-01-02"), period: "MONTH" } as const;
    renderTab(shown);

    expect(screen.getByLabelText("Last day")).toHaveValue("2020-01-02");
    expect(screen.getByLabelText("Period")).toHaveValue("MONTH");
    expect(document.getElementById("online-players-chart")).not.toBeNull();
    // Game counts only with the "1v1 match = 2 games" setting.
    expect(document.getElementById("online-games")).toHaveClass("d-none");
  });

  it("shows game counts when a match counts per participant", () => {
    renderTab(
      { to: exclusiveEnd("2020-01-02"), period: "WEEK" },
      new MemoryStorage({ "settings-games-played-number": "participant" }),
    );
    expect(document.getElementById("online-games")).not.toHaveClass("d-none");
  });
});

describe("OnlineTab history restoration", () => {
  it("updates the form in place when another period is shown", async () => {
    const user = userEvent.setup();
    let shown: OnlineParams | null = null;
    const listeners = new Set<() => void>();
    const queryClient = new QueryClient();
    const restored = { to: exclusiveEnd("2020-03-04"), period: "DAY" } as const;
    queryClient.setQueryData(
      seasonStateQuery(API, restored.to, restored.period).queryKey,
      [],
    );
    const controller: OnlineController = {
      showUrl: () => Promise.resolve(),
      showForm: () => Promise.resolve(),
      getShown: () => shown,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    render(
      <SettingsProvider store={new SettingsStore(new MemoryStorage())}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={API}>
            <OnlineTab controller={controller} />
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>,
    );
    const button = screen.getByRole("button", { name: "Show" });
    await user.click(button);

    act(() => {
      shown = restored;
      for (const listener of listeners) listener();
    });

    expect(screen.getByLabelText("Last day")).toHaveValue("2020-03-04");
    expect(screen.getByLabelText("Period")).toHaveValue("DAY");
    expect(button).toHaveFocus();
  });
});
