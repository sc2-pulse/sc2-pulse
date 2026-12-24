import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

/** The signed-in account's data: `/api/my/common`, the shell's account block. */
export type CommonPersonalData = components["schemas"]["CommonPersonalData"];
export type LadderDiscordUser = components["schemas"]["LadderDiscordUser"];

/**
 * The signed-in account (legacy `PersonalUtil.getMyAccount`). It starts with the
 * page's data, null if signed out (`ui/myAccount`).
 */
export function myAccountQuery(
  client: ApiClient,
): QueryDefinition<CommonPersonalData | null> {
  return {
    queryKey: ["my-account"],
    queryFn: async () => {
      const data = await unwrap(client.GET("/api/my/common"));
      if (data === null) throw new Error("No personal data");
      return data;
    },
  };
}

/** Legacy `PersonalUtil.unlinkDiscordAccount`. */
export async function unlinkDiscordAccount(client: ApiClient): Promise<void> {
  await unwrap(client.POST("/api/my/discord/unlink", { parseAs: "text" }));
}

/** Legacy `PersonalUtil.updateDiscordAccountVisibility`. */
export async function setDiscordAccountPublic(
  client: ApiClient,
  isPublic: boolean,
): Promise<void> {
  await unwrap(
    client.POST("/api/my/discord/public/{public}", {
      params: { path: { public: isPublic } },
      parseAs: "text",
    }),
  );
}

/**
 * Legacy `Session.getCsrf`: the CSRF token of form posts (the logout form).
 * The API client sends the cookie's token as a header instead.
 */
export async function fetchCsrfFormToken(
  client: ApiClient,
): Promise<{ readonly parameterName: string; readonly token: string }> {
  const csrf = await unwrap(client.GET("/api/security/csrf"));
  if (csrf?.parameterName == null || csrf.token == null)
    throw new Error("No CSRF token");
  return { parameterName: csrf.parameterName, token: csrf.token };
}
