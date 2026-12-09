// Authentication state ported from legacy Session.js.

import type { components } from "@generated/api-schema";

export type AccountRole =
  components["schemas"]["CommonPersonalData"]["roles"][number];

/** Spring Security's principal name of anonymous requests. */
const ANONYMOUS_NAME = "anonymousUser";

/** Legacy `Session.isAuthenticated`, from the runtime config's name. */
export function isAuthenticated(
  authenticatedName: string | null | undefined,
): boolean {
  return (
    authenticatedName != null &&
    authenticatedName !== "" &&
    authenticatedName !== ANONYMOUS_NAME
  );
}

export function hasRole(
  roles: readonly AccountRole[] | null | undefined,
  role: AccountRole,
): boolean {
  return roles?.includes(role) ?? false;
}

/** Roles as the account section lists them (legacy sorted in place). */
export function formatRoles(roles: readonly AccountRole[]): string {
  return [...roles].sort((a, b) => a.localeCompare(b)).join(", ");
}
