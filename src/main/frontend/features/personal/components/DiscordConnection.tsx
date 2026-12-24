import {
  setDiscordAccountPublic,
  unlinkDiscordAccount,
  type LadderDiscordUser,
} from "../../../core/queries/personal";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { useReloadMyAccount } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useRequestMutation } from "../../../ui/useRequestMutation";

export interface DiscordConnectionProps {
  runRequest: RunRequest;
  /** Null if not linked. */
  discordUser: LadderDiscordUser | null;
}

/**
 * The Discord row's cells after the logo (legacy
 * `PersonalUtil.updateDiscordConnection`): name, effects, public flag, link
 * or unlink.
 */
export function DiscordConnection({
  runRequest,
  discordUser,
}: DiscordConnectionProps) {
  const { contextPath } = useRuntimeConfig();
  const client = useApiClient();
  const reloadAccount = useReloadMyAccount();
  const unlink = useRequestMutation(runRequest, {
    mutationFn: () => unlinkDiscordAccount(client),
    onSuccess: reloadAccount,
  });
  return (
    <>
      <td className="dynamic account-connection-name">
        {discordUser === null ? null : discordName(discordUser)}
      </td>
      <td>
        {"Acquisition of "}
        <a href={`${contextPath}/discord/bot#role-management`}>
          linked roles and auto roles
        </a>
        {
          ". Discord user commands will use your BattleTag instead of Discord username. Our bot may send you important messages."
        }
      </td>
      <td className="dynamic account-connection-public">
        {discordUser !== null && (
          <PublicToggle
            runRequest={runRequest}
            isPublic={discordUser.meta?.public === true}
          />
        )}
      </td>
      <td className="dynamic account-connection-action">
        {discordUser === null ? (
          <a
            className="btn btn-outline-success"
            href={`${contextPath}/verify/discord`}
          >
            Link
          </a>
        ) : (
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => {
              void unlink.run();
            }}
          >
            Unlink
          </button>
        )}
      </td>
    </>
  );
}

/** Legacy: the name, plus the discriminator of pre-2023 Discord names. */
function discordName(discordUser: LadderDiscordUser): string {
  const name = discordUser.user?.name ?? "";
  const discriminator = discordUser.user?.discriminator;
  return discriminator == null || discriminator === 0
    ? name
    : `${name}#${String(discriminator)}`;
}

interface PublicToggleProps {
  runRequest: RunRequest;
  isPublic: boolean;
}

// Shows the clicked value until the reloaded account replaces it, like the
// legacy native checkbox.
function PublicToggle({ runRequest, isPublic }: PublicToggleProps) {
  const client = useApiClient();
  const reloadAccount = useReloadMyAccount();
  const change = useRequestMutation(runRequest, {
    mutationFn: (nextPublic: boolean) =>
      setDiscordAccountPublic(client, nextPublic),
    onSuccess: reloadAccount,
  });
  return (
    <input
      type="checkbox"
      aria-label="Public"
      checked={(change.isPending ? change.variables : undefined) ?? isPublic}
      onChange={(event) => {
        void change.run(event.currentTarget.checked);
      }}
    />
  );
}
