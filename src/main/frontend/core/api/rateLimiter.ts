// Port of legacy static/script/RequestRateLimiter.js: a token bucket shared
// by all tabs. The leader tab (Web Locks) owns the bucket, other tabs ask it
// for tokens over a BroadcastChannel. The channel name, lock name and
// messages must stay compatible with legacy tabs and the legacy limiter of
// the same page.

export const RATE_LIMITER_CHANNEL = "request-rate-limiter";

export interface BucketParameters {
  readonly refillRate: number;
  readonly bucketCapacity: number;
  readonly refillInterval: number;
}

type Message =
  | { type: "ACQUIRE"; id: number; tabId: string; reAcquire?: boolean }
  | { type: "GO"; id: number; tabId: string }
  | { type: "BUCKET_PARAMETERS"; bucketParameters: BucketParameters }
  | { type: "LEADER_DISCOVER" }
  | {
      type: "LEADER_BROADCAST";
      tabId: string;
      bucketParameters: BucketParameters;
    }
  | { type: "LEADER_READY" };

export interface RateLimiterChannel {
  postMessage(message: unknown): void;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  close(): void;
}

export interface RateLimiterLocks {
  request(
    name: string,
    options: { mode: "exclusive"; ifAvailable?: boolean },
    callback: (lock: unknown) => Promise<void>,
  ): Promise<unknown>;
}

/** Browser APIs, injected by core/browser. */
export interface RateLimiterEnvironment {
  createChannel(name: string): RateLimiterChannel;
  readonly locks: RateLimiterLocks;
  randomUUID(): string;
  now(): number;
  setTimeout(callback: () => void, delay: number): unknown;
  clearTimeout(handle: unknown): void;
  fetch(request: Request): Promise<Response>;
}

export interface RateLimiterOptions {
  readonly channelName?: string;
  readonly bucketCapacity?: number;
  readonly refillRate?: number;
  readonly refillInterval?: number;
  /** Leaky buckets add 1 token at a time instead of refillRate tokens. */
  readonly isLeaky?: boolean;
}

interface QueueItem {
  readonly id: number;
  readonly tabId: string;
  /** Requests of the leader tab itself resolve directly. */
  readonly resolve?: () => void;
}

export class RequestRateLimiter {
  readonly #environment: RateLimiterEnvironment;
  readonly #channel: RateLimiterChannel;
  readonly #tabId: string;
  readonly #isLeaky: boolean;
  #isLeader = false;
  #tokenCount: number;
  #bucketCapacity = 0;
  #refillRate = 0;
  #refillInterval = 0;
  #lastRefillTimestamp = 0;
  readonly #leaderQueue: QueueItem[] = [];
  readonly #localQueue = new Map<number, () => void>();
  #requestId = 0;
  #refillTimer: unknown = null;

