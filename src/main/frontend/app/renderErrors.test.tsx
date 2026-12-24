import { act, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import type { AppContext } from "./AppProviders";
import { mountApp } from "./mountApp";
import { testAppContext } from "./testing/appContext";

/** Messages of the window's `error` events, which the app shell reports. */
let reported: string[];

beforeEach(() => {
  reported = [];
  const onError = (event: ErrorEvent) => {
    reported.push(event.message);
  };
  window.addEventListener("error", onError);
  onTestFinished(() => {
    window.removeEventListener("error", onError);
  });
  // The test DOM has none.
  vi.stubGlobal("reportError", (error: Error) => {
    window.dispatchEvent(
      new ErrorEvent("error", { error, message: error.message }),
    );
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function mount(path: string, context: AppContext) {
  history.replaceState(null, "", path);
  const element = document.createElement("div");
  document.body.append(element);
  const root = await act(async () => {
    const mounted = mountApp(element, context);
    await Promise.resolve();
    return mounted;
  });
  onTestFinished(() => {
    act(() => {
      root.unmount();
    });
    element.remove();
  });
  return { element };
}

it("offers a reload when the whole page fails", async () => {
  const context = testAppContext();
  const { element } = await mount("/settings", {
    ...context,
    dialogs: {
      ...context.dialogs,
      getState: () => {
        throw new Error("layout bug");
      },
    },
  });

  expect(
    await within(element).findByRole("button", { name: "Reload" }),
  ).toBeInTheDocument();
  expect(reported).toEqual(["layout bug"]);
});
