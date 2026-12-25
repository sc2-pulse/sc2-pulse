import { useEffect, useId, useLayoutEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { classNames } from "./classNames";
import { useFloatingPosition, type Placement, type Side } from "./floating";
import { useFadeTransition } from "./useFadeTransition";
import { useHoverTrigger, type HoverTriggerHandlers } from "./useHoverTrigger";
import { useIsClient } from "./useIsClient";

const FLOATING_FADE_MILLIS = 150;

export interface FloatingTriggerProps extends HoverTriggerHandlers {
  ref: (node: Element | null) => void;
  "aria-describedby"?: string;
}

interface TriggerElement {
  readonly get: () => Element | null;
  readonly set: (node: Element | null) => void;
}

// Not a state: attaching the element would render every trigger twice.
function createTriggerElement(): TriggerElement {
  let element: Element | null = null;
  return {
    get: () => element,
    set: (node) => {
      element = node;
    },
  };
}

interface FloatingBoxProps {
  /** The Bootstrap component's class. */
  className: "tooltip" | "popover";
  sideClassNames: Readonly<Record<Side, string>>;
  /** Everything after the arrow. */
  content: ReactNode;
  placement?: Placement | undefined;
  offsetPx?: number | undefined;
  style?: CSSProperties | undefined;
}

export interface HoverFloatingProps extends FloatingBoxProps {
  children: (triggerProps: FloatingTriggerProps) => ReactNode;
  /** Controlled visibility; hover and focus are ignored when set. */
  open?: boolean | undefined;
}

/**
 * A trigger and its Bootstrap 4 tooltip or popover, shown on hover and focus.
 * Tables have hundreds of them: everything but the trigger's events mounts only
 * while it's open.
 */
export function HoverFloating({
  children,
  open: controlledOpen,
  ...box
}: HoverFloatingProps) {
  const id = useId();
  const [trigger] = useState(createTriggerElement);
  const hover = useHoverTrigger();
  const open = controlledOpen ?? hover.visible;
  // Open, or still fading out.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  return (
    <>
      {children({
        ref: trigger.set,
        ...hover.handlers,
        ...(mounted ? { "aria-describedby": id } : {}),
      })}
      {mounted && (
        <FloatingBox
          {...box}
          id={id}
          trigger={trigger}
          open={open}
          onHidden={() => {
            setMounted(false);
          }}
        />
      )}
    </>
  );
}

function FloatingBox({
  className,
  sideClassNames,
  content,
  placement,
  offsetPx,
  style,
  id,
  trigger,
  open,
  onHidden,
}: FloatingBoxProps & {
  id: string;
  trigger: TriggerElement;
  open: boolean;
  /** Called once it has faded out. */
  onHidden: () => void;
}) {
  const isClient = useIsClient();
  const { mounted, shown } = useFadeTransition(
    open,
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
    ...(offsetPx === undefined ? {} : { offsetPx }),
    withArrow: true,
  });
  useLayoutEffect(() => {
    setReference(trigger.get());
  }, [setReference, trigger]);
  useEffect(() => {
    if (!mounted) onHidden();
  }, [mounted, onHidden]);

  if (!mounted || !isClient) return null;
  return createPortal(
    <div
      ref={setFloating}
      id={id}
      className={classNames(
        className,
        "fade",
        sideClassNames[side],
        shown && "show",
      )}
      role="tooltip"
      x-placement={finalPlacement}
      style={{ ...floatingStyle, ...style }}
    >
      <div ref={setArrow} className="arrow" style={arrowStyle} />
      {content}
    </div>,
    document.body,
  );
}
