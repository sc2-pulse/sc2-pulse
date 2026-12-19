import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestRateLimiter } from "./rateLimiter";
import type { RateLimiterEnvironment } from "./rateLimiter";
import { FakeBus, FakeChannel, FakeLocks } from "./testing/rateLimiterFakes";

const REFILL_INTERVAL_MS = 250; // 4 tokens per second, leaky

function environment(
  bus: FakeBus,
  locks: FakeLocks,
  tabId: string,
  responseHeaders: Record<string, string> = {},
) {
  const requests: Request[] = [];
  const env: RateLimiterEnvironment = {
    createChannel: () => new FakeChannel(bus),
    locks,
    randomUUID: () => tabId,
    now: () => Date.now(),
    setTimeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: (handle) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    },
    fetch: (request) => {
      requests.push(request);
      return Promise.resolve(new Response("{}", { headers: responseHeaders }));
    },
  };
  return { env, requests };
}

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

function request() {
  return new Request("http://localhost/api/seasons");
}

describe("RequestRateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets the bucket capacity through, then refills one token at a time", async () => {
    const { env, requests } = environment(new FakeBus(), new FakeLocks(), "a");
    const limiter = new RequestRateLimiter(env);
    await flush();

    for (let i = 0; i < 14; i++) void limiter.fetch(request());
    await flush();
    expect(requests).toHaveLength(12);

    await vi.advanceTimersByTimeAsync(REFILL_INTERVAL_MS);
    expect(requests).toHaveLength(13);
    await vi.advanceTimersByTimeAsync(REFILL_INTERVAL_MS);
    expect(requests).toHaveLength(14);
    limiter.destroy();
  });

  it("lets requests made before the election through at once", async () => {
    const { env, requests } = environment(new FakeBus(), new FakeLocks(), "a");
    const limiter = new RequestRateLimiter(env);

    for (let i = 0; i < 3; i++) void limiter.fetch(request());
    await flush();

    expect(requests).toHaveLength(3);
    limiter.destroy();
  });

  it("shares the leader's bucket with other tabs", async () => {
    const bus = new FakeBus();
    const locks = new FakeLocks();
    const leader = environment(bus, locks, "leader");
    const follower = environment(bus, locks, "follower");
    const leaderLimiter = new RequestRateLimiter(leader.env);
    const followerLimiter = new RequestRateLimiter(follower.env);
    await flush();

    for (let i = 0; i < 10; i++) void leaderLimiter.fetch(request());
    for (let i = 0; i < 3; i++) void followerLimiter.fetch(request());
    await flush();
    expect(leader.requests).toHaveLength(10);
    expect(follower.requests).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(REFILL_INTERVAL_MS);
    expect(follower.requests).toHaveLength(3);
    leaderLimiter.destroy();
    followerLimiter.destroy();
  });

  it("adopts and shares server limits from response headers", async () => {
    const bus = new FakeBus();
    const { env } = environment(bus, new FakeLocks(), "a", {
      "RateLimit-Limit": "2",
      "RateLimit-Burst": "5",
      "RateLimit-Reset": "1",
    });
    const limiter = new RequestRateLimiter(env);
    await flush();

    await limiter.fetch(request());

    // leaky: 2 tokens per second become 1 token per 500 ms
    expect(bus.messages).toContainEqual({
      type: "BUCKET_PARAMETERS",
      bucketParameters: {
        refillRate: 1,
        refillInterval: 500,
        bucketCapacity: 5,
      },
    });
    limiter.destroy();
  });

  it.each([
    {},
    { "RateLimit-Limit": "0", "RateLimit-Burst": "5", "RateLimit-Reset": "1" },
    { "RateLimit-Limit": "2", "RateLimit-Burst": "x", "RateLimit-Reset": "1" },
    { "RateLimit-Limit": "2", "RateLimit-Burst": "5", "RateLimit-Reset": "0" },
  ])("ignores missing or invalid limit headers %j", async (headers) => {
    const bus = new FakeBus();
    const { env } = environment(bus, new FakeLocks(), "a", headers);
    const limiter = new RequestRateLimiter(env);
    await flush();

    await limiter.fetch(request());

    expect(bus.messages).not.toContainEqual(
      expect.objectContaining({ type: "BUCKET_PARAMETERS" }),
    );
    limiter.destroy();
  });
});
