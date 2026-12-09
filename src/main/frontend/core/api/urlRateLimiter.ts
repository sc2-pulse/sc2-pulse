// Legacy `RequestRateLimiter` API of the public util bundle (plan §9.4):
// options-only constructor and `fetch(url, options)`, on top of the port.

import { browserRateLimiterApis } from "../browser/rateLimiterApis";
import { RequestRateLimiter } from "./rateLimiter";
import type { RateLimiterOptions } from "./rateLimiter";

export class UrlRequestRateLimiter {
  readonly #limiter: RequestRateLimiter;

  constructor(options: RateLimiterOptions = {}) {
    this.#limiter = new RequestRateLimiter(
      { ...browserRateLimiterApis(), fetch: (request) => fetch(request) },
      options,
    );
  }

  fetch(url: RequestInfo | URL, options?: RequestInit): Promise<Response> {
    return this.#limiter.fetch(new Request(url, options));
  }

  destroy(): void {
    this.#limiter.destroy();
  }
}
