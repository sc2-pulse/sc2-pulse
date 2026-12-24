import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import {
  proPlayerQuery,
  type LadderProPlayer,
} from "../../../core/queries/characters";
import {
  editProPlayer,
  type ProPlayer,
  type ProPlayerForm,
} from "../../../core/queries/reveal";
import { currentIsoDateString } from "../../../core/time/clock";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import {
  birthdayRange,
  COUNTRY_OPTIONS,
  draftOf,
  EMPTY_DRAFT,
  proPlayerFormOf,
  withAddedLink,
  withLinkUrl,
  withoutLink,
} from "../editor";
import {
  matchingOptions,
  moveSelection,
  pickSelection,
  searchSelection,
  type FilteredSelection,
} from "../selection";
import { FilteredOptions, filteredInputKeyDown } from "./FilteredOptions";
import { ProPlayerLinks } from "./ProPlayerLinks";

const NAME_MAX_LENGTH = SERVER_CONSTANTS.proPlayerNameLengthMax;

export interface ProPlayerEditFormProps {
  /** The player search. */
  searched: FilteredSelection<number>;
  /** Picks the saved player if the search is still the one of the save. */
  onSaved: (
    player: ProPlayer,
    searched: FilteredSelection<number>,
  ) => Promise<void>;
  /** The player to edit, null for a new one: only the first one is used. */
  player: LadderProPlayer | null;
  /** The player isn't loaded: nothing can be typed or saved. */
  disabled: boolean;
  /** Shows a failed save, also once another form is shown. */
  showError: (error: unknown) => void;
}

/**
 * The fields of the pro player form (legacy `#reveal-player-edit-form`) and
 * their unsaved changes. Another player needs another `key`, so a slow save
 * of this one can't change its form.
 */
