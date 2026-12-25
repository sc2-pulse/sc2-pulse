import { THEMES } from "./harness/fixtures";
import { expect, settle, test } from "./harness/test";
import { VIEWS } from "./views";

for (const theme of THEMES) {
  test.describe(theme, () => {
    test.use({ theme });

    for (const view of VIEWS) {
      // Untitled: the test titles stay "<theme> › <view>".
      test.describe(() => {
        test.use({ user: view.user ?? null });

        test(view.name, async ({ page }) => {
          if (view.viewport !== undefined)
            await page.setViewportSize(view.viewport);
          await page.goto(view.url);
          await settle(page);
          await view.steps?.(page);
          await expect(page).toHaveScreenshot(`${view.name}-${theme}.png`, {
            fullPage: view.fullPage ?? true,
          });
        });
      });
    }
  });
}
