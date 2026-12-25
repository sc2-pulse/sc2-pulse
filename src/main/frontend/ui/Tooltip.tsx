import type { ReactNode } from "react";
import type { Placement, Side } from "./floating";
import { HoverFloating, type FloatingTriggerProps } from "./HoverFloating";

const SIDE_CLASSES: Readonly<Record<Side, string>> = {
  top: "bs-tooltip-top",
  right: "bs-tooltip-right",
  bottom: "bs-tooltip-bottom",
  left: "bs-tooltip-left",
};

export interface TooltipProps {
  content: ReactNode;
  children: (triggerProps: FloatingTriggerProps) => ReactNode;
  /** Controlled visibility (e.g. "Copied!" feedback); hover and focus are ignored when set. */
  open?: boolean;
  placement?: Placement;
}

// Bootstrap 4 tooltip: hover trigger, "auto" placement, appended to body.
export function Tooltip({ content, children, open, placement }: TooltipProps) {
  return (
    <HoverFloating
      className="tooltip"
      sideClassNames={SIDE_CLASSES}
      content={<div className="tooltip-inner">{content}</div>}
      open={open}
      placement={placement}
    >
      {children}
    </HoverFloating>
  );
}
