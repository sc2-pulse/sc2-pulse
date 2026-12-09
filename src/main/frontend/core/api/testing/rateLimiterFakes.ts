// Test doubles of the browser APIs the rate limiter uses. Test-only.

import type { RateLimiterChannel, RateLimiterLocks } from "../rateLimiter";

/** In-memory BroadcastChannel: async delivery to the other channels. */
export class FakeBus {
  readonly channels = new Set<FakeChannel>();
  readonly messages: unknown[] = [];
}

export class FakeChannel implements RateLimiterChannel {
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;

  constructor(private readonly bus: FakeBus) {
    bus.channels.add(this);
  }

  postMessage(message: unknown): void {
    this.bus.messages.push(message);
    for (const channel of this.bus.channels)
      if (channel !== this)
        queueMicrotask(() =>
          channel.onmessage?.({ data: structuredClone(message) }),
        );
  }

  close(): void {
    this.bus.channels.delete(this);
  }
}

/** Web Locks: callbacks run asynchronously, in request order. */
export class FakeLocks implements RateLimiterLocks {
  readonly #held = new Set<string>();

  request(
    name: string,
    options: { mode: "exclusive"; ifAvailable?: boolean },
    callback: (lock: unknown) => Promise<void>,
  ): Promise<unknown> {
    const available = !this.#held.has(name);
    if (available) this.#held.add(name);
    return new Promise((resolve) => {
      queueMicrotask(() => {
        if (available) resolve(callback({ name }));
        else if (options.ifAvailable === true) resolve(callback(null));
        // otherwise wait forever, the leader never releases its lock
      });
    });
  }
}
