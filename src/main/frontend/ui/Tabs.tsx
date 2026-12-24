import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { classNames } from "./classNames";
import { ErrorBoundary, ErrorResetScope } from "./ErrorBoundary";
import { isPlainLeftClick } from "./links";

export interface TabNavItem {
  /** Pane id; the tab link's id is `<id>-tab`. */
  id: string;
  label: ReactNode;
  /**
   * The tab's URL, for route tabs: a real link (new tab, crawlers). Without it
   * the link is the `#<id>` hash.
   */
  href?: string;
  /**
   * The URL with values of the moment (today's date). It replaces `href` once
   * the user points at the link: a click, a copied link and a new browser tab
   * get it, crawlers get the stable `href`.
   */
  currentHref?: (() => string) | undefined;
}

export interface TabPane {
  id: string;
  content: ReactNode;
  /** Extra pane classes, e.g. a loading container. */
  className?: string | undefined;
  /**
   * Renders before the pane is first shown: hidden height-linked panes
   * (`c-height-linked`) are measured by their siblings.
   */
  eager?: boolean | undefined;
  /** Accessible name of a pane without a tab link, which names it otherwise. */
  paneLabel?: string | undefined;
}

export interface TabItem extends TabNavItem, TabPane {}

export interface TabNavProps {
  items: readonly TabNavItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  navId?: string | undefined;
  /** Extra nav classes, e.g. "nav-fill mb-3 justify-content-center". */
  navClassName?: string | undefined;
  /** Accessible name of the tab list when no visible heading names it. */
  label?: string | undefined;
}

export interface TabPanesProps {
  panes: readonly TabPane[];
  /** null: no pane is shown, e.g. under an overlay route. */
  activeId: string | null;
  contentId?: string | undefined;
  /** Extra content classes, e.g. "tab-content-main". */
  className?: string | undefined;
}

export interface TabsProps
  extends Omit<TabNavProps, "items">, Omit<TabPanesProps, "panes"> {
  items: readonly TabItem[];
  activeId: string;
}

const NEXT_TAB_KEYS: Readonly<
  Record<string, (index: number, count: number) => number>
> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

export const tabLinkId = (paneId: string) => `${paneId}-tab`;

/**
 * Bootstrap 4 pill tab links; arrow keys follow the WAI-ARIA tabs pattern.
 * A modified click (new tab or window) follows the link instead.
 */
export function TabNav({
  items,
  activeId,
  onSelect,
  navId,
  navClassName,
  label,
}: TabNavProps) {
  const navRef = useRef<HTMLUListElement>(null);
  const [pointed, setPointed] = useState<{ id: string; href: string } | null>(
    null,
  );

  // Hover, touch or keyboard focus: before any use of the link.
  const point = ({ id, currentHref }: TabNavItem) => {
    if (currentHref !== undefined) setPointed({ id, href: currentHref() });
  };
  const select = (event: MouseEvent, id: string) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    if (id !== activeId) onSelect(id);
  };
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const next = NEXT_TAB_KEYS[event.key]?.(index, items.length);
    const item = next === undefined ? undefined : items[next];
    if (item === undefined) return;
    event.preventDefault();
    navRef.current
      ?.querySelector<HTMLElement>(`#${CSS.escape(tabLinkId(item.id))}`)
      ?.focus();
    if (item.id !== activeId) onSelect(item.id);
  };
  // Without an active tab the first one is reachable by keyboard.
  const focusableId = activeId ?? items[0]?.id;

  return (
    <ul
      ref={navRef}
      id={navId}
      className={classNames("nav nav-pills", navClassName)}
      role="tablist"
      aria-label={label}
    >
      {items.map((item, index) => {
        const active = item.id === activeId;
        const href = pointed?.id === item.id ? pointed.href : item.href;
        return (
          <li key={item.id} className="nav-item" role="presentation">
            <a
              id={tabLinkId(item.id)}
              className={classNames("nav-link", active && "active")}
              href={href ?? `#${item.id}`}
              role="tab"
              aria-controls={item.id}
              aria-selected={active}
              tabIndex={item.id === focusableId ? 0 : -1}
              onPointerEnter={() => {
                point(item);
              }}
              onPointerDown={() => {
                point(item);
              }}
              onFocus={() => {
                point(item);
              }}
              onClick={(event) => {
                select(event, item.id);
              }}
              onKeyDown={(event) => {
                onKeyDown(event, index);
              }}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Bootstrap 4 tab panes. Panes mount on first activation (or at once, `eager`)
 * and stay mounted: form drafts, results and charts survive tab switches. A
 * pane that fails to render shows the error mark, the others stay usable.
 */
export function TabPanes({
  panes,
  activeId,
  contentId,
  className,
}: TabPanesProps) {
  const [visited, setVisited] = useState<ReadonlySet<string>>(
    () => new Set(activeId === null ? [] : [activeId]),
  );
  if (activeId !== null && !visited.has(activeId))
    setVisited(new Set([...visited, activeId]));

  return (
    <div id={contentId} className={classNames("tab-content", className)}>
      {panes.map((pane) => {
        const active = pane.id === activeId;
        return (
          <section
            key={pane.id}
            id={pane.id}
            className={classNames(
              pane.className,
              "tab-pane fade",
              active && "show active",
            )}
            role="tabpanel"
            aria-label={pane.paneLabel}
            aria-labelledby={
              pane.paneLabel === undefined ? tabLinkId(pane.id) : undefined
            }
          >
            {(pane.eager === true || visited.has(pane.id)) && (
              <ErrorResetScope shown={active}>
                <ErrorBoundary>{pane.content}</ErrorBoundary>
              </ErrorResetScope>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** {@link TabNav} followed by its {@link TabPanes}. */
export function Tabs({
  items,
  activeId,
  onSelect,
  navId,
  navClassName,
  label,
  contentId,
  className,
}: TabsProps) {
  return (
    <>
      <nav aria-label={label}>
        <TabNav
          items={items}
          activeId={activeId}
          onSelect={onSelect}
          navId={navId}
          navClassName={navClassName}
          label={label}
        />
      </nav>
      <TabPanes
        panes={items}
        activeId={activeId}
        contentId={contentId}
        className={className}
      />
    </>
  );
}
