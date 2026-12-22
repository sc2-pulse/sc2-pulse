import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { classNames } from "./classNames";
import { useFloatingPosition, type Placement } from "./floating";

const CONTAINER_CLASSES = {
  down: { plain: "dropdown", group: "btn-group" },
  up: { plain: "dropup", group: "btn-group dropup" },
} as const;
const PLACEMENTS: Readonly<Record<string, Placement>> = {
  "down-start": "bottom-start",
  "down-end": "bottom-end",
  "up-start": "top-start",
  "up-end": "top-end",
};
// Bootstrap 4 `.dropdown-menu` margin (.125rem).
const MENU_OFFSET_PX = 2;
const ITEM_SELECTOR = ".dropdown-item:not(.disabled):not(:disabled)";

export interface DropdownToggleProps {
  ref: (node: Element | null) => void;
  id: string;
  "aria-haspopup": "true";
  "aria-expanded": boolean;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export interface DropdownProps {
  /** Renders the toggle (a button, or a legacy-styled `span role="button"`). */
  toggle: (toggleProps: DropdownToggleProps) => ReactNode;
  children: ReactNode;
  direction?: keyof typeof CONTAINER_CLASSES;
  align?: "start" | "end";
  /** `btn-group` container instead of `dropdown`/`dropup`. */
  group?: boolean;
  /** Extra menu classes, e.g. "dropdown-menu-lg". */
  menuClassName?: string;
  /** The toggle's id; generated otherwise. */
  toggleId?: string;
}

function items(menu: HTMLElement | null): HTMLElement[] {
  return menu === null
    ? []
    : Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
}

function moveFocus(menu: HTMLElement | null, step: 1 | -1): void {
  const all = items(menu);
  const current = all.findIndex((item) => item === document.activeElement);
  const next =
    current === -1
      ? step === 1
        ? 0
        : all.length - 1
      : Math.min(Math.max(current + step, 0), all.length - 1);
  all[next]?.focus();
}

// Bootstrap 4 closes on clicks outside the menu and on menu clicks except form controls.
function closesMenu(
  target: EventTarget | null,
  container: HTMLElement,
): boolean {
  if (!(target instanceof Element)) return true;
  if (!container.contains(target)) return true;
  if (target.closest(".dropdown-toggle, [aria-haspopup]") !== null)
    return false;
  return target.closest("form, input, textarea, select, label") === null;
}

function useOpenMenuListeners(
  containerRef: RefObject<HTMLDivElement | null>,
  menuRef: RefObject<HTMLDivElement | null>,
  toggleId: string,
  open: boolean,
  close: () => void,
): void {
  const onClose = useEffectEvent(close);
  useEffect(() => {
    const container = containerRef.current;
    if (!open || container === null) return;
    const onClick = (event: MouseEvent) => {
      if (closesMenu(event.target, container)) onClose();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        !(event.target instanceof Node) ||
        !container.contains(event.target)
      ) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        document.getElementById(toggleId)?.focus();
      } else if (
        (event.key === "ArrowDown" || event.key === "ArrowUp") &&
        // The toggle handles its own arrow keys.
        !(event.target instanceof Element && event.target.id === toggleId)
      ) {
        event.preventDefault();
        moveFocus(menuRef.current, event.key === "ArrowDown" ? 1 : -1);
      }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [containerRef, menuRef, toggleId, open]);
}

export function Dropdown({
  toggle,
  children,
  direction = "down",
  align = "start",
  group = false,
  menuClassName,
  toggleId: explicitToggleId,
}: DropdownProps) {
  const generatedToggleId = useId();
  const toggleId = explicitToggleId ?? generatedToggleId;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { setReference, setFloating, floatingStyle, placement } =
    useFloatingPosition({
      open,
      placement: PLACEMENTS[`${direction}-${align}`],
      offsetPx: MENU_OFFSET_PX,
    });
  useOpenMenuListeners(containerRef, menuRef, toggleId, open, () => {
    setOpen(false);
  });

  const onToggleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(!open);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // The menu is the toggle's sibling; it's always rendered, only hidden while closed.
      const menu =
        event.currentTarget.parentElement?.querySelector<HTMLElement>(
          ":scope > .dropdown-menu",
        ) ?? null;
      requestAnimationFrame(() => {
        moveFocus(menu, step);
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className={classNames(
        CONTAINER_CLASSES[direction][group ? "group" : "plain"],
        open && "show",
      )}
    >
      {toggle({
        ref: setReference,
        id: toggleId,
        "aria-haspopup": "true",
        "aria-expanded": open,
        onClick: () => {
          setOpen(!open);
        },
        onKeyDown: onToggleKeyDown,
      })}
      <div
        ref={(node) => {
          menuRef.current = node;
          setFloating(node);
        }}
        className={classNames(
          "dropdown-menu",
          align === "end" && "dropdown-menu-right",
          menuClassName,
          open && "show",
        )}
        role="group"
        aria-labelledby={toggleId}
        {...(open
          ? {
              "x-placement": placement,
              // Popper v1 (Bootstrap 4) composited menus; it changes text rendering.
              style: { ...floatingStyle, willChange: "transform" },
            }
          : {})}
      >
        {children}
      </div>
    </div>
  );
}

export interface DropdownItemProps {
  children: ReactNode;
  id?: string;
  className?: string;
  /** Renders a link; otherwise a button. */
  href?: string;
  target?: "_blank";
  onSelect?: () => void;
  /** Bootstrap `.disabled`; keyboard navigation skips it. A disabled link is a disabled button. */
  disabled?: boolean;
}

export function DropdownItem({
  children,
  id,
  className,
  href,
  target,
  onSelect,
  disabled = false,
}: DropdownItemProps) {
  const itemClassName = classNames(
    "dropdown-item",
    className,
    disabled && "disabled",
  );
  return href === undefined || disabled ? (
    <button
      type="button"
      id={id}
      className={itemClassName}
      disabled={disabled}
      onClick={onSelect}
    >
      {children}
    </button>
  ) : (
    <a
      id={id}
      className={itemClassName}
      href={href}
      onClick={onSelect}
      {...(target === undefined ? {} : { target, rel: "noopener" })}
    >
      {children}
    </a>
  );
}
