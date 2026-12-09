// The only place that reads the current time (plan §6.10). Code that needs
// "now" takes a Clock, so tests can fix it.

export interface Clock {
  /** Epoch milliseconds. */
  now(): number;
}

export const SYSTEM_CLOCK: Clock = Object.freeze({ now: () => Date.now() });

export function fixedClock(epochMillis: number): Clock {
  return { now: () => epochMillis };
}

export const DAY_MILLIS = 86_400_000;

/** Current UTC date, "2020-01-31" (legacy `Util.currentISODateString`). */
export function currentIsoDateString(clock: Clock = SYSTEM_CLOCK): string {
  return currentIsoDateTimeString(clock).substring(0, 10);
}

/** Current UTC date-time (legacy `Util.currentISODateTimeString`). */
export function currentIsoDateTimeString(clock: Clock = SYSTEM_CLOCK): string {
  return new Date(clock.now()).toISOString();
}
