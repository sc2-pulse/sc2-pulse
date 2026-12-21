// Loads legacy browser scripts for differential tests (TS port vs legacy).
// DELETE WITH: the legacy scripts (Phase 8), together with this folder.

const LEGACY_SCRIPT_DIR = "../../../resources/static/script/";
const legacySources = import.meta.glob<string>(
  "../../../resources/static/script/*.js",
  { query: "?raw", import: "default", eager: true },
);

function readLegacyScript(file: string): string {
  const source = legacySources[LEGACY_SCRIPT_DIR + file];
  if (source === undefined) throw new Error("Legacy script not found: " + file);
  return source;
}

/**
 * Evaluates legacy scripts in one function scope, like the browser's shared
 * global scope, and returns the requested top-level declarations. Runs in the
 * test realm so results compare with `toEqual`. Globals the scripts expect are
 * passed as function parameters.
 */
export function loadLegacyScripts(
  files: readonly string[],
  exportNames: readonly string[],
  globals: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const source = files.map(readLegacyScript).join("\n;\n");
  // Indirect eval: global scope, no access to this module's scope.
  const evaluate = globalThis.eval;
  const factory: unknown = evaluate(
    `(function(${Object.keys(globals).join(",")}) {
      ${source}
      ;return {${exportNames.join(",")}};
    })
    //# sourceURL=${files.join("+")}`,
  );
  if (typeof factory !== "function")
    throw new Error("Legacy script factory isn't a function");
  const exports: unknown = Reflect.apply(
    factory,
    undefined,
    Object.values(globals),
  );
  if (typeof exports !== "object" || exports === null)
    throw new Error("Legacy scripts returned no exports");
  return { ...exports };
}

/**
 * Top-level `class` and `const` names of legacy scripts: what
 * the legacy util bundle (built by the former `util-build.mjs`) exported.
 */
export function legacyTopLevelNames(files: readonly string[]): string[] {
  return files.flatMap((file) =>
    Array.from(
      readLegacyScript(file).matchAll(
        /^(?:class|const)\s+([A-Za-z_$][\w$]*)/gm,
      ),
      (match) => match[1] ?? "",
    ),
  );
}
