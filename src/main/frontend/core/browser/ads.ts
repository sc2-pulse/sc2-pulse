// Google AdSense slots inserted after the page loaded (the shell's server
// slots, `ui/ServerSlot`). Server-rendered slots carried an inline
// `(adsbygoogle = window.adsbygoogle || []).push({})`; cloned templates don't
// run scripts, so the app pushes once per inserted slot.

const AD_SLOT_SELECTOR = "ins.adsbygoogle";

interface AdQueue {
  push: (request: object) => unknown;
}

function isAdQueue(value: unknown): value is AdQueue {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "push") === "function"
  );
}

/**
 * The AdSense queue: an array until the AdSense script loads and replaces it
 * with its own object.
 */
function adQueue(): AdQueue {
  const queue: unknown = Reflect.get(window, "adsbygoogle");
  if (isAdQueue(queue)) return queue;
  const created: object[] = [];
  Reflect.set(window, "adsbygoogle", created);
  return created;
}

/** Fills the AdSense slots inside `container`; none: does nothing. */
export function pushAdSlots(container: ParentNode): void {
  const slots = container.querySelectorAll(AD_SLOT_SELECTOR).length;
  if (slots === 0) return;
  const queue = adQueue();
  for (let slot = 0; slot < slots; slot++) queue.push({});
}
