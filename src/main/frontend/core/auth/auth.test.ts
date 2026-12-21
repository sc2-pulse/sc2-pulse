import { describe, expect, it } from "vitest";
import { formatRoles, hasRole, isAuthenticated } from "./auth";

describe("auth", () => {
  it.each([
    [null, false],
    [undefined, false],
    ["", false],
    ["anonymousUser", false],
    ["Player#1234", true],
  ])("authenticated name %j is authenticated: %s", (name, expected) => {
    expect(isAuthenticated(name)).toBe(expected);
  });

  it("checks and formats roles", () => {
    expect(hasRole(["USER", "MODERATOR"], "MODERATOR")).toBe(true);
    expect(hasRole(["USER"], "MODERATOR")).toBe(false);
    expect(hasRole(null, "USER")).toBe(false);
    const roles = ["USER", "ADMIN", "MODERATOR"] as const;
    expect(formatRoles(roles)).toBe("ADMIN, MODERATOR, USER");
  });
});
