import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { classNames } from "./classNames";
import { useFloatingPosition, type Placement, type Side } from "./floating";
import { useFadeTransition } from "./useFadeTransition";
import { useHoverTrigger, type HoverTriggerHandlers } from "./useHoverTrigger";
import { useIsClient } from "./useIsClient";

const SIDE_CLASSES: Readonly<Record<Side, string>> = {
  top: "bs-tooltip-top",
  right: "bs-tooltip-right",
  bottom: "bs-tooltip-bottom",
  left: "bs-tooltip-left",
};
export const FLOATING_FADE_MILLIS = 150;

export interface FloatingTriggerProps extends HoverTriggerHandlers {
  ref: (node: Element | null) => void;
  "aria-describedby"?: string;
}

export interface TooltipProps {
  content: ReactNode;
  children: (triggerProps: FloatingTriggerProps) => ReactNode;
  /** Controlled visibility (e.g. "Copied!" feedback); hover and focus are ignored when set. */
  open?: boolean;
  placement?: Placement;
}

// Bootstrap 4 tooltip (legacy: hover trigger, "auto" placement, appended to body).
export function Tooltip({ content, children, open, placement }: TooltipProps) {
  const id = useId();
  const isClient = useIsClient();
  const hover = useHoverTrigger();
  const { mounted, shown } = useFadeTransition(
    open ?? hover.visible,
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
  } = useFloatingPosition({ open: mounted, placement, withArrow: true });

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
              "tooltip fade",
              SIDE_CLASSES[side],
              shown && "show",
            )}
            role="tooltip"
            x-placement={finalPlacement}
            style={floatingStyle}
          >
            <div ref={setArrow} className="arrow" style={arrowStyle} />
            <div className="tooltip-inner">{content}</div>
          </div>,
          document.body,
        )}
    </>
  );
}
