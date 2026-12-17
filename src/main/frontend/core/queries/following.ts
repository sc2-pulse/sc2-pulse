import { unwrap, type ApiClient } from "../api/client";

/** Legacy `FollowUtil.follow`: the signed-in account follows the account. */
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

/** Legacy `FollowUtil.unfollow`. */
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
