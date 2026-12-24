import type { LoadingStatus } from "../../../core/domain/enums";
import { setAccountProPlayer } from "../../../core/queries/reveal";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import { markAutofocus } from "../../../ui/autofocus";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useRequestMutation } from "../../../ui/useRequestMutation";
import {
  matchingOptions,
  moveSelection,
  pickSelection,
  searchSelection,
  type FilteredOption,
  type FilteredSelection,
} from "../selection";
import { FilteredOptions, filteredInputKeyDown } from "./FilteredOptions";

/** The shown character's account, revealed as a pro player or not. */
export interface RevealCharacter {
  readonly characterId: number;
  readonly accountId: number;
  /** The account's pro player; null if it isn't revealed. */
  readonly proPlayerId: number | null;
}

export interface RevealPlayerFormProps {
  /** Null if none is shown: nothing to reveal. */
  character: RevealCharacter | null;
  /** The pro players. */
  options: readonly FilteredOption<number>[];
  /** The pro players' loading status. */
  status: LoadingStatus;
  selection: FilteredSelection<number>;
  onSelect: (selection: FilteredSelection<number>) => void;
  runRequest: RunRequest;
  /** The account was revealed or unlinked. */
  onRevealed: (characterId: number) => void;
}

/**
 * Legacy `#modal-reveal-player-form`: a pro player search to reveal the shown
 * account as, or the account's pro player to unlink.
 */
export function RevealPlayerForm({
  character,
  options,
  status,
  selection,
  onSelect,
  runRequest,
  onRevealed,
}: RevealPlayerFormProps) {
  const client = useApiClient();
  const reveal = useRequestMutation(runRequest, {
    mutationFn: async (target: {
      readonly character: RevealCharacter;
      readonly proPlayerId: number;
    }) => {
      const { accountId, proPlayerId: revealedId } = target.character;
      await setAccountProPlayer(
        client,
        accountId,
        target.proPlayerId,
        revealedId === null,
      );
    },
    onSuccess: (_result, target) => {
      onRevealed(target.character.characterId);
    },
  });
  const unlink = character?.proPlayerId != null;
  const matches = matchingOptions(options, selection.search);
  const pick = (proPlayerId: number) => {
    onSelect(pickSelection(options, proPlayerId));
  };
  return (
    <form
      id="modal-reveal-player-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (character !== null && selection.selected !== null)
          void reveal.run({ character, proPlayerId: selection.selected });
      }}
    >
      <div className="form-group d-flex flex-grow-1 flex-center-wrap-gap">
        <input
          id="modal-reveal-player-input"
          className={classNames(
            "form-control flex-grow-1 flex-basis-content",
            selection.selected === null && "text-danger",
          )}
          type="search"
          autoComplete="off"
          ref={markAutofocus}
          placeholder="Player search"
          aria-label="Player search"
          disabled={unlink}
          // Legacy: no match makes the search invalid, the form can't submit.
          pattern={selection.selected === null ? "" : undefined}
          value={selection.search}
          onChange={(event) => {
            onSelect(searchSelection(selection, options, event.target.value));
          }}
          onKeyDown={filteredInputKeyDown(
            selection,
            (down) => {
              onSelect(moveSelection(selection, options, down));
            },
            pick,
          )}
        />
        <button
          type="submit"
          form="modal-reveal-player-form"
          className={classNames(
            "btn btn-action",
            unlink ? "btn-danger" : "btn-success",
          )}
          disabled={selection.selected === null}
        >
          {unlink ? "Unlink" : "Reveal"}
        </button>
      </div>
      <FilteredOptions
        id="modal-reveal-player-players"
        name="player"
        idPrefix="reveal-player-"
        matches={matches}
        selection={selection}
        onPick={pick}
      />
      <LoadingIndicator status={status} />
    </form>
  );
}
