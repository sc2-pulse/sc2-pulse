import { useRef, useSyncExternalStore } from "react";
import { formDataParams } from "../../../core/domain/urls";
import { useScrollIntoView } from "../../../ui/useScrollIntoView";
import type { CharacterSearchController } from "../controller";
import { CharacterTable } from "./CharacterTable";

const PLACEHOLDER = "name, btag#123, [cLaN], link";

export interface CharacterSearchTabProps {
  controller: CharacterSearchController;
}

// Legacy `fragments/search :: search` player tab (`#search`).
export function CharacterSearchTab({ controller }: CharacterSearchTabProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  const resultRef = useRef<HTMLDivElement>(null);
  useScrollIntoView(resultRef, shown);
  return (
    <>
      <header>
        <h2>Player search</h2>
        <p>
          Find players by name, BattleTag#1234, [clan], starcraft2.blizzard.com
          profile link, or battlenet:://starcraft/profile link.
          <br />
          Some BattleTags and in-game profiles may be missing.
        </p>
        {/* Uncontrolled like legacy: history restoration leaves the input. */}
        <form
          id="form-search"
          className="form-inline justify-content-center"
          onSubmit={(event) => {
            event.preventDefault();
            void controller.showParams(
              formDataParams(new FormData(event.currentTarget)),
            );
          }}
        >
          <label className="sr-only" htmlFor="search-player-name">
            {PLACEHOLDER}
          </label>
          <input
            type="search"
            // Legacy tab activation focuses `.c-autofocus` inputs.
            className="form-control mb-3 c-autofocus"
            id="search-player-name"
            name="name"
            placeholder={PLACEHOLDER}
            required
            onKeyDown={(event) => {
              // Picking an autocomplete entry sends a key event without a
              // key; search right away like legacy.
              if (event.nativeEvent.key) return;
              const form = event.currentTarget.form;
              setTimeout(() => form?.requestSubmit(), 1);
            }}
          />
          <button className="btn btn-primary mb-3" type="submit">
            <span>Find</span>
          </button>
        </form>
      </header>
      <div
        ref={resultRef}
        id="search-result-all"
        className={shown === null ? "d-none" : undefined}
      >
        {shown !== null && (
          <CharacterTable
            id="search-table"
            caption="Players"
            characters={shown.characters}
          />
        )}
      </div>
    </>
  );
}
