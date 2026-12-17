import type { ApiClient } from "../../core/api/client";
import type { MyAccount } from "../../core/auth/myAccount";
import {
  fetchCsrfFormToken,
  setDiscordAccountPublic,
  unlinkDiscordAccount,
} from "../../core/queries/personal";
import {
  runLegacyRequest,
  showLegacyError,
} from "../../legacy-bridge/legacyRequests";

export interface CsrfFormField {
  readonly name: string;
  readonly value: string;
}

export interface PersonalController {
  /** The page was requested with `oauthError` (legacy `param.oauthError`). */
  readonly oauthError: boolean;
  /** Legacy `PersonalUtil.unlinkDiscordAccount`, then the account reloads. */
  readonly unlinkDiscord: () => Promise<void>;
  /** Legacy `PersonalUtil.updateDiscordAccountVisibility`. */
  readonly setDiscordPublic: (isPublic: boolean) => Promise<void>;
  /**
   * Legacy `Session.enhanceCsrfForms`: the CSRF field of a form post (log
   * out); null if it failed (the error is shown).
   */
  readonly csrfFormField: () => Promise<CsrfFormField | null>;
}

export function createPersonalController(
  client: ApiClient,
  account: MyAccount,
  { oauthError }: { readonly oauthError: boolean },
): PersonalController {
  return {
    oauthError,
    unlinkDiscord: () =>
      runLegacyRequest(async () => {
        await unlinkDiscordAccount(client);
        await account.reload();
      }),
    setDiscordPublic: (isPublic) =>
      runLegacyRequest(async () => {
        await setDiscordAccountPublic(client, isPublic);
        await account.reload();
      }),
    csrfFormField: async () => {
      try {
        const { parameterName, token } = await fetchCsrfFormToken(client);
        return { name: parameterName, value: token };
      } catch (error) {
        showLegacyError(
          error instanceof Error ? error : new Error(String(error)),
        );
        return null;
      }
    },
  };
}
