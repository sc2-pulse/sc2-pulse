import { readdir, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

export const PROJECT_ROOT = resolve(import.meta.dirname, "../../../..");
export const STATIC_ROOT = join(PROJECT_ROOT, "src/main/resources/static");

export const STATIC_PATH = "/static/";
export const WEBJARS_PATH = "/webjars/";

// Unpacked by maven-dependency-plugin (generate-resources).
const WEBJARS_ROOT = join(
  PROJECT_ROOT,
  "target/webjars/META-INF/resources/webjars",
);
// Spring's content version strategy: /static/sc2-<md5>.css is /static/sc2.css.
const CONTENT_HASH = /-[0-9a-f]{32}(?=\.[^./]+$)/;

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

export function contentType(file: string): string {
  return CONTENT_TYPES[extname(file)] ?? "application/octet-stream";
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
  const nameEnd = relativePath.indexOf("/");
  if (nameEnd < 1) return undefined;
  const library = within(WEBJARS_ROOT, relativePath.slice(0, nameEnd));
  if (library === undefined) return undefined;
  const file = relativePath.slice(nameEnd + 1);
  const direct = within(library, file);
  if (direct !== undefined && (await isFile(direct))) return direct;
  const versions = await readdir(library).catch(() => []);
  for (const version of versions) {
    const path = within(library, `${version}/${file}`);
    if (path !== undefined && (await isFile(path))) return path;
  }
  return undefined;
}

async function resolveStatic(
  relativePath: string,
  staticRoots: readonly string[],
): Promise<string | undefined> {
  for (const root of staticRoots) {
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

/**
 * The local file of a `/static/` or `/webjars/` URL path, as the Spring app
 * serves them; undefined if there's none.
 */
export async function resolveStaticFile(
  pathname: string,
  staticRoots: readonly string[],
): Promise<string | undefined> {
  const path = decodeURIComponent(pathname);
  if (path.startsWith(WEBJARS_PATH))
    return resolveWebjar(path.slice(WEBJARS_PATH.length));
  if (path.startsWith(STATIC_PATH))
    return resolveStatic(path.slice(STATIC_PATH.length), staticRoots);
  return undefined;
}
