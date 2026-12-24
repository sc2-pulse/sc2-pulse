import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { formatRoles } from "../../../core/auth/auth";
import {
  fetchCsrfFormToken,
  type CommonPersonalData,
} from "../../../core/queries/personal";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { LOGO_URLS } from "../../../ui/logoIcons";
import { useMyAccountData } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { DiscordConnection } from "./DiscordConnection";

export interface PersonalAccountProps {
  runRequest: RunRequest;
  /** Shows a failure outside a request (the app's error dialog). */
  showError: (error: unknown) => void;
}

/**
 * The account pane (legacy `PersonalUtil.updateMyAccount`): BattleTag, roles,
 * log out and the linked services.
 */
export function PersonalAccount({
  runRequest,
  showError,
}: PersonalAccountProps) {
  const { contextPath } = useRuntimeConfig();
  const data = useMyAccountData();
  return (
    <>
      <h3>Account</h3>
      <div className="d-flex justify-content-center align-items-center flex-wrap gap-1 mb-3">
        <span id="login-battletag" className="d-inline-block">
          {data?.account.battleTag}
        </span>
        <span
          className="parenthesis text-secondary text-lowercase d-inline-block"
          id="login-roles"
        >
          {data === null ? null : formatRoles(data.roles)}
        </span>
        <LogoutForm showError={showError} />
      </div>
      <p>
        {"Is your BattleTag missing or invalid? "}
        <a href={`${contextPath}/data/battle-net`}>
          Import your BattleNet profile
        </a>
        {" to fix it."}
      </p>
      <LinkedServices runRequest={runRequest} data={data} />
      <a className="mb-3" href={`${contextPath}/settings/advanced`}>
        Advanced settings
      </a>
      <div id="account-additional-info" className="mb-3" />
    </>
  );
}

interface LogoutFormProps {
  showError: (error: unknown) => void;
}

// A form post like legacy `.form-csrf` forms: the server redirects.
function LogoutForm({ showError }: LogoutFormProps) {
  const { contextPath } = useRuntimeConfig();
  const client = useApiClient();
  const csrfInput = useRef<HTMLInputElement>(null);
  const token = useMutation({
    mutationFn: () => fetchCsrfFormToken(client),
    onError: showError,
  });
  return (
    <form
      className="d-inline-block"
      action={`${contextPath}/logout`}
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        token.mutate(undefined, {
          onSuccess: (field) => {
            const input = csrfInput.current;
            if (input === null) return;
            input.name = field.parameterName;
            input.value = field.token;
            form.submit();
          },
        });
      }}
    >
      <input ref={csrfInput} type="hidden" />
      <button type="submit" className="btn btn-primary">
        Log out
      </button>
    </form>
  );
}

interface LinkedServicesProps {
  runRequest: RunRequest;
  data: CommonPersonalData | null;
}

/**
 * Legacy `PersonalUtil.updateAccountConnections`. Accounts without
 * characters are ineligible (legacy checked a missing list, which the API
 * never sends).
 */
function LinkedServices({ runRequest, data }: LinkedServicesProps) {
  const eligible = data !== null && data.characters.length > 0;
  return (
    <section id="account-linked-accounts">
      <h4>Linked services</h4>
      <div className={eligible ? "eligible" : "eligible d-none"}>
        <p>
          {
            'Linked accounts are visible to all users within the service scope(see "Effects" column). You can make your data available to all SC2 Pulse users by enabling the "Public" option. Currently, public connections are displayed in the "Links" section of the corresponding SC2 Pulse profile.'
          }
        </p>
        <div className="table-responsive">
          <table
            id="account-linked-accounts-table"
            className="table inline-table"
          >
            <thead>
              <tr>
                <th>Service</th>
                <th>Account</th>
                <th>Effects</th>
                <th>Public</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr id="account-connection-discord">
                <td>
                  <img
                    src={LOGO_URLS.discord}
                    alt="discord"
                    title="discord"
                    className="table-image-md"
                  />
                </td>
                <DiscordConnection
                  runRequest={runRequest}
                  discordUser={eligible ? (data.discordUser ?? null) : null}
                />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className={eligible ? "ineligible d-none" : "ineligible"}>
        <p>
          {
            "Unfortunately Blizzard API doesn't provide enough info about your account atm, therefore this section has been disabled. Try again when a new season starts, or when a new sc2 patch(even a minor one) is released."
          }
        </p>
      </div>
    </section>
  );
}
