import { classNames } from "../../../ui/classNames";
import { markLegacyAutofocus } from "../../../ui/legacyAutofocus";
import { playerOptions, type RevealController } from "../controller";
import { matchingOptions } from "../selection";
import { FilteredOptions, filteredInputKeyDown } from "./FilteredOptions";
import { useRevealState } from "./useRevealState";

export interface RevealPlayerFormProps {
  controller: RevealController;
}

/**
 * Legacy `#modal-reveal-player-form`: a pro player search to reveal the shown
 * account as, or the account's pro player to unlink.
 */
export function RevealPlayerForm({ controller }: RevealPlayerFormProps) {
  const { character, players, player } = useRevealState(controller);
  const unlink = character?.proPlayerId != null;
  const matches = matchingOptions(playerOptions(players), player.search);
  return (
    <form
      id="modal-reveal-player-form"
      onSubmit={(event) => {
        event.preventDefault();
        void controller.submit();
      }}
    >
      <div className="form-group d-flex flex-grow-1 flex-center-wrap-gap">
        <input
          id="modal-reveal-player-input"
          className={classNames(
            "form-control flex-grow-1 flex-basis-content",
            player.selected === null && "text-danger",
          )}
          type="search"
          autoComplete="off"
          ref={markLegacyAutofocus}
          placeholder="Player search"
          aria-label="Player search"
          disabled={unlink}
          // Legacy: no match makes the search invalid, the form can't submit.
          pattern={player.selected === null ? "" : undefined}
          value={player.search}
          onChange={(event) => {
            controller.searchPlayer(event.target.value);
          }}
          onKeyDown={filteredInputKeyDown(
            player,
            controller.movePlayer,
            controller.pickPlayer,
          )}
        />
        <button
          type="submit"
          form="modal-reveal-player-form"
          className={classNames(
            "btn btn-action",
            unlink ? "btn-danger" : "btn-success",
          )}
          disabled={player.selected === null}
        >
          {unlink ? "Unlink" : "Reveal"}
        </button>
      </div>
      <FilteredOptions
        id="modal-reveal-player-players"
        name="player"
        idPrefix="reveal-player-"
        matches={matches}
        selection={player}
        onPick={controller.pickPlayer}
      />
    </form>
  );
}
