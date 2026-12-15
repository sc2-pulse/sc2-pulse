import type { ReactNode } from "react";
import { Tooltip } from "./Tooltip";

const HOVER_HINT = "Hover over this column values to get a more detailed view";

/**
 * A column header of hoverable values (legacy `th.hoverable` with the hover
 * hint tooltip; sc2.css adds the info icon).
 */
export function HintHeader({ children }: { children: ReactNode }) {
  return (
    <Tooltip content={HOVER_HINT}>
      {(triggerProps) => (
        <th {...triggerProps} scope="col" className="hoverable">
          {/* The space after the info icon, like the legacy markup. */}{" "}
          <span>{children}</span>
        </th>
      )}
    </Tooltip>
  );
}
