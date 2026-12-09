import type { RateLimiterEnvironment } from "../api/rateLimiter";
import { SYSTEM_CLOCK } from "../time/clock";

/** Browser APIs of the cross-tab rate limiter; core/api adds `fetch`. */
export function browserRateLimiterApis(): Omit<
  RateLimiterEnvironment,
  "fetch"
> {
  return {
    createChannel: (name) => {
      const channel = new BroadcastChannel(name);
      let handler: ((event: { readonly data: unknown }) => void) | null = null;
      channel.onmessage = (event) => {
        handler?.(event);
      };
      return {
        postMessage: (message) => {
          channel.postMessage(message);
        },
        get onmessage() {
          return handler;
        },
        set onmessage(newHandler) {
          handler = newHandler;
        },
        close: () => {
          channel.close();
        },
      };
    },
    locks: {
      request: (name, options, callback) =>
        navigator.locks.request(name, options, callback),
    },
    randomUUID: () => crypto.randomUUID(),
    now: () => SYSTEM_CLOCK.now(),
    setTimeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: (handle) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    },
  };
}
