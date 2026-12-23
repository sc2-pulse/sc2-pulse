import { formDataParams } from "../../../core/domain/urls";
import { characterSearchQuery } from "../../../core/queries/characters";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  characterSearchParams,
  normalizeSearchName,
  parseCharacterSearchParams,
} from "../model";
import { CHARACTER_SEARCH_PATH, characterSearchUrlQuery } from "../urlQuery";
import { CharacterTable } from "./CharacterTable";

const PLACEHOLDER = "name, btag#123, [cLaN], link";

export interface CharacterSearchTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
}

// Legacy `fragments/search :: search` player tab (`#search`). The route's
// loader requests the URL's search; a submit only changes the URL.
export function CharacterSearchTab({
  search,
  showError,
}: CharacterSearchTabProps) {
  const client = useApiClient();
  const form = useUrlForm(CHARACTER_SEARCH_PATH);
  const { data: characters, status } = useUrlQuery(() =>
    characterSearchUrlQuery(client, new URLSearchParams(search)),
  );

  const submit = (fields: URLSearchParams) => {
    let name: string;
    try {
      name = normalizeSearchName(parseCharacterSearchParams(fields));
    } catch (error) {
      showError(error);
      return;
    }
    form.submit(
      characterSearchParams(name),
      characterSearchQuery(client, name),
    );
  };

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
            submit(formDataParams(new FormData(event.currentTarget)));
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
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {characters === undefined && <LoadingIndicator status={status} />}
        <div
          id="search-result-all"
          className={characters === undefined ? "d-none" : undefined}
        >
          {characters !== undefined && (
            <>
              <FloatingLoadingIndicator status={status} />
              <CharacterTable
                id="search-table"
                caption="Players"
                characters={characters}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}
