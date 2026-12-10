import type { PaginationButton } from "../core/domain/pagination";
import { classNames } from "./classNames";

export interface PaginationProps {
  buttons: readonly PaginationButton[];
  /** Accessible name, e.g. "Ladder navigation top". */
  label: string;
  /** Extra list classes, e.g. "pagination-ladder". */
  className?: string;
  /** Hash of the element to scroll to after navigating (legacy `data-pagination-anchor`). */
  anchor: string;
  onNavigate: (button: PaginationButton) => void;
}

// Legacy cursor pagination (First, <, >, Last). Keeps `data-page-count` and
// `data-page-number`: GeneralSeleniumIT selects buttons by them.
export function Pagination({
  buttons,
  label,
  className,
  anchor,
  onNavigate,
}: PaginationProps) {
  return (
    <nav className="pagination-container" aria-label={label}>
      <ul
        className={classNames(
          "pagination justify-content-center flex-wrap",
          className,
        )}
      >
        {buttons.map((button) => (
          <li
            key={button.label}
            className={classNames(
              "page-item",
              button.enabled ? "enabled" : "disabled",
            )}
          >
            <a
              className="page-link"
              href={anchor}
              data-page-count={button.count}
              data-page-number={button.pageNumber}
              {...(button.enabled
                ? {}
                : { "aria-disabled": true, tabIndex: -1 })}
              onClick={(event) => {
                event.preventDefault();
                if (button.enabled) onNavigate(button);
              }}
            >
              {button.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
