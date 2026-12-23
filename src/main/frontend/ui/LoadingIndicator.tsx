import type { Ref } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import { Tooltip } from "./Tooltip";

export interface LoadingIndicatorProps {
  status: LoadingStatus;
  /** Infinite scroll observes the indicator (legacy `indicator-loading-scroll-infinite`). */
  ref?: Ref<HTMLDivElement>;
}

// Legacy `fragments/section :: loading-indicator`: a spinner while loading, a red cross on
// error, nothing otherwise.
export function LoadingIndicator({ status, ref }: LoadingIndicatorProps) {
  return (
    <div
      ref={ref}
      className="container-indicator-loading-default indicator-loading-scroll-infinite text-center"
    >
      {status === LOADING_STATUS.IN_PROGRESS && (
        <Tooltip content="Loading...">
          {(triggerProps) => (
            <span
              {...triggerProps}
              className="indicator-loading loading-in-progress text-primary spinner-border dimension-1 align-self-center align-middle mt-3 mb-3"
              role="status"
              aria-label="Loading..."
            />
          )}
        </Tooltip>
      )}
      {status === LOADING_STATUS.ERROR && (
        <Tooltip content="Failed to load data">
          {(triggerProps) => (
            <span
              {...triggerProps}
              className="indicator-loading loading-error text-danger font-weight-bold align-self-center align-middle rem-2 mt-3 mb-3"
              role="status"
              aria-label="Failed to load data"
            >
              ×
            </span>
          )}
        </Tooltip>
      )}
    </div>
  );
}

/**
 * The indicator over the data after it, which is still shown while other data
 * loads and doesn't move. Needs a `position-relative` container.
 */
export function FloatingLoadingIndicator({
  status,
}: Pick<LoadingIndicatorProps, "status">) {
  return (
    // Positioned data after it would cover it.
    <div className="position-absolute w-100" style={{ zIndex: 1 }}>
      <LoadingIndicator status={status} />
    </div>
  );
}
