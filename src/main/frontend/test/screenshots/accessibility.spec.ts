import AxeBuilder from "@axe-core/playwright";
import { expect, settle, test } from "./harness/test";
import { VIEWS } from "./views";

// Every kind of page, tab list, table, form, dialog and menu; the other views repeat their markup.
const MAIN_VIEWS: ReadonlySet<string> = new Set([
  "home",
  "settings",
  "ladder",
  "ladder-invalid-params",
  "not-found",
  "stats-global",
  "stats-race",
  "stats-match-up",
  "stats-tier",
  "online",
  "search-character",
  "search-clan",
  "search-vod",
  "search-stream",
  "featured-streams",
  "personal-following",
  "personal-account",
  "reports",
  "character-mmr",
  "character-player",
  "character-staff-voters",
  "character-report-form",
  "reveal",
  "reveal-edit",
  "group-clan-clan",
  "group-character",
  "group-character-links",
  "versus-team",
  "team-history-history",
  "buffer-teams",
  "buffer-tools",
  "about",
]);

// Colors of Bootstrap 4's palette: the style project's job (plan §6.9).
const PALETTE_RULES = ["color-contrast", "link-in-text-block"];

const views = VIEWS.filter((view) => MAIN_VIEWS.has(view.name));
if (views.length !== MAIN_VIEWS.size)
  throw new Error("MAIN_VIEWS has a name without a view");

// One theme: the themes differ only in colors, which aren't checked.
for (const view of views) {
  // Untitled: the test titles are the view names.
  test.describe(() => {
    test.use({ user: view.user ?? null });

    test(view.name, async ({ page }) => {
      if (view.viewport !== undefined)
        await page.setViewportSize(view.viewport);
      await page.goto(view.url);
      await settle(page);
      await view.steps?.(page);
      const { violations } = await new AxeBuilder({ page })
        .disableRules(PALETTE_RULES)
        // In <body>, outside the landmarks; the trigger's aria-describedby leads to it.
        .exclude('[role="tooltip"]')
        .analyze();
      expect(
        violations.map(({ id, help, nodes }) => ({
          id,
          help,
          elements: nodes.map((node) => node.html),
        })),
      ).toEqual([]);
    });
  });
}
