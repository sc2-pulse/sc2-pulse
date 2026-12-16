import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { classNames } from "./classNames";
import { useFloatingPosition, type Placement, type Side } from "./floating";
import { FLOATING_FADE_MILLIS, type FloatingTriggerProps } from "./Tooltip";
import { useFadeTransition } from "./useFadeTransition";
import { useHoverTrigger } from "./useHoverTrigger";
import { useIsClient } from "./useIsClient";

const SIDE_CLASSES: Readonly<Record<Side, string>> = {
  top: "bs-popover-top",
  right: "bs-popover-right",
  bottom: "bs-popover-bottom",
  left: "bs-popover-left",
};
// Bootstrap 4 `.bs-popover-*` margin (.5rem).
const POPOVER_OFFSET_PX = 8;

export interface PopoverProps {
  title?: ReactNode;
  content: ReactNode;
  children: (triggerProps: FloatingTriggerProps) => ReactNode;
  placement?: Placement;
}

// Bootstrap 4 popover; legacy popovers are hover-triggered with "auto" placement and rich
// content (rank and games tables, report voters).
export function Popover({ title, content, children, placement }: PopoverProps) {
  const id = useId();
  const isClient = useIsClient();
  const hover = useHoverTrigger();
  const { mounted, shown } = useFadeTransition(
    hover.visible,
    true,
    FLOATING_FADE_MILLIS,
  );
  const {
    setReference,
    setFloating,
    setArrow,
    floatingStyle,
    arrowStyle,
    placement: finalPlacement,
    side,
  } = useFloatingPosition({
    open: mounted,
    placement,
    offsetPx: POPOVER_OFFSET_PX,
    withArrow: true,
  });

  return (
    <>
      {children({
        ref: setReference,
        ...hover.handlers,
        ...(mounted ? { "aria-describedby": id } : {}),
      })}
      {mounted &&
        isClient &&
        createPortal(
          <div
            ref={setFloating}
            id={id}
            className={classNames(
              "popover fade",
              SIDE_CLASSES[side],
              shown && "show",
            )}
            role="tooltip"
            x-placement={finalPlacement}
            // Bootstrap's Popper sets it: a layer of its own (text antialiasing).
            style={{ ...floatingStyle, willChange: "transform" }}
          >
            <div ref={setArrow} className="arrow" style={arrowStyle} />
            {title !== undefined && <h3 className="popover-header">{title}</h3>}
            <div className="popover-body">{content}</div>
          </div>,
          document.body,
        )}
    </>
  );
}
