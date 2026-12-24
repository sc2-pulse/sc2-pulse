import { hasRole } from "../../../core/auth/auth";
import { groupHref, isEmptyGroup } from "../../../core/domain/group";
import { classNames } from "../../../ui/classNames";
import { useGroupOpener } from "../../../ui/groupOpener";
import {
  useIsFollowedAccount,
  useMyAccountData,
  useReloadMyAccount,
} from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { LadderTeamMember } from "../../../core/queries/characters";
import {
  followAccount,
  unfollowAccount,
} from "../../../core/queries/following";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { useRequestMutation } from "../../../ui/useRequestMutation";
import { characterGroupIds } from "../model";

export interface CharacterFooterProps {
  /** Undefined until it's loaded: nothing to report or reveal. */
  member: LadderTeamMember | undefined;
  runRequest: RunRequest;
  onReport: () => void;
  /** Revealers only. */
  onReveal: () => void;
  onClose: () => void;
}

/**
 * The view's footer: follow or unfollow (signed in), the character's group,
 * the reveal (revealers) and report dialogs, close. Hidden buttons stay
 * rendered: the footer's button margins depend on the first and last child.
 */
export function CharacterFooter({
  member,
  runRequest,
  onReport,
  onReveal,
  onClose,
}: CharacterFooterProps) {
  const { contextPath, roles } = useRuntimeConfig();
  const openGroup = useGroupOpener();
  const client = useApiClient();
  const reloadAccount = useReloadMyAccount();
  const follow = useRequestMutation(runRequest, {
    mutationFn: (followedId: number) => followAccount(client, followedId),
    onSuccess: reloadAccount,
  });
  const unfollow = useRequestMutation(runRequest, {
    mutationFn: (followedId: number) => unfollowAccount(client, followedId),
    onSuccess: reloadAccount,
  });
  const signedIn = useMyAccountData() !== null;
  const isFollowed = useIsFollowedAccount(member?.account.id);
  const accountId = member?.account.id;
  // Unknown (no buttons) when signed out or without a character.
  const followed = !signedIn || accountId == null ? null : isFollowed;
  const ids = member === undefined ? null : characterGroupIds(member);
  const group = ids === null || isEmptyGroup(ids) ? null : ids;
  return (
    <>
      <button
        id="follow-button"
        type="button"
        className={classNames(
          "btn btn-primary",
          followed !== false && "d-none",
        )}
        onClick={() => {
          if (accountId != null) void follow.run(accountId);
        }}
      >
        Follow
      </button>
      <button
        id="unfollow-button"
        type="button"
        className={classNames("btn btn-primary", followed !== true && "d-none")}
        onClick={() => {
          if (accountId != null) void unfollow.run(accountId);
        }}
      >
        Unfollow
      </button>
      <a
        role="button"
        className="group-link btn btn-primary"
        href={group === null ? "#" : groupHref(contextPath, group)}
        onClick={(event) => {
          event.preventDefault();
          if (group !== null) openGroup(group);
        }}
      >
        <span className="icofont-users mr-1" />
        Group
      </a>
      {hasRole(roles, "REVEALER") && (
        // The reveal view (`features/reveal`) reads the shown character.
        <button
          className="btn btn-info"
          type="button"
          disabled={member === undefined}
          onClick={onReveal}
        >
          Reveal
        </button>
      )}
      <button
        className="btn btn-danger"
        type="button"
        id="report-character-toggle"
        disabled={member === undefined}
        onClick={onReport}
      >
        Report
      </button>
      <button type="button" className="btn btn-secondary" onClick={onClose}>
        Close
      </button>
    </>
  );
}
