import { useState } from "react";
import { importProPlayer, type ProPlayer } from "../../../core/queries/reveal";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { useRequestMutation } from "../../../ui/useRequestMutation";

// Legacy `#modal-reveal-import-player-form` URL rule.
const ALIGULAC_PROFILE_PATTERN = String.raw`^https?://aligulac.com/players/(\d+)(-.*)?/?$`;

export interface ImportFormProps {
  runRequest: RunRequest;
  onImported: (player: ProPlayer) => Promise<void>;
}

/** Imports a pro player from an Aligulac profile and picks it. */
export function ImportForm({ runRequest, onImported }: ImportFormProps) {
  const [url, setUrl] = useState("");
  const client = useApiClient();
  const importPlayer = useRequestMutation(runRequest, {
    mutationFn: (profileUrl: string) => importProPlayer(client, profileUrl),
    onSuccess: (player) => onImported(player),
  });
  return (
    <form
      id="modal-reveal-import-player-form"
      className="form-inline flex-center-wrap-gap"
      onSubmit={(event) => {
        event.preventDefault();
        void importPlayer.run(url);
      }}
    >
      <input
        className="form-control flex-grow-1 flex-basis-content"
        type="text"
        name="url"
        pattern={ALIGULAC_PROFILE_PATTERN}
        required
        title="http://aligulac.com/players/id(-name/)(optional)"
        placeholder="Aligulac profile URL"
        autoComplete="off"
        aria-label="Aligulac profile URL"
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
        }}
      />
      <button
        type="submit"
        form="modal-reveal-import-player-form"
        className="btn btn-info"
      >
        Import
      </button>
    </form>
  );
}
