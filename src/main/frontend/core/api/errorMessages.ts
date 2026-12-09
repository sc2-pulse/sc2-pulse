// User-facing error texts ported from legacy `Util.ERROR_MESSAGES`.

import { ApiError } from "./errors";

export const STATUS_MESSAGES: ReadonlyMap<number, string> = new Map([
  [
    409,
    "409 Conflict. " +
      "The entity has already been modified by someone else. " +
      "Please reload the entity and verify changes.",
  ],
]);

/** Text of the global error dialog. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const message = STATUS_MESSAGES.get(error.status);
    if (message !== undefined) return message;
  }
  return error instanceof Error ? error.message : String(error);
}
