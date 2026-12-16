import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";

export type AccountFollowing = components["schemas"]["AccountFollowing"];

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

/** Legacy `FollowUtil.getMyFollowing`: the signed-in account's followings. */
export async function fetchFollowings(
  client: ApiClient,
): Promise<readonly AccountFollowing[]> {
  return (await unwrap(client.GET("/api/my/following"))) ?? [];
}
