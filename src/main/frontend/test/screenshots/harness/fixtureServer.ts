import { createReadStream } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";

import {
  contentType,
  resolveStaticFile,
  STATIC_ROOT,
} from "../../../dev/staticFiles";
import { PROJECT_ROOT } from "./environment";
import { USER_COOKIE } from "./fixtures";

// The static locations of the dev profile (test resources), then the file locations the
// environment adds, e.g. sponsor images in the devcontainer.
const STATIC_ROOTS = [
  STATIC_ROOT,
  ...["src/test/resources/static", "target/classes/static"].map((root) =>
    join(PROJECT_ROOT, root),
  ),
  ...(process.env.SPRING_WEB_RESOURCES_STATICLOCATIONS ?? "")
    .split(",")
    .map((location) => location.trim())
    .filter((location) => location.startsWith("file:"))
    .map((location) => resolve(location.slice("file:".length))),
];

export interface FixtureServer {
  baseUrl: string;
  close: () => Promise<void>;
}

function cookie(header: string | undefined, name: string): string | undefined {
  return header
    ?.split(";")
    .map((part) => part.trim().split("="))
    .find(([key]) => key === name)?.[1];
}

/**
 * Renders the shell of a path for `theme` and `user` cookie values; undefined
 * if there's none.
 */
export type PageRenderer = (
  path: string,
  theme: string | undefined,
  user: string | undefined,
) => Promise<string | undefined>;

// Serves the page shells and their assets; /api/** is answered by page.route in the specs.
export async function startFixtureServer(
  renderPage: PageRenderer,
): Promise<FixtureServer> {
  const server: Server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? "/", "http://localhost");
      const page = await renderPage(
        url.pathname,
        cookie(request.headers.cookie, "theme"),
        cookie(request.headers.cookie, USER_COOKIE),
      );
      if (page !== undefined) {
        response.writeHead(200, { "content-type": contentType("index.html") });
        response.end(page);
        return;
      }
      const file = await resolveStaticFile(url.pathname, STATIC_ROOTS);
      if (file === undefined) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        "content-type": contentType(file),
      });
      createReadStream(file).pipe(response);
    })().catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://localhost:${String(port)}`,
    close: () =>
      new Promise<void>((done, fail) => {
        server.close((error) => {
          if (error) fail(error);
          else done();
        });
      }),
  };
}
