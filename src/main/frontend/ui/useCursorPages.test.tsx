import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOADING_STATUS } from "../core/domain/enums";
import { useCursorPages, type CursorPage } from "./useCursorPages";

interface Load {
  readonly name: string;
  readonly resolve: (page: CursorPage<string>) => void;
  readonly reject: (error: Error) => void;
}

let reach: (() => void) | undefined;

beforeEach(() => {
  reach = undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        // The hook only reads isIntersecting.
        const entry = {
          isIntersecting: true,
        } satisfies Partial<IntersectionObserverEntry>;
        reach = () => {
          callback(
            [entry as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        };
      }
      observe() {
        // The test reaches the indicator explicitly.
      }
      disconnect() {
        reach = undefined;
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

interface Props {
  readonly entity: string;
  readonly filter: string;
  readonly enabled?: boolean;
}

/** Queries without observers are dropped, answers reach the views. */
const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 10)));

/** A list whose indicator hasn't come near the viewport yet. */
function openedList(
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) {
  const loads: Load[] = [];
  const initialProps: Props = { entity: "1", filter: "a" };
  const { result, rerender, unmount } = renderHook(
    ({ entity, filter, enabled = true }: Props) =>
      useCursorPages<string>({
        key: entity,
        enabled,
        pageQuery: (after) => ({
          queryKey: ["items", filter, after],
          queryFn: () =>
            new Promise((resolve, reject) => {
              const name = `${entity}-${filter}-${after ?? "first"}`;
              loads.push({ name, resolve, reject });
            }),
        }),
      }),
    {
      initialProps,
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  act(() => {
    result.current.observeIndicator(document.createElement("div"));
  });
  const answer = async (
    index: number,
    items: readonly string[],
    after: string | null = null,
  ) => {
    loads[index]?.resolve({ items, after });
    await settle();
  };
  const names = () => loads.map(({ name }) => name);
  return { result, rerender, unmount, loads, names, answer, queryClient };
}

/** A list with its first page "a1" and a next one. */
async function shownList() {
  const list = openedList();
  act(() => reach?.());
  await list.answer(0, ["a1"], "p2");
  expect(list.result.current.items).toEqual(["a1"]);
  return list;
}

describe("useCursorPages", () => {
  it("loads pages one at a time while the indicator is near the viewport", async () => {
    const { result, names, answer } = openedList();
    await settle();
    expect(names()).toEqual([]);

    act(() => reach?.());
    expect(result.current.status).toBe(LOADING_STATUS.IN_PROGRESS);
    expect(reach).toBeUndefined();
    await answer(0, ["a1"], "p2");
    expect(result.current).toMatchObject({
      items: ["a1"],
      status: LOADING_STATUS.NONE,
    });
    act(() => reach?.());
    await answer(1, ["a2"]);

    expect(names()).toEqual(["1-a-first", "1-a-p2"]);
    expect(result.current).toMatchObject({
      items: ["a1", "a2"],
      status: LOADING_STATUS.COMPLETE,
    });
    expect(reach).toBeUndefined();
  });

  it("keeps the items until another filter's first page replaces them", async () => {
    const { result, rerender, names, answer } = await shownList();

    rerender({ entity: "1", filter: "b" });
    rerender({ entity: "1", filter: "c" });

    expect(names()).toEqual(["1-a-first", "1-b-first", "1-c-first"]);
    expect(reach).toBeUndefined();
    await answer(1, ["b1"]);
    expect(result.current).toMatchObject({
      items: ["a1"],
      isReplacing: true,
      status: LOADING_STATUS.NONE,
    });
    await answer(2, ["c1"], "p2");
    expect(result.current).toMatchObject({ items: ["c1"], isReplacing: false });

    act(() => reach?.());
    await answer(3, ["c2"]);
    expect(names().at(-1)).toBe("1-c-p2");
    expect(result.current).toMatchObject({
      items: ["c1", "c2"],
      status: LOADING_STATUS.COMPLETE,
    });
  });

  it("shows no items if another filter's first page fails", async () => {
    const { result, rerender, loads } = await shownList();

    rerender({ entity: "1", filter: "b" });
    loads[1]?.reject(new Error("failed"));
    await settle();

    expect(result.current).toMatchObject({
      items: [],
      isReplacing: false,
      status: LOADING_STATUS.ERROR,
    });
  });

  it("keeps the items and stops if a next page fails", async () => {
    const { result, loads } = await shownList();

    act(() => reach?.());
    loads[1]?.reject(new Error("failed"));
    await settle();

    expect(result.current).toMatchObject({
      items: ["a1"],
      status: LOADING_STATUS.ERROR,
    });
    expect(reach).toBeUndefined();
  });

  it("shows a page once after returning to a filter whose request still runs", async () => {
    const { result, rerender, names, answer } = await shownList();

    for (const filter of ["b", "a", "b"]) {
      rerender({ entity: "1", filter });
      await settle();
    }
    // The running request of "b" is used again.
    expect(names()).toEqual(["1-a-first", "1-b-first", "1-a-first"]);
    await answer(1, ["b1"]);

    expect(result.current).toMatchObject({
      items: ["b1"],
      status: LOADING_STATUS.COMPLETE,
    });
  });

  it("starts empty with another key", async () => {
    const { result, rerender, names } = await shownList();

    rerender({ entity: "2", filter: "b" });
    await settle();

    expect(result.current).toMatchObject({ items: [], isReplacing: false });
    expect(names()).toHaveLength(1);
    act(() => reach?.());
    expect(names().at(-1)).toBe("2-b-first");
  });

  it("keeps the pages while it's disabled, requests nothing again", async () => {
    const { result, rerender, names } = await shownList();

    rerender({ entity: "1", filter: "a", enabled: false });
    await settle();
    expect(reach).toBeUndefined();
    rerender({ entity: "1", filter: "a" });
    await settle();

    expect(result.current.items).toEqual(["a1"]);
    expect(names()).toEqual(["1-a-first"]);
  });

  it("starts empty when it's opened again", async () => {
    const { unmount, queryClient } = await shownList();

    // At once: the closed list isn't dropped yet.
    unmount();
    const { result, names } = openedList(queryClient);

    expect(result.current.items).toEqual([]);
    act(() => reach?.());
    expect(names()).toEqual(["1-a-first"]);
  });

  it("loads a left filter's first page again, not all its pages", async () => {
    const { result, rerender, names, answer, queryClient } = await shownList();
    act(() => reach?.());
    await answer(1, ["a2"], "p3");
    rerender({ entity: "1", filter: "b" });
    await answer(2, ["b1"]);
    // The left list is dropped.
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);

    rerender({ entity: "1", filter: "a" });
    await answer(3, ["new a1"], "p2");

    expect(names().slice(3)).toEqual(["1-a-first"]);
    expect(result.current.items).toEqual(["new a1"]);
  });
});
