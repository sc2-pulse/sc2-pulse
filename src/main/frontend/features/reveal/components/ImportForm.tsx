import { useState } from "react";
import type { RevealController } from "../controller";

// Legacy `#modal-reveal-import-player-form` URL rule.
const ALIGULAC_PROFILE_PATTERN = String.raw`^https?://aligulac.com/players/(\d+)(-.*)?/?$`;

export interface ImportFormProps {
  controller: RevealController;
}

/** Imports a pro player from an Aligulac profile and picks it. */
export function ImportForm({ controller }: ImportFormProps) {
  const [url, setUrl] = useState("");
  return (
    <form
      id="modal-reveal-import-player-form"
      className="form-inline flex-center-wrap-gap"
      onSubmit={(event) => {
        event.preventDefault();
        void controller.importProfile(url);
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
