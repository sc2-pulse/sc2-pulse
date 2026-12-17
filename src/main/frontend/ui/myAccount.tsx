import { createContext, useContext, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  isFollowedAccount,
  SIGNED_OUT,
  SIGNED_OUT_ACCOUNT,
  type MyAccount,
} from "../core/auth/myAccount";
import type { CommonPersonalData } from "../core/queries/personal";

// Without a provider the user is signed out: player links in component
// tests and pages without an account.
const MyAccountContext = createContext<MyAccount>(SIGNED_OUT_ACCOUNT);

export interface MyAccountProviderProps {
  account: MyAccount;
  children?: ReactNode;
}

/** Provides the signed-in account; every island shares one. */
export function MyAccountProvider({
  account,
  children,
}: MyAccountProviderProps) {
  return <MyAccountContext value={account}>{children}</MyAccountContext>;
}

export function useMyAccount(): MyAccount {
  return useContext(MyAccountContext);
}

/** The signed-in account's data; null if signed out and on the server. */
export function useMyAccountData(): CommonPersonalData | null {
  const account = useMyAccount();
  return useSyncExternalStore(
    account.subscribe,
    () => account.getState().data,
    () => SIGNED_OUT.data,
  );
}

/** Whether the signed-in account follows the account; false if signed out. */
export function useIsFollowedAccount(
  accountId: number | null | undefined,
): boolean {
  const data = useMyAccountData();
  return accountId != null && isFollowedAccount(data, accountId);
}
