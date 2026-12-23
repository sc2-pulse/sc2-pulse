// No circular imports, between files or between features. Type-only and
// dynamic imports count too: they couple modules just the same. Layers are
// checked by lint (`boundaries/dependencies` in eslint.config.mjs).

import ts from "typescript";
import { describe, expect, it } from "vitest";

type Graph = ReadonlyMap<string, ReadonlySet<string>>;

/**
 * Sources by their path from the frontend root, e.g. `/app/router.ts`. No type
 * argument on `glob`: Vitest leaves a file out of its transform cache only if
 * it contains the literal `import.meta.glob(`; cached, new files are missed.
 */
const sources: Readonly<Record<string, string>> = import.meta.glob(
  "/**/*.{ts,tsx}",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

const RESOLVED_SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
const ASSET = /\.(css|json|png|svg)$/;

/** The path of a relative import without its suffix, from the root. */
function importedPath(importer: string, specifier: string): string {
  return new URL(specifier, `file://${importer}`).pathname;
}

function resolveImport(
  importer: string,
  specifier: string,
): string | undefined {
  const path = importedPath(importer, specifier);
  return RESOLVED_SUFFIXES.map((suffix) => path + suffix).find((candidate) =>
    Object.hasOwn(sources, candidate),
  );
}

const relativeImports = Object.entries(sources).flatMap(([file, source]) =>
  ts
    .preProcessFile(source)
    .importedFiles.map(({ fileName }) => fileName)
    .filter((specifier) => specifier.startsWith("."))
    .map((specifier) => ({
      file,
      specifier,
      target: resolveImport(file, specifier),
    })),
);

function toGraph(edges: Iterable<readonly [string, string]>): Graph {
  const graph = new Map<string, Set<string>>();
  for (const [from, to] of edges)
    graph.set(from, (graph.get(from) ?? new Set()).add(to));
  return graph;
}

function featureOf(file: string): string | undefined {
  return /^\/features\/([^/]+)\//.exec(file)?.[1];
}

/** The cycles a depth-first search runs into, as `a -> b -> a`. */
function findCycles(graph: Graph): string[] {
  const cycles: string[] = [];
  const done = new Set<string>();
  const path: string[] = [];
  const visit = (node: string) => {
    const start = path.indexOf(node);
    if (start !== -1) {
      cycles.push([...path.slice(start), node].join(" -> "));
      return;
    }
    if (done.has(node)) return;
    path.push(node);
    for (const next of graph.get(node) ?? []) visit(next);
    path.pop();
    done.add(node);
  };
  for (const node of graph.keys()) visit(node);
  return cycles;
}

describe("imports", () => {
  it("resolve to source files, except assets", () => {
    const unresolved = relativeImports
      .filter(({ target }) => target === undefined)
      .map(({ file, specifier }) => `${file}: ${specifier}`);

    expect(relativeImports).not.toEqual([]);
    expect(unresolved.filter((name) => !ASSET.test(name))).toEqual([]);
  });

  it("have no cycles between files", () => {
    const edges = relativeImports.flatMap(({ file, target }) =>
      target === undefined ? [] : [[file, target] as const],
    );

    expect(findCycles(toGraph(edges))).toEqual([]);
  });

  it("have no cycles between features", () => {
    const edges = relativeImports.flatMap(({ file, target = "" }) => {
      const from = featureOf(file);
      const to = featureOf(target);
      return from === undefined ||
        to === undefined ||
        from === to ||
        file.includes(".test.")
        ? []
        : [[from, to] as const];
    });

    expect(findCycles(toGraph(edges))).toEqual([]);
  });
});
