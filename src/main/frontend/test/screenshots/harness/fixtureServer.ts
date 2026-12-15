import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize, resolve, sep } from "node:path";

import { PROJECT_ROOT } from "./environment";
import { USER_COOKIE } from "./fixtures";

// The static locations of the dev profile (test resources), then the file locations the
// environment adds, e.g. sponsor images in the devcontainer.
const STATIC_ROOTS = [
  ...[
    "src/main/resources/static",
    "src/test/resources/static",
    "target/classes/static",
  ].map((root) => join(PROJECT_ROOT, root)),
  ...(process.env.SPRING_WEB_RESOURCES_STATICLOCATIONS ?? "")
    .split(",")
    .map((location) => location.trim())
    .filter((location) => location.startsWith("file:"))
    .map((location) => resolve(location.slice("file:".length))),
];
// Spring's content version strategy: /static/sc2-<md5>.css is /static/sc2.css.
const CONTENT_HASH = /-[0-9a-f]{32}(?=\.[^./]+$)/;
// Unpacked by maven-dependency-plugin (generate-resources).
const WEBJARS_ROOT = join(
  PROJECT_ROOT,
  "target/webjars/META-INF/resources/webjars",
);

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

export interface FixtureServer {
  baseUrl: string;
  close: () => Promise<void>;
}

function within(root: string, relativePath: string): string | undefined {
  const path = normalize(join(root, relativePath));
  return path.startsWith(root + sep) ? path : undefined;
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

// The app serves webjars without versions (webjars locator); resolve the only version folder.
async function resolveWebjar(
  relativePath: string,
): Promise<string | undefined> {
  const [name, ...rest] = relativePath.split("/");
  if (name === undefined || name === "") return undefined;
  const library = within(WEBJARS_ROOT, name);
  if (library === undefined) return undefined;
  const direct = within(library, rest.join("/"));
  if (direct !== undefined && (await isFile(direct))) return direct;
  const versions = await readdir(library).catch(() => []);
  for (const version of versions) {
    const path = within(library, [version, ...rest].join("/"));
    if (path !== undefined && (await isFile(path))) return path;
  }
  return undefined;
}

async function resolveStatic(
  relativePath: string,
): Promise<string | undefined> {
  for (const root of STATIC_ROOTS) {
    for (const candidate of [
      relativePath,
      relativePath.replace(CONTENT_HASH, ""),
    ]) {
      const path = within(root, candidate);
      if (path !== undefined && (await isFile(path))) return path;
    }
  }
  return undefined;
}

async function resolvePath(pathname: string): Promise<string | undefined> {
  const path = decodeURIComponent(pathname);
  if (path.startsWith("/webjars/")) {
    return resolveWebjar(path.slice("/webjars/".length));
  }
  if (path.startsWith("/static/")) {
    return resolveStatic(path.slice("/static/".length));
  }
  return undefined;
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
        response.writeHead(200, { "content-type": CONTENT_TYPES[".html"] });
        response.end(page);
        return;
      }
      const file = await resolvePath(url.pathname);
      if (file === undefined || !(await isFile(file))) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        "content-type":
          CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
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
