import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import type { LinkDraft } from "../editor";

// Legacy `link-url` title: the editable link services.
const LINK_TITLE = SERVER_CONSTANTS.proPlayerEditAllowedLinkNames.join(", ");

export interface ProPlayerLinksProps {
  links: readonly LinkDraft[];
  onAdd: () => void;
  onRemove: (key: number) => void;
  onChange: (key: number, url: string) => void;
}

/** The pro player form's link inputs (legacy cloned `link-url` rows). */
export function ProPlayerLinks({
  links,
  onAdd,
  onRemove,
  onChange,
}: ProPlayerLinksProps) {
  return (
    <section className="mb-3">
      <h3>Links</h3>
      <div
        id="pro-player-link-input-container"
        className="d-flex flex-wrap-gap-1-5 mb-4"
      >
        {links.map(({ key, url }) => (
          <div key={key} className="d-flex gap-1 align-items-center w-100">
            <input
              type="url"
              maxLength={SERVER_CONSTANTS.socialMediaLinkUrlMaxLength}
              title={LINK_TITLE}
              pattern={SERVER_CONSTANTS.proPlayerEditLinkRegexp}
              className="form-control flex-grow-1"
              name="link-url"
              autoComplete="off"
              aria-label="Link"
              value={url}
              onChange={(event) => {
                onChange(key, event.target.value);
              }}
            />
            <button
              type="button"
              className="btn btn-outline-danger icofont-cross"
              title="Remove"
              aria-label="Remove"
              onClick={() => {
                onRemove(key);
              }}
            />
          </div>
        ))}
      </div>
      <div className="text-left">
        <button
          type="button"
          className="btn btn-outline-success icofont-plus"
          title="Add"
          aria-label="Add"
          onClick={onAdd}
        />
      </div>
    </section>
  );
}
