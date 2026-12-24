import type { ReactNode } from "react";
import { Tooltip } from "./Tooltip";

const HOVER_HINT = "Hover over this column values to get a more detailed view";

/**
 * A column header of hoverable values with a hint tooltip; sc2.css adds the
 * info icon.
 */
export function HintHeader({ children }: { children: ReactNode }) {
  return (
    <Tooltip content={HOVER_HINT}>
      {(triggerProps) => (
        <th {...triggerProps} scope="col" className="hoverable">
          {/* A space after the info icon. */} <span>{children}</span>
        </th>
      )}
    </Tooltip>
  );
}
