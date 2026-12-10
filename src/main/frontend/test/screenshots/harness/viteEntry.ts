import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { PROJECT_ROOT } from "./environment";

const BASE_PATH = "/static/app/";
const MANIFEST = join(PROJECT_ROOT, "target/classes/static/app/manifest.json");

const manifestSchema = z.record(
  z.string(),
  z.object({
    file: z.string(),
    css: z.array(z.string()).optional(),
    imports: z.array(z.string()).optional(),
  }),
);

type Manifest = z.infer<typeof manifestSchema>;

function chunk(manifest: Manifest, key: string): Manifest[string] {
  const found = manifest[key];
  if (found === undefined) {
    throw new Error(`Vite manifest has no chunk ${key}`);
  }
  return found;
}

// Same tags as fragments/vite.html with ViteManifest#getEntry, from the current build.
export async function viteEntryTags(name: string): Promise<string> {
  const json = await readFile(MANIFEST, "utf8").catch((error: unknown) => {
    throw new Error(`${MANIFEST} not found. Build the frontend first`, {
      cause: error,
    });
  });
  const manifest = manifestSchema.parse(JSON.parse(json));
  const entry = chunk(manifest, name);
  const css = new Set(entry.css);
  const preloads = new Set<string>();
  const visited = new Set([name]);
  const queue = [...(entry.imports ?? [])];
  for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
    if (visited.has(key)) continue;
    visited.add(key);
    const imported = chunk(manifest, key);
    preloads.add(imported.file);
    for (const file of imported.css ?? []) css.add(file);
    queue.push(...(imported.imports ?? []));
  }
  return [
    ...[...css].map(
      (file) => `<link rel="stylesheet" href="${BASE_PATH}${file}"/>`,
    ),
    ...[...preloads].map(
      (file) => `<link rel="modulepreload" href="${BASE_PATH}${file}"/>`,
    ),
    `<script type="module" src="${BASE_PATH}${entry.file}"></script>`,
  ].join("\n");
}
