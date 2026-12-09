import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestRateLimiter } from "../../core/api/rateLimiter";
import {
  FakeBus,
  FakeChannel,
  FakeLocks,
} from "../../core/api/testing/rateLimiterFakes";
import { loadLegacyScripts } from "./loadLegacyScripts";

// Legacy and new limiters share the channel and the lock during coexistence.

interface Limiter {
  fetch(request: Request): Promise<Response>;
  destroy(): void;
}

const REFILL_INTERVAL_MS = 250;

function fakeFetch(requests: string[]) {
  return (input: Request | string) => {
    requests.push(typeof input === "string" ? input : input.url);
    return Promise.resolve(new Response("{}"));
  };
}

function legacyLimiter(bus: FakeBus, locks: FakeLocks, requests: string[]) {
  const { RequestRateLimiter: LegacyRequestRateLimiter } = loadLegacyScripts(
    ["RequestRateLimiter.js"],
    ["RequestRateLimiter"],
    {
      BroadcastChannel: function BroadcastChannel() {
        return new FakeChannel(bus);
      },
      navigator: { locks },
      crypto: { randomUUID: () => "legacy" },
      fetch: fakeFetch(requests),
      /*
        Legacy waits for the elapsed instead of the remaining time and polls
        with 0 ms timers until a token is refilled. Browsers clamp nested
        timers to 4 ms, so time passes; a frozen fake clock would loop.
       */
      setTimeout: (callback: () => void, delay: number) =>
        setTimeout(callback, Math.max(delay, 4)),
    },
  ) as { RequestRateLimiter: new () => Limiter };
  return new LegacyRequestRateLimiter();
}

function newLimiter(bus: FakeBus, locks: FakeLocks, requests: string[]) {
  return new RequestRateLimiter({
    createChannel: () => new FakeChannel(bus),
    locks,
    randomUUID: () => "new",
    now: () => Date.now(),
    setTimeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: (handle) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    },
    fetch: fakeFetch(requests),
  });
}

function request() {
  return new Request("http://localhost/api/seasons");
}

describe("RequestRateLimiter with legacy tabs", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["legacy leader, new follower", legacyLimiter, newLimiter],
    ["new leader, legacy follower", newLimiter, legacyLimiter],
  ])("%s share one bucket", async (_, createLeader, createFollower) => {
    const bus = new FakeBus();
    const locks = new FakeLocks();
    const leaderRequests: string[] = [];
    const followerRequests: string[] = [];
    const leader = createLeader(bus, locks, leaderRequests);
    const follower = createFollower(bus, locks, followerRequests);
    await vi.advanceTimersByTimeAsync(0);

    for (let i = 0; i < 10; i++) void leader.fetch(request());
    for (let i = 0; i < 3; i++) void follower.fetch(request());
    await vi.advanceTimersByTimeAsync(0);
    expect(leaderRequests).toHaveLength(10);
    expect(followerRequests).toHaveLength(2);

    // The legacy poll delay doubles, its refill is late: 256 ms instead of 250.
    await vi.advanceTimersByTimeAsync(REFILL_INTERVAL_MS * 2);
    expect(followerRequests).toHaveLength(3);
    leader.destroy();
    follower.destroy();
  });
});
