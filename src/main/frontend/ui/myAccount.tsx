import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { isFollowedAccount } from "../core/auth/myAccount";
import {
  myAccountQuery,
  type CommonPersonalData,
} from "../core/queries/personal";
import { useApiClient } from "./api";
import { useIsClient } from "./useIsClient";

// Without a provider the user is signed out: player links in component
// tests and pages without an account.
const MyAccountContext = createContext<CommonPersonalData | null>(null);

export interface MyAccountProviderProps {
  /** The page's data (no request on load); null if signed out. */
  initialData: CommonPersonalData | null;
  children?: ReactNode;
}

/**
 * Provides the signed-in account. Read once here: every player link needs it.
 */
export function MyAccountProvider({
  initialData,
  children,
}: MyAccountProviderProps) {
  const { data } = useQuery({
    ...myAccountQuery(useApiClient()),
    initialData,
    staleTime: Infinity,
  });
  // The server renders signed out. After a failed reload the older data stays:
  // the user is still signed in.
  const value = useIsClient() ? data : null;
  return <MyAccountContext value={value}>{children}</MyAccountContext>;
}

/** The signed-in account's data; null if signed out and on the server. */
export function useMyAccountData(): CommonPersonalData | null {
  return useContext(MyAccountContext);
}

/** Reloads the account after a change; rejects if it fails. */
export function useReloadMyAccount(): () => Promise<void> {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(
      { queryKey: myAccountQuery(client).queryKey },
      { throwOnError: true },
    );
}

/** Whether the signed-in account follows the account; false if signed out. */
export function useIsFollowedAccount(
  accountId: number | null | undefined,
): boolean {
  const data = useMyAccountData();
  return accountId != null && isFollowedAccount(data, accountId);
}