export function ProPlayerEditForm({
  searched,
  onSaved,
  player,
  disabled,
  showError,
}: ProPlayerEditFormProps) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() =>
    player === null ? EMPTY_DRAFT : draftOf(player),
  );
  // Today (UTC) on first render, like the legacy page's server-rendered range.
  const [birthdays] = useState(() => birthdayRange(currentIsoDateString()));
  // These callbacks run even if the form is gone when the answer arrives.
  const save = useMutation({
    mutationFn: (form: ProPlayerForm) => editProPlayer(client, form),
    onMutate: () => ({ savedSearch: searched }),
    onSuccess: async (saved, _form, { savedSearch }) => {
      const { proPlayer } = saved;
      if (proPlayer?.id == null) return;
      queryClient.setQueryData(
        proPlayerQuery(client, proPlayer.id).queryKey,
        saved,
      );
      await onSaved(proPlayer, savedSearch);
    },
    onError: showError,
  });
  let saveStatus: LoadingStatus = LOADING_STATUS.NONE;
  if (save.isPending) saveStatus = LOADING_STATUS.IN_PROGRESS;
  else if (save.isError) saveStatus = LOADING_STATUS.ERROR;
  const countryMatches = matchingOptions(
    COUNTRY_OPTIONS,
    draft.country.search,
    true,
  );
  const pickCountry = (code: string) => {
    setDraft((current) => ({
      ...current,
      country: pickSelection(COUNTRY_OPTIONS, code, true),
    }));
  };
  return (
    <form
      id="reveal-player-edit-form"
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        // Not called once the form is gone.
        save.mutate(proPlayerFormOf(draft), {
          onSuccess: (saved) => {
            setDraft(draftOf(saved));
          },
        });
      }}
    >
      <fieldset disabled={disabled}>
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-id"
            className="col-sm-2 col-form-label"
          >
            Id
          </label>
          <div className="col-sm-10">
            <input
              type="text"
              className="form-control"
              id="pro-player-edit-id"
              name="pro-player-id"
              autoComplete="off"
              readOnly
              value={draft.id}
            />
          </div>
        </div>
        <input
          name="pro-player-version"
          className="d-none"
          aria-hidden="true"
          readOnly
          value={draft.version}
        />
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-nickname"
            className="col-sm-2 col-form-label required"
          >
            Tag
          </label>
          <div className="col-sm-10">
            <input
              type="text"
              pattern={SERVER_CONSTANTS.notBlankRegexp}
              maxLength={NAME_MAX_LENGTH}
              className="form-control"
              id="pro-player-edit-nickname"
              name="pro-player-nickname"
              required
              autoComplete="off"
              title="In-game tag/name"
              value={draft.nickname}
              onChange={(event) => {
                const nickname = event.target.value;
                setDraft((current) => ({
                  ...current,
                  nickname,
                }));
              }}
            />
          </div>
        </div>
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-name"
            className="col-sm-2 col-form-label"
          >
            Name
          </label>
          <div className="col-sm-10">
            <input
              type="text"
              maxLength={NAME_MAX_LENGTH}
              className="form-control"
              id="pro-player-edit-name"
              name="pro-player-name"
              autoComplete="off"
              title="Romanized name"
              value={draft.name}
              onChange={(event) => {
                const name = event.target.value;
                setDraft((current) => ({ ...current, name }));
              }}
            />
          </div>
        </div>
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-birthday"
            className="col-sm-2 col-form-label"
          >
            Birthday
          </label>
          <div className="col-sm-10">
            <input
              type="date"
              className="form-control"
              id="pro-player-edit-birthday"
              name="pro-player-birthday"
              autoComplete="off"
              min={birthdays.min}
              max={birthdays.max}
              value={draft.birthday}
              onChange={(event) => {
                const birthday = event.target.value;
                setDraft((current) => ({
                  ...current,
                  birthday,
                }));
              }}
            />
          </div>
        </div>
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-country"
            className="col-sm-2 col-form-label"
          >
            Country
          </label>
          <div className="col-sm-10">
            <div className="d-flex flex-column gap-1">
              <input
                type="search"
                className={classNames(
                  "form-control",
                  draft.country.selected === null && "text-danger",
                )}
                id="pro-player-edit-country"
                name="country-search"
                autoComplete="off"
                title="Country name(US locale)"
                pattern={draft.country.selected === null ? "" : undefined}
                value={draft.country.search}
                onChange={(event) => {
                  const search = event.target.value;
                  setDraft((current) => ({
                    ...current,
                    country: searchSelection(
                      current.country,
                      COUNTRY_OPTIONS,
                      search,
                      true,
                    ),
                  }));
                }}
                onKeyDown={filteredInputKeyDown(
                  draft.country,
                  (down) => {
                    setDraft((current) => ({
                      ...current,
                      country: moveSelection(
                        current.country,
                        COUNTRY_OPTIONS,
                        down,
                        true,
                      ),
                    }));
                  },
                  pickCountry,
                )}
              />
              <FilteredOptions
                id="country-a2-pro-player-edit"
                name="pro-player-country"
                idPrefix="country-a2-pro-player-edit-"
                matches={countryMatches}
                selection={draft.country}
                onPick={pickCountry}
              />
            </div>
          </div>
        </div>
        <div className="form-group row">
          <label
            htmlFor="pro-player-edit-earnings"
            className="col-sm-2 col-form-label"
          >
            Earnings
          </label>
          <div className="col-sm-10">
            <input
              type="number"
              min={SERVER_CONSTANTS.proPlayerEarningsMin}
              max={SERVER_CONSTANTS.proPlayerEarningsMax}
              className="form-control"
              id="pro-player-edit-earnings"
              name="pro-player-earnings"
              autoComplete="off"
              title="USD"
              value={draft.earnings}
              onChange={(event) => {
                const earnings = event.target.value;
                setDraft((current) => ({
                  ...current,
                  earnings,
                }));
              }}
            />
          </div>
        </div>
        <ProPlayerLinks
          links={draft.links}
          onAdd={() => {
            setDraft(withAddedLink);
          }}
          onRemove={(key) => {
            setDraft((current) => withoutLink(current, key));
          }}
          onChange={(key, url) => {
            setDraft((current) => withLinkUrl(current, key, url));
          }}
        />
        <div className="d-flex flex-wrap-gap mb-3 justify-content-center">
          <button
            type="submit"
            className="btn btn-action btn-success"
            disabled={save.isPending}
          >
            Save
          </button>
        </div>
      </fieldset>
      <div className="text-center">
        <LoadingIndicator status={saveStatus} />
      </div>
    </form>
  );
}
