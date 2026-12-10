import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { classNames } from "./classNames";

export interface TabItem {
  /** Pane id; also the URL hash of the tab, so keep legacy ids. */
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export interface TabsProps {
  items: readonly TabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  navId?: string;
  /** Extra nav classes, e.g. "nav-fill mb-3 justify-content-center". */
  navClassName?: string;
  contentId?: string;
  /** Accessible name of the tab list when no visible heading names it. */
  label?: string;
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

// Bootstrap 4 pill tabs. Panes mount on first activation and stay mounted, like the legacy
// panes whose content was rendered once; arrow keys follow the WAI-ARIA tabs pattern.
export function Tabs({
  items,
  activeId,
  onSelect,
  navId,
  navClassName,
  contentId,
  label,
}: TabsProps) {
  const [visited, setVisited] = useState<ReadonlySet<string>>(
    () => new Set([activeId]),
  );
  if (!visited.has(activeId)) setVisited(new Set([...visited, activeId]));
  const navRef = useRef<HTMLUListElement>(null);

  const select = (event: MouseEvent, id: string) => {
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

  return (
    <>
      <nav>
        <ul
          ref={navRef}
          id={navId}
          className={classNames("nav nav-pills", navClassName)}
          role="tablist"
          aria-label={label}
        >
          {items.map((item, index) => {
            const active = item.id === activeId;
            return (
              <li key={item.id} className="nav-item">
                <a
                  id={tabLinkId(item.id)}
                  className={classNames("nav-link", active && "active")}
                  href={`#${item.id}`}
                  role="tab"
                  aria-controls={item.id}
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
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
      </nav>
      <div id={contentId} className="tab-content">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <section
              key={item.id}
              id={item.id}
              className={classNames("tab-pane fade", active && "show active")}
              role="tabpanel"
              aria-labelledby={tabLinkId(item.id)}
            >
              {visited.has(item.id) && item.content}
            </section>
          );
        })}
      </div>
    </>
  );
}
