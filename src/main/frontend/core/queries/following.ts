import { unwrap, type ApiClient } from "../api/client";

/** The signed-in account follows the account. */
export async function followAccount(
  client: ApiClient,
  accountId: number,
): Promise<void> {
  await unwrap(
    client.POST("/api/my/following/{id}", {
      params: { path: { id: accountId } },
      parseAs: "text",
    }),
  );
}

/** The signed-in account stops following the account. */
export async function unfollowAccount(
  client: ApiClient,
  accountId: number,
): Promise<void> {
  await unwrap(
    client.DELETE("/api/my/following/{id}", {
      params: { path: { id: accountId } },
    }),
  );
}
