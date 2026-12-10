import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useInfiniteScroll } from "./useInfiniteScroll";

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(element: Element) {
    this.observed.push(element);
  }

  disconnect() {
    this.disconnected = true;
  }

  intersect(isIntersecting: boolean) {
    // The hook only reads isIntersecting.
    const entry = {
      isIntersecting,
    } satisfies Partial<IntersectionObserverEntry>;
    this.callback(
      [entry as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function Sentinel({
  onReach,
  enabled,
}: {
  onReach: () => void;
  enabled: boolean;
}) {
  const ref = useInfiniteScroll(onReach, enabled);
  return <div ref={ref} data-testid="sentinel" />;
}

const active = () =>
  FakeIntersectionObserver.instances.filter((o) => !o.disconnected);

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useInfiniteScroll", () => {
  it("calls onReach when the element nears the viewport", () => {
    const onReach = vi.fn();
    render(<Sentinel onReach={onReach} enabled />);
    const [observer] = active();

    expect(observer?.options.rootMargin).toBe("10% 0px");
    expect(observer?.observed).toHaveLength(1);
    observer?.intersect(false);
    expect(onReach).not.toHaveBeenCalled();
    observer?.intersect(true);
    expect(onReach).toHaveBeenCalledOnce();
  });

  it("stops observing while disabled and resumes when enabled", () => {
    const onReach = vi.fn();
    const { rerender } = render(<Sentinel onReach={onReach} enabled />);

    rerender(<Sentinel onReach={onReach} enabled={false} />);
    expect(active()).toHaveLength(0);

    rerender(<Sentinel onReach={onReach} enabled />);
    expect(active()).toHaveLength(1);
  });

  it("uses the latest callback", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Sentinel onReach={first} enabled />);

    rerender(<Sentinel onReach={second} enabled />);
    active()[0]?.intersect(true);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });
});
