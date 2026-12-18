import { useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { currentIsoDateString } from "../../../core/time/clock";
import { Collapse, collapseTriggerProps } from "../../../ui/Collapse";
import { classNames } from "../../../ui/classNames";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import type { RevealController } from "../controller";
import {
  birthdayRange,
  COUNTRY_OPTIONS,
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
} from "../selection";
import { FilteredOptions, filteredInputKeyDown } from "./FilteredOptions";
import { ProPlayerLinks } from "./ProPlayerLinks";
import { useRevealState } from "./useRevealState";

const COLLAPSE_ID = "reveal-player-edit";
const NAME_MAX_LENGTH = SERVER_CONSTANTS.proPlayerNameLengthMax;

export interface ProPlayerEditorProps {
  controller: RevealController;
}

/**
 * The pro player form (legacy `#reveal-player-edit-form`): Edit fills it with
 * the picked player, New empties it; Save creates or edits the player.
 */
export function ProPlayerEditor({ controller }: ProPlayerEditorProps) {
  const { editor } = useRevealState(controller);
  const { draft } = editor;
  // Today (UTC) on first render, like the legacy page's server-rendered range.
  const [birthdays] = useState(() => birthdayRange(currentIsoDateString()));
  const countryMatches = matchingOptions(
    COUNTRY_OPTIONS,
    draft.country.search,
    true,
  );
  const pickCountry = (code: string) => {
    controller.updateDraft((current) => ({
      ...current,
      country: pickSelection(COUNTRY_OPTIONS, code, true),
    }));
  };
  const trigger = collapseTriggerProps(COLLAPSE_ID, editor.open);
  return (
    <section>
      <div className="d-flex flex-wrap-gap mb-4">
        <button
          id="pro-player-edit"
          type="button"
          className="btn btn-primary"
          onClick={() => {
            void controller.editPlayer();
          }}
        >
          Edit
        </button>
        <button
          id="pro-player-new"
          type="button"
          className="btn btn-success"
          onClick={controller.newPlayer}
        >
          New
        </button>
        <div className="flex-grow-1"></div>
        <button
          type="button"
          aria-label="Pro player form"
          aria-controls={trigger["aria-controls"]}
          aria-expanded={trigger["aria-expanded"]}
          className={classNames(
            "btn btn-secondary c-dropdown empty",
            trigger.className,
          )}
          onClick={controller.toggleEditor}
        />
      </div>
      <Collapse id={COLLAPSE_ID} open={editor.open}>
        <form
          id="reveal-player-edit-form"
          method="post"
          onSubmit={(event) => {
            event.preventDefault();
            void controller.savePlayer(proPlayerFormOf(draft));
          }}
        >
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
                  controller.updateDraft((current) => ({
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
                  controller.updateDraft((current) => ({ ...current, name }));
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
                  controller.updateDraft((current) => ({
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
                    controller.updateDraft((current) => ({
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
                      controller.updateDraft((current) => ({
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
                  controller.updateDraft((current) => ({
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
              controller.updateDraft(withAddedLink);
            }}
            onRemove={(key) => {
              controller.updateDraft((current) => withoutLink(current, key));
            }}
            onChange={(key, url) => {
              controller.updateDraft((current) =>
                withLinkUrl(current, key, url),
              );
            }}
          />
          <div className="d-flex flex-wrap-gap mb-3 justify-content-center">
            <button type="submit" className="btn btn-action btn-success">
              Save
            </button>
          </div>
        </form>
      </Collapse>
      <div className="text-center">
        <LoadingIndicator status={editor.status} />
      </div>
    </section>
  );
}
