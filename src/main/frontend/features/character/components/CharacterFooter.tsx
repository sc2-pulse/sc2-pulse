import { hasRole } from "../../../core/auth/auth";
import { openLegacyGroup } from "../../../legacy-bridge/legacyGroup";
import { classNames } from "../../../ui/classNames";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { CharacterController } from "../controller";
import { characterGroupParams, groupHref } from "../model";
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
  const groupParams =
    member === undefined ? null : characterGroupParams(member);
  return (
    <>
      <button
        id="follow-button"
        type="button"
        className={classNames(
          "btn btn-primary",
          state.followed !== false && "d-none",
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
        className={classNames(
          "btn btn-primary",
          state.followed !== true && "d-none",
        )}
        onClick={() => {
          void controller.unfollow();
        }}
      >
        Unfollow
      </button>
      <a
        role="button"
        className="group-link btn btn-primary"
        href={groupParams === null ? "#" : groupHref(contextPath, groupParams)}
        onClick={(event) => {
          event.preventDefault();
          if (groupParams !== null) openLegacyGroup(groupParams);
        }}
      >
        <span className="icofont-users mr-1" />
        Group
      </a>
      {hasRole(roles, "REVEALER") && (
        // The legacy reveal modal (`RevealUtil`) reads the shown character.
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
