import { describe, expect, it } from "vitest";
import { errorMessage } from "./errorMessages";
import { ApiError } from "./errors";

describe("errorMessage", () => {
  it.each<[unknown, string]>([
    // An HTTP/2 response has an empty status text.
    [new ApiError(409, "", null), "409 Conflict. The entity"],
    [new ApiError(409, "Conflict", null), "409 Conflict. The entity"],
    [new ApiError(404, "Not Found", null), "404 Not Found"],
    [new Error("Network error"), "Network error"],
    ["text", "text"],
  ])("of %o", (error, expected) => {
    expect(errorMessage(error)).toContain(expected);
  });
});
