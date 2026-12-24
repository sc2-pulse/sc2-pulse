import { act, renderHook, waitFor } from "@testing-library/react";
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
}

/** A list with its first page "a1" and a next one. */
async function shownList() {
  const loads: Load[] = [];
  const { result, rerender } = renderHook(
    ({ entity, filter }: Props) =>
      useCursorPages<string>({
        key: entity,
        filter,
        enabled: true,
        loadPage: (after) =>
          new Promise((resolve, reject) => {
            const name = `${entity}-${filter}-${after ?? "first"}`;
            loads.push({ name, resolve, reject });
          }),
      }),
    { initialProps: { entity: "1", filter: "a" } },
  );
  act(() => {
    result.current.observeIndicator(document.createElement("div"));
  });
  act(() => reach?.());
  const answer = async (
    index: number,
    items: readonly string[],
    after: string | null = null,
  ) => {
    await act(async () => {
      loads[index]?.resolve({ items, after });
      await Promise.resolve();
    });
  };
  await answer(0, ["a1"], "p2");
  expect(result.current.items).toEqual(["a1"]);
  return { result, rerender, loads, answer };
}

describe("useCursorPages", () => {
  it("keeps the items until another filter's first page replaces them", async () => {
    const { result, rerender, loads, answer } = await shownList();

    rerender({ entity: "1", filter: "b" });
    rerender({ entity: "1", filter: "c" });

    expect(loads.map(({ name }) => name)).toEqual([
      "1-a-first",
      "1-b-first",
      "1-c-first",
    ]);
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
    expect(loads.at(-1)?.name).toBe("1-c-p2");
    expect(result.current).toMatchObject({
      items: ["c1", "c2"],
      status: LOADING_STATUS.COMPLETE,
    });
  });

  it("shows no items if another filter's first page fails", async () => {
    const { result, rerender, loads } = await shownList();

    rerender({ entity: "1", filter: "b" });
    loads[1]?.reject(new Error("failed"));

    await waitFor(() => {
      expect(result.current).toMatchObject({
        items: [],
        isReplacing: false,
        status: LOADING_STATUS.ERROR,
      });
    });
  });

  it("shows a page once after returning to a filter whose request still runs", async () => {
    const { result, rerender, loads, answer } = await shownList();

    rerender({ entity: "1", filter: "b" });
    rerender({ entity: "1", filter: "a" });
    rerender({ entity: "1", filter: "b" });
    expect(loads.map(({ name }) => name)).toEqual([
      "1-a-first",
      "1-b-first",
      "1-a-first",
      "1-b-first",
    ]);
    await answer(1, ["b1"]);
    await answer(3, ["b1"]);

    expect(result.current).toMatchObject({
      items: ["b1"],
      status: LOADING_STATUS.COMPLETE,
    });
  });

  it("starts empty with another key", async () => {
    const { result, rerender, loads } = await shownList();

    rerender({ entity: "2", filter: "b" });

    expect(result.current).toMatchObject({ items: [], isReplacing: false });
    expect(loads).toHaveLength(1);
    act(() => reach?.());
    expect(loads.at(-1)?.name).toBe("2-b-first");
  });
});
