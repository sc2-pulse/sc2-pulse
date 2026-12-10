import {
  arrow,
  autoPlacement,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
  type Placement,
  type Side,
} from "@floating-ui/react-dom";
import { useState, type CSSProperties } from "react";

export type { Placement, Side };

// Bootstrap 4 placed tooltips, popovers and dropdowns with Popper v1, which included CSS
// margins in its sizes; Floating UI doesn't, so margins are replaced by offsets.
export interface FloatingOptions {
  open: boolean;
  /** Undefined: Popper's "auto", the side with the most space. */
  placement?: Placement | undefined;
  offsetPx?: number;
  withArrow?: boolean;
  /** Floating element as wide as the reference (select dropdowns). */
  matchReferenceWidth?: boolean;
}

export interface FloatingPosition {
  setReference: (node: Element | null) => void;
  setFloating: (node: HTMLElement | null) => void;
  setArrow: (node: HTMLDivElement | null) => void;
  floatingStyle: CSSProperties;
  arrowStyle: CSSProperties;
  placement: Placement;
  side: Side;
}

export function useFloatingPosition({
  open,
  placement,
  offsetPx = 0,
  withArrow = false,
  matchReferenceWidth = false,
}: FloatingOptions): FloatingPosition {
  const [arrowElement, setArrow] = useState<HTMLDivElement | null>(null);
  const { refs, floatingStyles, middlewareData, ...position } = useFloating({
    open,
    ...(placement === undefined ? {} : { placement }),
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(offsetPx),
      placement === undefined ? autoPlacement() : flip(),
      shift({ padding: 4 }),
      ...(withArrow ? [arrow({ element: arrowElement, padding: 4 })] : []),
      ...(matchReferenceWidth
        ? [
            size({
              apply({ rects, elements }) {
                elements.floating.style.width = `${String(rects.reference.width)}px`;
              },
            }),
          ]
        : []),
    ],
  });
  const side = position.placement.split("-")[0] as Side;
  const arrowData = middlewareData.arrow;
  const arrowStyle: CSSProperties =
    arrowData === undefined
      ? {}
      : side === "top" || side === "bottom"
        ? { left: arrowData.x }
        : { top: arrowData.y };
  return {
    setReference: refs.setReference,
    setFloating: refs.setFloating,
    setArrow,
    floatingStyle: { ...floatingStyles, margin: 0 },
    arrowStyle,
    placement: position.placement,
    side,
  };
}
