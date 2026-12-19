import { afterEach, describe, expect, it, vi } from "vitest";
import { pushAdSlots } from "./ads";

function container(html: string) {
  const element = document.createElement("div");
  element.innerHTML = html;
  return element;
}

afterEach(() => {
  Reflect.deleteProperty(window, "adsbygoogle");
});

describe("pushAdSlots", () => {
  it("queues one request per slot before AdSense loads", () => {
    pushAdSlots(
      container(
        '<ins class="adsbygoogle"></ins><ins class="adsbygoogle"></ins>',
      ),
    );

    expect(Reflect.get(window, "adsbygoogle")).toEqual([{}, {}]);
  });

  it("uses the loaded AdSense queue", () => {
    const push = vi.fn();
    Reflect.set(window, "adsbygoogle", { push });

    pushAdSlots(container('<ins class="adsbygoogle"></ins>'));

    expect(push).toHaveBeenCalledExactlyOnceWith({});
  });

  it("does nothing without slots", () => {
    pushAdSlots(container("<aside>Message</aside>"));

    expect(Reflect.get(window, "adsbygoogle")).toBeUndefined();
  });
});
