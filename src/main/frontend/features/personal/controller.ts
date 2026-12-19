import type { ApiClient } from "../../core/api/client";
import type { MyAccount } from "../../core/auth/myAccount";
import {
  fetchCsrfFormToken,
  setDiscordAccountPublic,
  unlinkDiscordAccount,
} from "../../core/queries/personal";
import type { RunRequest } from "../../core/services/requests";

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

export interface PersonalControllerOptions {
  readonly client: ApiClient;
  readonly account: MyAccount;
  readonly oauthError: boolean;
  readonly runRequest: RunRequest;
  /** Shows a failure outside a request (the app's error dialog). */
  readonly showError: (error: unknown) => void;
}

export function createPersonalController({
  client,
  account,
  oauthError,
  runRequest,
  showError,
}: PersonalControllerOptions): PersonalController {
  return {
    oauthError,
    unlinkDiscord: async () => {
      await runRequest(async () => {
        await unlinkDiscordAccount(client);
        await account.reload();
      });
    },
    setDiscordPublic: async (isPublic) => {
      await runRequest(async () => {
        await setDiscordAccountPublic(client, isPublic);
        await account.reload();
      });
    },
    csrfFormField: async () => {
      try {
        const { parameterName, token } = await fetchCsrfFormToken(client);
        return { name: parameterName, value: token };
      } catch (error) {
        showError(error);
        return null;
      }
    },
  };
}
