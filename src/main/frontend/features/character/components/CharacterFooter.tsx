import { hasRole } from "../../../core/auth/auth";
import { groupHref, isEmptyGroup } from "../../../core/domain/group";
import { classNames } from "../../../ui/classNames";
import { useGroupOpener } from "../../../ui/groupOpener";
import { useIsFollowedAccount, useMyAccountData } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { CharacterController } from "../controller";
import { characterGroupIds } from "../model";
import { useCharacterState } from "./useCharacterState";

export interface CharacterFooterProps {
  controller: CharacterController;
}

/**
 * The modal footer: follow or unfollow (signed in), the character's group,
 * the legacy reveal (revealers) and report modals, close. Hidden buttons stay
 * rendered: the footer's button margins depend on the first and last child.
 */
export function CharacterFooter({ controller }: CharacterFooterProps) {
  const { contextPath, roles } = useRuntimeConfig();
  const state = useCharacterState(controller);
  const member = state.shown?.character.members;
  const openGroup = useGroupOpener();
  const signedIn = useMyAccountData() !== null;
  const isFollowed = useIsFollowedAccount(member?.account.id);
  // Unknown (no buttons) when signed out or without a character.
  const followed = !signedIn || member?.account.id == null ? null : isFollowed;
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
          void controller.follow();
        }}
      >
        Follow
      </button>
      <button
        id="unfollow-button"
        type="button"
        className={classNames("btn btn-primary", followed !== true && "d-none")}
        onClick={() => {
          void controller.unfollow();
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
        // The reveal view (`features/reveal`) in the legacy modal reads the shown character.
        <button
          className="btn btn-info"
          type="button"
          data-toggle="modal"
          data-target="#modal-reveal-player"
        >
          Reveal
        </button>
      )}
      <button
        className="btn btn-danger"
        type="button"
        id="report-character-toggle"
        data-toggle="modal"
        data-target="#report-character-modal"
      >
        Report
      </button>
      <button type="button" className="btn btn-secondary" data-dismiss="modal">
        Close
      </button>
    </>
  );
}
