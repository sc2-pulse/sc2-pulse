import { startBrowserContainer } from "./browserContainer";
import { HARNESS_ENV } from "./environment";
import { loadFixtures, readShell, VITE_ENTRY_MARKER } from "./fixtures";
import { startFixtureServer, type PageRenderer } from "./fixtureServer";
import { viteEntryTags } from "./viteEntry";

// AppShellController's routes: the backend renders one shell for all of them
// (plan §11.3), recorded at "/".
const APP_PATH =
  /^\/($|ladder|stats|search|personal|settings|character\/|group|versus|team\/history)/;

// Like the backend: the theme cookie selects the shell, light by default; a
// signed-in user (the user cookie) gets its own shells, never anonymous ones.
async function shellRenderer(): Promise<PageRenderer> {
  const { shells } = await loadFixtures();
  const entryTags = await viteEntryTags("index.ts");
  return async (path, theme, user) => {
    const shellPath = APP_PATH.test(path) ? "/" : path;
    const userShells = shells.filter(
      (s) => s.path === shellPath && s.user === (user ?? null),
    );
    const shell =
      userShells.find((s) => s.theme === theme) ??
      userShells.find((s) => s.theme === "light");
    if (shell === undefined) return undefined;
    return (await readShell(shell)).replace(VITE_ENTRY_MARKER, entryTags);
  };
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const server = await startFixtureServer(await shellRenderer());
  const browser = await startBrowserContainer().catch(
    async (error: unknown) => {
      await server.close();
      throw error;
    },
  );
  // Workers inherit the environment of the main process.
  process.env[HARNESS_ENV.baseUrl] = server.baseUrl;
  process.env[HARNESS_ENV.wsEndpoint] = browser.wsEndpoint;
  // Ryuk may be disabled: nothing else would remove the container.
  return async () => {
    await Promise.all([server.close(), browser.stop()]);
  };
}
