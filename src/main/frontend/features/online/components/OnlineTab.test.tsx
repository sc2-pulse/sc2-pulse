import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";
import { currentIsoDateString } from "../../../core/time/clock";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { NavigatorProvider } from "../../../ui/links";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { exclusiveEnd, onlineSearchParams } from "../model";
import { onlineUrlQuery } from "../urlQuery";
import { OnlineTab } from "./OnlineTab";

const API = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: () => Promise.reject(new Error("the route's loader loads data")),
});
const CONFIG = testRuntimeConfig({ contextPath: "/sc2" });

const searchOf = (date: string, period: "DAY" | "WEEK" | "MONTH") =>
  onlineSearchParams({ to: exclusiveEnd(date), period }).toString();

/** The tab at `search`; `loaded`: the URL's data is in the cache. */
function renderTab({
  search = "",
  loaded = false,
  storage = new MemoryStorage(),
} = {}) {
  const submitted: string[] = [];
  const showError = vi.fn<(error: unknown) => void>();
  const queryClient = new QueryClient();
  const query = onlineUrlQuery(API, new URLSearchParams(search));
  if (loaded && query !== null) queryClient.setQueryData(query.queryKey, []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={API}>
            <NavigatorProvider
              navigate={(href, options) => {
                if (options?.submitted === true) submitted.push(href);
              }}
            >
              {children}
            </NavigatorProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  const tab = (url: string) => <OnlineTab search={url} showError={showError} />;
  const { rerender } = render(tab(search), { wrapper });
  return {
    submitted,
    showError,
    showUrl: (url: string) => {
      rerender(tab(url));
    },
  };
}

const lastDay = () => screen.getByLabelText("Last day");
const period = () => screen.getByLabelText("Period");
const showButton = () => screen.getByRole("button", { name: "Show" });

describe("OnlineTab", () => {
  it("starts with the week up to today", () => {
    renderTab();

    expect(lastDay()).toHaveValue(currentIsoDateString());
    expect(period()).toHaveValue("WEEK");
    expect(document.getElementById("online-data")).toBeNull();
  });

  it("submits the URL of the picked period", async () => {
    const user = userEvent.setup();
    const { submitted } = renderTab();

    await user.clear(lastDay());
    await user.type(lastDay(), "2020-01-02");
    await user.selectOptions(period(), "DAY");
    await user.click(showButton());

    expect(submitted).toEqual([
      `/sc2/stats/online?${searchOf("2020-01-02", "DAY")}`,
    ]);
  });

  it("shows the charts of the URL's period and the form with it", () => {
    renderTab({ search: searchOf("2020-01-02", "MONTH"), loaded: true });

    expect(lastDay()).toHaveValue("2020-01-02");
    expect(period()).toHaveValue("MONTH");
    expect(document.getElementById("online-players-chart")).not.toBeNull();
    // Game counts only with the "1v1 match = 2 games" setting.
    expect(document.getElementById("online-games")).toHaveClass("d-none");
  });

  it("shows game counts when a match counts per participant", () => {
    renderTab({
      search: searchOf("2020-01-02", "WEEK"),
      loaded: true,
      storage: new MemoryStorage({
        "settings-games-played-number": "participant",
      }),
    });

    expect(document.getElementById("online-games")).not.toHaveClass("d-none");
  });

  it("updates the form in place when another URL is shown", async () => {
    const user = userEvent.setup();
    const { showUrl } = renderTab({ search: searchOf("2020-01-02", "WEEK") });
    const button = showButton();
    await user.click(button);

    showUrl(searchOf("2020-03-04", "DAY"));

    expect(lastDay()).toHaveValue("2020-03-04");
    expect(period()).toHaveValue("DAY");
    expect(button).toHaveFocus();
  });
});
