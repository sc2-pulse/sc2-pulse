// The signed-in account's data (legacy `Session.currentAccount`,
// `currentFollowing`, `currentRoles` and the personal tables). The page shell
// embeds it (no request on load); `myAccountQuery` reloads it after changes.

import type { CommonPersonalData } from "../queries/personal";

/** Element id of the account block rendered by the page shell. */
export const ACCOUNT_DATA_ELEMENT_ID = "sc2pulse-account";

/** Legacy `TeamUtil.createPlayerLink` highlight, `updateFollowAccountCtl`. */
export function isFollowedAccount(
  data: CommonPersonalData | null,
  accountId: number,
): boolean {
  return (
    data?.accountFollowings.some(
      (following) => following.followingAccountId === accountId,
    ) ?? false
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The shell's account block. The server renders it from the same data as
 * `/api/my/common`, whose responses the backend ITs validate against the API
 * contract; the structure check catches a different block.
 */
export function parseAccountData(json: string): CommonPersonalData {
  const value: unknown = JSON.parse(json);
  if (!isCommonPersonalData(value))
    throw new Error(`Invalid #${ACCOUNT_DATA_ELEMENT_ID} block`);
  return value;
}

function isCommonPersonalData(value: unknown): value is CommonPersonalData {
  return (
    isRecord(value) &&
    isRecord(value["account"]) &&
    typeof value["account"]["battleTag"] === "string" &&
    Array.isArray(value["roles"]) &&
    Array.isArray(value["characters"]) &&
    Array.isArray(value["accountFollowings"]) &&
    Array.isArray(value["followingCharacters"])
  );
}
