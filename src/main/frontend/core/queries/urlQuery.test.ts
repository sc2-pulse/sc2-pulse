import {
  InfiniteQueryObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/query-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGate, type Gate } from "../services/testing/fakes";
import type { InfiniteQueryDefinition, QueryDefinition } from "./query";
import { seedQuery } from "./seeds";
import { loadUrlPages, loadUrlQuery } from "./urlQuery";

const RESOURCE = "search";

let queryClient: QueryClient;
let requests: string[];
/** Names whose requests wait. */
let gates: Map<string, Gate>;
let failing: Set<string>;
let removals: (() => void)[];

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  requests = [];
  gates = new Map();
  failing = new Set();
  removals = [];
});

afterEach(() => {
  for (const remove of removals) remove();
  queryClient.clear();
});

function search(name: string): QueryDefinition<string> {
  return {
    queryKey: [RESOURCE, name],
    queryFn: async () => {
      requests.push(name);
      const isFailing = failing.has(name);
      await gates.get(name)?.opened;
      if (isFailing) throw new Error(`${name} failed`);
      return `${name} ${String(requests.length)}`;
    },
  };
}

const load = (name: string | null) =>
  loadUrlQuery(queryClient, RESOURCE, () =>
    name === null ? null : search(name),
  );
const dataOf = (name: string) =>
  queryClient.getQueryData(search(name).queryKey);

/** A view that shows the search; records what it's told. */
function view(name: string) {
  const shown: unknown[] = [];
  const observer = new QueryObserver(queryClient, {
    ...search(name),
    enabled: false,
  });
  removals.push(
    observer.subscribe(({ data }) => {
      shown.push(data);
    }),
  );
  return shown;
}

describe("loadUrlQuery", () => {
  it("loads the data and ends after the views got it", async () => {
    const shown = view("a");

    await load("a");

    expect(dataOf("a")).toBe("a 1");
    expect(shown.at(-1)).toBe("a 1");
  });

  it("requests shown data again only once invalidated", async () => {
    view("a");
    await load("a");
    await load("a");
    expect(requests).toEqual(["a"]);

    await queryClient.invalidateQueries({
      queryKey: search("a").queryKey,
      refetchType: "none",
    });
    await load("a");

    expect(requests).toEqual(["a", "a"]);
  });

  it("requests data again that no view shows", async () => {
    await load("a");
    await load("a");

    expect(requests).toEqual(["a", "a"]);
  });

  it("serves the server's data to the first load only", async () => {
    seedQuery(queryClient, search("a"), "seeded", 1000);

    await expect(load("a")).resolves.toBe("seeded");
    expect(requests).toEqual([]);
    await load("a");

    expect(requests).toEqual(["a"]);
  });

  it("requests failed data again", async () => {
    view("a");
    failing.add("a");
    await expect(load("a")).rejects.toThrow("a failed");
    failing.clear();

    await load("a");

    expect(dataOf("a")).toBe("a 2");
  });

  it.each([
    ["another URL", () => load("b")],
    ["a bare URL", () => load(null)],
    [
      "an invalid URL",
      () =>
        loadUrlQuery(queryClient, RESOURCE, () => {
          throw new Error("invalid");
        }).catch(() => undefined),
    ],
  ])("drops a slower answer and failure after %s", async (_, loadNewer) => {
    for (const isFailing of [false, true]) {
      queryClient.clear();
      const gate = createGate();
      gates.set("a", gate);
      if (isFailing) failing.add("a");

      const older = load("a");
      await loadNewer();
      gate.open();

      await expect(older).resolves.toBeUndefined();
      expect(dataOf("a")).toBeUndefined();
    }
  });

  it("loads a URL again that a newer one cancelled", async () => {
    const gate = createGate();
    gates.set("a", gate);
    const first = load("a");
    const second = load("b");
    gates.clear();

    await load("a");
    gate.open();
    await Promise.all([first, second]);

    expect(dataOf("a")).toBe("a 3");
  });

  it("leaves other resources alone", async () => {
    const gate = createGate();
    const other = queryClient.query({
      queryKey: ["other"],
      queryFn: () => gate.opened.then(() => "kept"),
    });

    await load("a");
    gate.open();

    await expect(other).resolves.toBe("kept");
  });

  it("rejects for invalid parameters", async () => {
    await expect(
      loadUrlQuery(queryClient, RESOURCE, () => {
        throw new Error("invalid");
      }),
    ).rejects.toThrow("invalid");
  });
});

describe("loadUrlPages", () => {
  /** Pages "1" to "3" of a search; their data has the number of the request. */
  function pagesOf(name: string): InfiniteQueryDefinition<string> {
    return {
      queryKey: [RESOURCE, "pages", name],
      queryFn: ({ pageParam }) =>
        search(`${name}${pageParam ?? "1"}`).queryFn(),
      initialPageParam: null,
      getNextPageParam: (page) =>
        page.startsWith(`${name}1`)
          ? "2"
          : page.startsWith(`${name}2`)
            ? "3"
            : null,
    };
  }
  const loadPages = (name: string) =>
    loadUrlPages(queryClient, RESOURCE, () => pagesOf(name));
  const pages = (name: string) =>
    queryClient.getQueryData<{ pages: readonly string[] }>(
      pagesOf(name).queryKey,
    )?.pages;

  function list(name: string) {
    const observer = new InfiniteQueryObserver(queryClient, {
      ...pagesOf(name),
      enabled: false,
    });
    const leave = observer.subscribe(() => undefined);
    removals.push(leave);
    return {
      leave,
      showNext: () => observer.fetchNextPage({ throwOnError: true }),
    };
  }
  const resubmit = (name: string) => {
    void queryClient.invalidateQueries({
      queryKey: pagesOf(name).queryKey,
      refetchType: "none",
    });
    return loadPages(name);
  };

  it("loads the first page; shown pages aren't requested again", async () => {
    const { showNext } = list("a");
    await loadPages("a");
    await showNext();

    await loadPages("a");

    expect(pages("a")).toEqual(["a1 1", "a2 2"]);
    expect(requests).toEqual(["a1", "a2"]);
  });

  it("refreshes every loaded page when the URL is shown again", async () => {
    const { leave, showNext } = list("a");
    await loadPages("a");
    await showNext();
    leave();
    await loadPages("b");

    await loadPages("a");

    expect(requests).toEqual(["a1", "a2", "b1", "a1", "a2"]);
    expect(pages("a")).toEqual(["a1 4", "a2 5"]);
  });

  it("starts over with the first page for a resubmitted form", async () => {
    const { showNext } = list("a");
    await loadPages("a");
    await showNext();
    const gate = createGate();
    gates.set("a1", gate);

    const loading = resubmit("a");

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pages("a")).toEqual(["a1 1", "a2 2"]);
    gate.open();
    await loading;
    expect(pages("a")).toEqual(["a1 3"]);
    await showNext();
    expect(pages("a")).toEqual(["a1 3", "a2 4"]);
  });

  it.each([
    ["a resubmitted form", () => resubmit("a"), ["a1 3"]],
    ["another URL", () => loadPages("b"), ["a1 1"]],
  ])("drops a running next page for %s", async (_, show, expected) => {
    const { showNext } = list("a");
    await loadPages("a");
    const gate = createGate();
    gates.set("a2", gate);
    const next = showNext();

    await show();
    gate.open();
    await next;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(pages("a")).toEqual(expected);
  });
});
