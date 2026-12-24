import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import { proPlayerQuery } from "../../../core/queries/characters";
import { SYSTEM_CLOCK } from "../../../core/time/clock";
import { useApiClient } from "../../../ui/api";
import { Collapse, collapseTriggerProps } from "../../../ui/Collapse";
import { classNames } from "../../../ui/classNames";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { queryReloadStatus } from "../../../ui/queryStatus";
import type { ProPlayer } from "../../../core/queries/reveal";
import type { FilteredSelection } from "../selection";
import { ProPlayerEditForm } from "./ProPlayerEditForm";

const COLLAPSE_ID = "reveal-player-edit";

export interface ProPlayerEditorProps {
  /** The picked player, null if none is. */
  proPlayerId: number | null;
  /** The player search. */
  searched: FilteredSelection<number>;
  /** Picks the saved player if the search is still the one of the save. */
  onSaved: (
    player: ProPlayer,
    searched: FilteredSelection<number>,
  ) => Promise<void>;
  showError: (error: unknown) => void;
}

/** What the last Edit or New opened. */
interface OpenedForm {
  readonly id: number;
  /** Null for a new player. */
  readonly proPlayerId: number | null;
  /** Epoch millis. */
  readonly openedAt: number;
}

/**
 * Creates and edits pro players: Edit loads the picked player into the form,
 * New empties it.
 */
export function ProPlayerEditor({
  proPlayerId,
  searched,
  onSaved,
  showError,
}: ProPlayerEditorProps) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<OpenedForm>({
    id: 0,
    proPlayerId: null,
    openedAt: 0,
  });
  /** "loaded": opens once the player is loaded. */
  const [open, setOpen] = useState<boolean | "loaded">(false);
  const isNew = form.proPlayerId === null;
  const query = useQuery({
    ...proPlayerQuery(client, form.proPlayerId ?? 0),
    enabled: !isNew,
  });
  // Saving an older version fails, so older cached data isn't shown.
  const player =
    query.dataUpdatedAt >= form.openedAt ? (query.data ?? null) : null;
  const isReady = isNew || player !== null;
  const isOpen = open === "loaded" ? isReady : open;
  let status: LoadingStatus = LOADING_STATUS.NONE;
  if (!isReady)
    status =
      query.isSuccess && !query.isFetching
        ? LOADING_STATUS.ERROR // not found
        : queryReloadStatus(query);

  const openForm = (editedId: number | null) => {
    setForm({
      id: form.id + 1,
      proPlayerId: editedId,
      openedAt: SYSTEM_CLOCK.now(),
    });
    setOpen(isOpen || editedId === null ? true : "loaded");
  };
  const edit = () => {
    // Loads the player again if it's the shown one.
    if (proPlayerId !== null)
      void queryClient.invalidateQueries({
        queryKey: proPlayerQuery(client, proPlayerId).queryKey,
      });
    openForm(proPlayerId);
  };
  const trigger = collapseTriggerProps(COLLAPSE_ID, isOpen);
  return (
    <section>
      <div className="d-flex flex-wrap-gap mb-4">
        <button
          id="pro-player-edit"
          type="button"
          className="btn btn-primary"
          onClick={edit}
        >
          Edit
        </button>
        <button
          id="pro-player-new"
          type="button"
          className="btn btn-success"
          onClick={() => {
            openForm(null);
          }}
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
          onClick={() => {
            setOpen(!isOpen);
          }}
        />
      </div>
      <Collapse id={COLLAPSE_ID} open={isOpen}>
        <ProPlayerEditForm
          key={`${String(form.id)} ${String(isReady)}`}
          searched={searched}
          onSaved={onSaved}
          player={player}
          disabled={!isReady}
          showError={showError}
        />
      </Collapse>
      <div className="text-center">
        <LoadingIndicator status={status} />
      </div>
    </section>
  );
}
