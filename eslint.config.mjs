import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import boundaries from "eslint-plugin-boundaries";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

const FE = "src/main/frontend";

// Browser globals that only browser-wrapper layers may touch (plan §6.1, §6.10).
const BROWSER_GLOBALS = [
  "window",
  "document",
  "navigator",
  "location",
  "history",
  "matchMedia",
  "IntersectionObserver",
  "ResizeObserver",
  "MutationObserver",
].map((name) => ({
  name,
  message: "Use core/browser (or a ui/ wrapper) instead.",
}));
const STORAGE_GLOBALS = ["localStorage", "sessionStorage"].map((name) => ({
  name,
  message: "Use core/settings instead.",
}));
const FETCH_GLOBAL = [{ name: "fetch", message: "Use core/api instead." }];

const NON_DETERMINISTIC_SYNTAX = [
  {
    selector:
      "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: "Use core/time instead.",
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: "Use core/time instead.",
  },
  {
    selector:
      "CallExpression[callee.object.name='Math'][callee.property.name='random']",
    message: "Not SSR-safe in render code; inject randomness explicitly.",
  },
];
const NEXTJS_HABITS_SYNTAX = [
  {
    selector: "ExpressionStatement[directive=/^use (client|server)$/]",
    message: "Not a Next.js app; no RSC directives.",
  },
  {
    selector: "UnaryExpression[operator='typeof'][argument.name='window']",
    message:
      "No window guards; access browser APIs in effects/handlers via core/browser.",
  },
];

const BROWSER_ONLY_LIBS = {
  group: ["chart.js", "chart.js/*", "chartjs-*", "@floating-ui/*", "hammerjs"],
  message: "Browser-only libraries are allowed only in ui/ wrappers.",
};
const REACT_LIBS = {
  group: ["react", "react/*", "react-dom", "react-dom/*", "@tanstack/react-*"],
  message:
    "core/ is framework-agnostic; React belongs in ui/, features/ or app/.",
};

const element = (type) => ({ element: { type } });
const featureApi = {
  element: { type: "feature", fileInternalPath: "index.ts" },
};

export default defineConfig(
  {
    ignores: [
      "src/main/resources/**",
      "target/**",
      "node/**",
      "node_modules/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["vite.config.mts", "eslint.config.mjs"],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: false,
        project: ["./tsconfig.node.json"],
      },
    },
  },
  {
    // Some ESLint plugins ship no types; type-aware rules would only flag them.
    files: ["eslint.config.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: [`${FE}/**/*.{ts,tsx}`],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
    plugins: { boundaries },
    languageOptions: { globals: globals.browser },
    settings: {
      "boundaries/include": [`${FE}/**/*`],
      "import/resolver": {
        node: { extensions: [".ts", ".tsx", ".js", ".json"] },
      },
      "boundaries/elements": [
        { type: "core", pattern: `${FE}/core/*`, partialMatch: false },
        { type: "ui", pattern: `${FE}/ui`, partialMatch: false },
        { type: "feature", pattern: `${FE}/features/*`, partialMatch: false },
        {
          type: "legacy-bridge",
          pattern: `${FE}/legacy-bridge`,
          partialMatch: false,
        },
        { type: "app", pattern: `${FE}/app`, partialMatch: false },
        { type: "test", pattern: `${FE}/test`, partialMatch: false },
      ],
    },
    rules: {
      // Layering (plan §6.1). Entry files (index.ts, …) are unclassified and may import anything.
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            { from: element("core"), allow: { to: element("core") } },
            { from: element("ui"), allow: { to: element(["core", "ui"]) } },
            {
              from: element("feature"),
              allow: { to: element(["core", "ui", "legacy-bridge"]) },
            },
            // Inside a feature anything goes; other features only through their index.ts.
            {
              from: element("feature"),
              allow: {
                to: element("feature"),
                dependency: { relationship: { to: "internal" } },
              },
            },
            {
              from: element(["feature", "app", "test"]),
              allow: { to: featureApi },
            },
            { from: element("legacy-bridge"), allow: { to: element("core") } },
            {
              from: element("app"),
              allow: { to: element(["core", "ui", "legacy-bridge", "app"]) },
            },
            {
              from: element("test"),
              allow: {
                to: element(["core", "ui", "legacy-bridge", "app", "test"]),
              },
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        ...BROWSER_GLOBALS,
        ...STORAGE_GLOBALS,
        ...FETCH_GLOBAL,
      ],
      "no-restricted-syntax": [
        "error",
        ...NON_DETERMINISTIC_SYNTAX,
        ...NEXTJS_HABITS_SYNTAX,
      ],
      "no-restricted-imports": ["error", { patterns: [BROWSER_ONLY_LIBS] }],
      "no-restricted-exports": [
        "error",
        {
          restrictDefaultExports: {
            direct: true,
            named: true,
            defaultFrom: true,
          },
        },
      ],
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "as", objectLiteralTypeAssertions: "never" },
      ],
    },
  },
  {
    files: [`${FE}/core/**`],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [BROWSER_ONLY_LIBS, REACT_LIBS] },
      ],
    },
  },
  {
    files: [`${FE}/core/browser/**`, `${FE}/ui/**`],
    rules: {
      "no-restricted-globals": ["error", ...STORAGE_GLOBALS, ...FETCH_GLOBAL],
    },
  },
  {
    files: [`${FE}/ui/**`],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: [`${FE}/core/settings/**`],
    rules: { "no-restricted-globals": ["error", ...FETCH_GLOBAL] },
  },
  {
    files: [`${FE}/core/api/**`],
    rules: {
      "no-restricted-globals": [
        "error",
        ...BROWSER_GLOBALS,
        ...STORAGE_GLOBALS,
      ],
    },
  },
  {
    files: [`${FE}/core/time/**`],
    rules: { "no-restricted-syntax": ["error", ...NEXTJS_HABITS_SYNTAX] },
  },
  {
    files: [`${FE}/**/*.test.{ts,tsx}`, `${FE}/test/**`],
    rules: { "no-restricted-globals": "off", "no-restricted-syntax": "off" },
  },
  {
    // Playwright config, harness and specs run in Node (screenshot tests, plan §10.3).
    files: ["playwright.config.mts", `${FE}/test/screenshots/**`],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: false,
        project: ["./tsconfig.playwright.json"],
      },
    },
  },
  {
    // Playwright requires a default export.
    files: [`${FE}/test/screenshots/harness/globalSetup.ts`],
    rules: { "no-restricted-exports": "off" },
  },
  prettier,
);
