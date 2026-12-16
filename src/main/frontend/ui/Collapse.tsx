import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { classNames } from "./classNames";

// Bootstrap 4 `.collapsing` height transition.
export const COLLAPSE_TRANSITION_MILLIS = 350;

type Phase = "collapsed" | "expanding" | "expanded" | "collapsing";

const PHASE_CLASSES: Readonly<Record<Phase, string>> = {
  collapsed: "collapse",
  expanding: "collapsing",
  expanded: "collapse show",
  collapsing: "collapsing",
};

export interface CollapseProps {
  open: boolean;
  id: string;
  className?: string | undefined;
  /** The element, e.g. a legacy collapsible `section`. */
  as?: "div" | "section";
  children?: ReactNode;
}

// Props for the element that toggles a Collapse. `c-dropdown` arrows read the `collapsed` class.
export function collapseTriggerProps(id: string, open: boolean) {
  return {
    "aria-controls": id,
    "aria-expanded": open,
    className: open ? undefined : "collapsed",
  } as const;
}

// Children stay mounted while collapsed, like legacy collapsible sections.
export function Collapse({
  open,
  id,
  className,
  as: Element = "div",
  children,
}: CollapseProps) {
  const ref = useRef<HTMLElement | null>(null);
  const setRef = useCallback((element: HTMLElement | null) => {
    ref.current = element;
  }, []);
  const [previousOpen, setPreviousOpen] = useState(open);
  const [phase, setPhase] = useState<Phase>(open ? "expanded" : "collapsed");
  const [height, setHeight] = useState<number | undefined>(undefined);
  if (open !== previousOpen) {
    setPreviousOpen(open);
    setPhase(open ? "expanding" : "collapsing");
    setHeight(open ? 0 : undefined);
  }

  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null || (phase !== "expanding" && phase !== "collapsing")) {
      return;
    }
    const expanding = phase === "expanding";
    if (!expanding) {
      // Start from the current height; `auto` can't be transitioned.
      element.style.height = `${String(element.scrollHeight)}px`;
      element.getBoundingClientRect(); // reflow, so the transition starts from this height
    }
    const target = expanding ? element.scrollHeight : 0;
    const frame = requestAnimationFrame(() => {
      setHeight(target);
    });
    const timer = setTimeout(() => {
      setPhase(expanding ? "expanded" : "collapsed");
      setHeight(undefined);
    }, COLLAPSE_TRANSITION_MILLIS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [phase]);

  return (
    <Element
      ref={setRef}
      id={id}
      className={classNames(className, PHASE_CLASSES[phase])}
      style={height === undefined ? undefined : { height }}
    >
      {children}
    </Element>
  );
}
