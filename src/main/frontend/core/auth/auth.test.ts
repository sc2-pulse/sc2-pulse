import { describe, expect, it } from "vitest";
import { formatRoles, hasRole, isAuthenticated } from "./auth";
import { oauthAuthorizationUrl, preAuthPathCookie } from "./reauth";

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

describe("reauth", () => {
  it("remembers the encoded location for the context path", () => {
    expect(preAuthPathCookie("/?type=search&name=a b#search", "/sc2")).toBe(
      "pre-auth-path=/?type=search&name=a%20b#search" +
        ";path=/sc2/;max-age=300;secure;SameSite=Lax",
    );
  });

  it("logs in with the last registration", () => {
    expect(oauthAuthorizationUrl("/sc2", "sc2-lg-eu")).toBe(
      "/sc2/oauth2/authorization/sc2-lg-eu",
    );
  });
});
