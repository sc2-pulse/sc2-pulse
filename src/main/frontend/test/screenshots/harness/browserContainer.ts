import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GenericContainer, Wait } from "testcontainers";
import { PROJECT_ROOT } from "./environment";

const SERVER_PORT = 3000;
// Same variable as the Java tests (TestContainersCommonConfig); the engine default may be "host".
const NETWORK =
  process.env.ORG_TESTCONTAINERS_NETWORK_EXTERNAL_NAME ?? "bridge";

// The remote server must run the same Playwright version as the test runner.
function playwrightVersion(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(
      join(PROJECT_ROOT, "node_modules/@playwright/test/package.json"),
      "utf8",
    ),
  );
  if (
    typeof manifest !== "object" ||
    manifest === null ||
    !("version" in manifest) ||
    typeof manifest.version !== "string"
  ) {
    throw new Error("Can't read the @playwright/test version");
  }
  return manifest.version;
}

export interface BrowserContainer {
  wsEndpoint: string;
  stop: () => Promise<void>;
}

// Browser in the official image: same fonts and rendering on every machine (plan O6).
export async function startBrowserContainer(): Promise<BrowserContainer> {
  const version = playwrightVersion();
  const container = await new GenericContainer(
    `mcr.microsoft.com/playwright:v${version}-noble`,
  )
    .withNetworkMode(NETWORK)
    .withUser("pwuser")
    .withWorkingDir("/home/pwuser")
    .withCommand([
      "/bin/sh",
      "-c",
      `npx -y playwright@${version} run-server --port ${String(SERVER_PORT)} --host 0.0.0.0`,
    ])
    .withExposedPorts(SERVER_PORT)
    .withWaitStrategy(Wait.forLogMessage(/Listening on/))
    .withStartupTimeout(180_000)
    .start();
  const host = container.getHost();
  const port = container.getMappedPort(SERVER_PORT);
  return {
    wsEndpoint: `ws://${host}:${String(port)}/`,
    stop: async () => {
      await container.stop();
    },
  };
}