  constructor(
    environment: RateLimiterEnvironment,
    {
      channelName = RATE_LIMITER_CHANNEL,
      bucketCapacity = 12,
      refillRate = 4,
      refillInterval = 1000,
      isLeaky = true,
    }: RateLimiterOptions = {},
  ) {
    this.#environment = environment;
    this.#isLeaky = isLeaky;
    this.#normalizeAndSetBucketParameters({
      refillRate,
      refillInterval,
      bucketCapacity,
    });
    this.#tokenCount = bucketCapacity;
    this.#tabId = environment.randomUUID();
    this.#channel = environment.createChannel(channelName);
    this.#channel.onmessage = ({ data }) => {
      if (isMessage(data)) this.#handleMessage(data);
    };
    this.#electLeader(channelName);
  }

  readonly fetch = async (request: Request): Promise<Response> => {
    await this.#acquireToken();
    const response = await this.#environment.fetch(request);
    const bucketParameters = parseHeaders(response.headers);
    if (
      bucketParameters !== undefined &&
      this.#normalizeAndSetBucketParameters(bucketParameters)
    )
      this.#post({
        type: "BUCKET_PARAMETERS",
        bucketParameters: this.#bucketParameters(),
      });
    return response;
  };

  destroy(): void {
    this.#channel.close();
    this.#environment.clearTimeout(this.#refillTimer);
  }

  #post(message: Message): void {
    this.#channel.postMessage(message);
  }

  #bucketParameters(): BucketParameters {
    return {
      refillRate: this.#refillRate,
      refillInterval: this.#refillInterval,
      bucketCapacity: this.#bucketCapacity,
    };
  }

  #tryResetRefillTimer(): void {
    if (this.#refillTimer !== null) return;

    // Legacy waited for the elapsed time instead of the remaining time.
    const delay = Math.max(
      0,
      this.#lastRefillTimestamp +
        this.#refillInterval -
        this.#environment.now(),
    );
    this.#refillTimer = this.#environment.setTimeout(() => {
      this.#refill();
      this.#refillTimer = null;
      if (this.#leaderQueue.length > 0) this.#tryResetRefillTimer();
    }, delay);
  }

  #electLeader(channelName: string): void {
    const lockName = `${channelName}-leader`;
    void this.#environment.locks.request(
      lockName,
      { mode: "exclusive" },
      async () => {
        this.#isLeader = true;
        this.#lastRefillTimestamp = this.#environment.now();
        // Requests made before the election: the bucket's tokens let them
        // through at once, the rest wait for refills.
        for (const [id, resolve] of this.#localQueue)
          this.#enqueue({ id, tabId: this.#tabId, resolve });
        this.#localQueue.clear();
        this.#drain();
        this.#post({ type: "LEADER_READY" });
        // Hold the lock until the tab is closed.
        await new Promise<never>(() => undefined);
      },
    );
    // Followers give up their tokens and sync the parameters with the leader,
    // in case they become the leader later.
    void this.#environment.locks.request(
      lockName,
      { mode: "exclusive", ifAvailable: true },
      () => {
        if (!this.#isLeader) {
          this.#post({ type: "LEADER_DISCOVER" });
          this.#tokenCount = 0;
        }
        return Promise.resolve();
      },
    );
  }

  #enqueue(item: QueueItem): void {
    this.#leaderQueue.push(item);
    this.#tryResetRefillTimer();
  }

  #refill(): void {
    const now = this.#environment.now();
    const intervalsElapsed =
      (now - this.#lastRefillTimestamp) / this.#refillInterval;
    const added = intervalsElapsed * this.#refillRate;
    if (added >= 1) {
      this.#tokenCount = Math.min(
        this.#bucketCapacity,
        this.#tokenCount + added,
      );
      this.#lastRefillTimestamp = now;
      this.#drain();
    }
  }

  #drain(): void {
    while (this.#leaderQueue.length > 0 && this.#tokenCount >= 1) {
      const item = this.#leaderQueue.shift();
      if (item === undefined) break;
      this.#tokenCount--;
      if (item.resolve) item.resolve();
      else this.#post({ type: "GO", id: item.id, tabId: item.tabId });
    }
  }

  #setBucketParameters(parameters: BucketParameters): boolean {
    const changed =
      this.#refillRate !== parameters.refillRate ||
      this.#bucketCapacity !== parameters.bucketCapacity ||
      this.#refillInterval !== parameters.refillInterval;
    if (!changed) return false;

    this.#refillRate = parameters.refillRate;
    this.#bucketCapacity = parameters.bucketCapacity;
    if (this.#refillInterval !== parameters.refillInterval) {
      this.#refillInterval = parameters.refillInterval;
      if (this.#isLeader) this.#tryResetRefillTimer();
    }
    this.#tokenCount = Math.min(this.#tokenCount, this.#bucketCapacity);
    return true;
  }

  #normalizeAndSetBucketParameters(parameters: BucketParameters): boolean {
    return this.#setBucketParameters(
      this.#isLeaky
        ? {
            bucketCapacity: parameters.bucketCapacity,
            refillInterval: parameters.refillInterval / parameters.refillRate,
            refillRate: 1,
          }
        : parameters,
    );
  }

  #acquireToken(): Promise<void> {
    if (this.#isLeader) {
      if (this.#tokenCount >= 1) {
        this.#tokenCount--;
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        this.#enqueue({ id: this.#requestId++, tabId: this.#tabId, resolve });
      });
    }

    return new Promise((resolve) => {
      const id = this.#requestId++;
      this.#localQueue.set(id, resolve);
      this.#post({ type: "ACQUIRE", id, tabId: this.#tabId });
    });
  }

  #handleMessage(message: Message): void {
    switch (message.type) {
      // The leader receives a token request from another tab.
      case "ACQUIRE":
        this.#handleAcquire(message);
        break;
      // Parameters from response headers of another tab.
      case "BUCKET_PARAMETERS":
        this.#setBucketParameters(message.bucketParameters);
        break;
      // The leader granted a token.
      case "GO":
        if (message.tabId !== this.#tabId) break;
        this.#localQueue.get(message.id)?.();
        this.#localQueue.delete(message.id);
        break;
      case "LEADER_DISCOVER":
        if (this.#isLeader)
          this.#post({
            type: "LEADER_BROADCAST",
            tabId: this.#tabId,
            bucketParameters: this.#bucketParameters(),
          });
        break;
      case "LEADER_BROADCAST":
        if (!this.#isLeader)
          this.#setBucketParameters(message.bucketParameters);
        break;
      // A new leader may not know about pending requests.
      case "LEADER_READY":
        for (const id of this.#localQueue.keys())
          this.#post({
            type: "ACQUIRE",
            id,
            tabId: this.#tabId,
            reAcquire: true,
          });
        break;
    }
  }

  #handleAcquire(message: Extract<Message, { type: "ACQUIRE" }>): void {
    if (!this.#isLeader) return;
    if (
      message.reAcquire === true &&
      this.#leaderQueue.some(
        (item) => item.tabId === message.tabId && item.id === message.id,
      )
    )
      return;

    if (this.#tokenCount >= 1) {
      this.#tokenCount--;
      this.#post({ type: "GO", id: message.id, tabId: message.tabId });
    } else {
      this.#enqueue({ id: message.id, tabId: message.tabId });
    }
  }
}

/** Server-side limits, see the API docs ("Request rate limit"). */
function parseHeaders(headers: Headers): BucketParameters | undefined {
  const limit = parseInt(headers.get("ratelimit-limit") ?? "");
  const burst = parseInt(headers.get("ratelimit-burst") ?? "");
  const reset = parseFloat(headers.get("ratelimit-reset") ?? "");
  if (!(limit >= 1 && burst >= 1 && reset > 0)) return undefined;

  return {
    refillRate: limit,
    bucketCapacity: burst,
    refillInterval: reset * 1000,
  };
}

const MESSAGE_TYPES = new Set([
  "ACQUIRE",
  "GO",
  "BUCKET_PARAMETERS",
  "LEADER_DISCOVER",
  "LEADER_BROADCAST",
  "LEADER_READY",
]);

// Same-origin tabs only; a shallow check is enough.
function isMessage(data: unknown): data is Message {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    typeof data.type === "string" &&
    MESSAGE_TYPES.has(data.type)
  );
}
