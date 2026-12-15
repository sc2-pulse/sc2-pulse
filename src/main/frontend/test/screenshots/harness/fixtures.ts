import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { PROJECT_ROOT } from "./environment";

// Recorded by ScreenshotFixturesIT; local only, like the baselines (plan §9.3).
export const FIXTURES_ROOT = join(
  PROJECT_ROOT,
  ".screenshot-baselines/fixtures",
);
export const RECORD_COMMAND =
  "mvn verify -Dit.test=ScreenshotFixturesIT -Dscreenshot.fixtures.record=true";
// Must match ScreenshotFixturesIT.VITE_ENTRY_MARKER.
export const VITE_ENTRY_MARKER = "<!--screenshot-fixture:vite-entry-->";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

// The signed-in user (ScreenshotFixturesIT.SIGNED_IN_USER), null for an
// anonymous visitor. The browser names it in this cookie, like a session.
export const USER_COOKIE = "screenshot-user";
const userSchema = z.string().nullable();

const shellFixtureSchema = z.object({
  path: z.string(),
  theme: z.enum(THEMES),
  user: userSchema,
  file: z.string(),
});

const apiFixtureSchema = z.object({
  method: z.string(),
  path: z.string(),
  query: z.record(z.string(), z.array(z.string())),
  user: userSchema,
  status: z.number(),
  contentType: z.string().nullable(),
  body: z.unknown(),
});

const fixturesSchema = z.object({
  recordedAt: z.iso.datetime({ offset: true }),
  shells: z.array(shellFixtureSchema),
  api: z.array(apiFixtureSchema),
});

export type ShellFixture = z.infer<typeof shellFixtureSchema>;
export type ApiFixture = z.infer<typeof apiFixtureSchema>;
export type Fixtures = z.infer<typeof fixturesSchema>;

export async function loadFixtures(): Promise<Fixtures> {
  const file = join(FIXTURES_ROOT, "fixtures.json");
  const json = await readFile(file, "utf8").catch((error: unknown) => {
    throw new Error(`${file} not found. Record it with ${RECORD_COMMAND}`, {
      cause: error,
    });
  });
  return fixturesSchema.parse(JSON.parse(json));
}

export function readShell(shell: ShellFixture): Promise<string> {
  return readFile(join(FIXTURES_ROOT, "shells", shell.file), "utf8");
}

// Query parameter order doesn't matter (the React code needn't repeat legacy requests verbatim).
export function apiRequestKey(
  method: string,
  path: string,
  query: Iterable<readonly [string, string]>,
): string {
  const parameters = [...query]
    .map(
      ([name, value]) =>
        `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    )
    .sort();
  return `${method.toUpperCase()} ${path}?${parameters.join("&")}`;
}

export function apiFixtureKey(fixture: ApiFixture): string {
  return apiRequestKey(
    fixture.method,
    fixture.path,
    Object.entries(fixture.query).flatMap(([name, values]) =>
      values.map((value) => [name, value] as const),
    ),
  );
}
