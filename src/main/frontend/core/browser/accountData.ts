import { ACCOUNT_DATA_ELEMENT_ID, parseAccountData } from "../auth/myAccount";
import type { CommonPersonalData } from "../queries/personal";

/** The account block rendered by the page shell; null if signed out. */
export function readAccountData(): CommonPersonalData | null {
  const json = document.getElementById(ACCOUNT_DATA_ELEMENT_ID)?.textContent;
  return json == null ? null : parseAccountData(json);
}
