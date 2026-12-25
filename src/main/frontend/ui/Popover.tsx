import type { ReactNode } from "react";
import type { Placement, Side } from "./floating";
import { HoverFloating, type FloatingTriggerProps } from "./HoverFloating";

const SIDE_CLASSES: Readonly<Record<Side, string>> = {
  top: "bs-popover-top",
  right: "bs-popover-right",
  bottom: "bs-popover-bottom",
  left: "bs-popover-left",
};
// Bootstrap 4 `.bs-popover-*` margin (.5rem).
const POPOVER_OFFSET_PX = 8;
// Bootstrap's Popper sets it: a layer of its own (text antialiasing).
const POPOVER_STYLE = { willChange: "transform" } as const;

export interface PopoverProps {
  title?: ReactNode;
  content: ReactNode;
  children: (triggerProps: FloatingTriggerProps) => ReactNode;
  placement?: Placement;
}

// Bootstrap 4 popover: hover-triggered with "auto" placement and rich content
// (rank and games tables, report voters).
export function Popover({ title, content, children, placement }: PopoverProps) {
  return (
    <HoverFloating
      className="popover"
      sideClassNames={SIDE_CLASSES}
      content={
        <>
          {title !== undefined && <h3 className="popover-header">{title}</h3>}
          <div className="popover-body">{content}</div>
        </>
      }
      offsetPx={POPOVER_OFFSET_PX}
      style={POPOVER_STYLE}
      placement={placement}
    >
      {children}
    </HoverFloating>
  );
}
