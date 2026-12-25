import type { Page } from "@playwright/test";
import { THEMES } from "./harness/fixtures";
import { expect, settle, test, type ApiOverride } from "./harness/test";
import { STATES, VIEWS, type DataSource, type State, type View } from "./views";

// Edge states of every view that loads its own data: hand-written responses replace its data.
function response(state: State, source: DataSource): ApiOverride {
  switch (state) {
    case "loading":
      return "pending";
    case "empty":
      return { status: 200, body: source.empty };
    case "error":
      return { status: 500 };
  }
}

// Blocking requests cover the page while loading and show a modal on errors.
const LOADING_OVERLAY = "#status-generating-fullscreen";
const ERROR_MODAL = "#error-generation";

// Opens the view like a user: a loading overlay blocks the steps, an error modal is closed first.
async function openView(page: Page, view: View, state: State): Promise<void> {
  if (view.viewport !== undefined) await page.setViewportSize(view.viewport);
  await page.goto(view.url);
  await settle(page);
  if (view.steps === undefined) return;
  if (
    state === "loading" &&
    (await page.locator(LOADING_OVERLAY).isVisible())
  ) {
    return;
  }
  if (state === "error" && (await page.locator(ERROR_MODAL).isVisible())) {
    await page.locator(`${ERROR_MODAL} .modal-footer button`).click();
    await expect(page.locator(ERROR_MODAL)).toBeHidden();
    await settle(page);
  }
  await view.steps(page);
}

for (const theme of THEMES) {
  test.describe(theme, () => {
    test.use({ theme });

    for (const view of VIEWS) {
      const sources = view.data ?? [];
      if (sources.length === 0) continue;
      const states = STATES.filter((state) =>
        sources.every((source) => source.states?.includes(state) ?? true),
      );
      // Untitled: the test titles stay "<theme> › <view>-<state>".
      test.describe(() => {
        test.use({ user: view.user ?? null });

        for (const state of states) {
          test(`${view.name}-${state}`, async ({ page, api }) => {
            for (const source of sources)
              api.set(source, response(state, source));
            await openView(page, view, state);
            await expect(page).toHaveScreenshot(
              `${view.name}-${state}-${theme}.png`,
              { fullPage: view.fullPage ?? true },
            );
          });
        }
      });
    }
  });
}
