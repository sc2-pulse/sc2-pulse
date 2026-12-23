// In-app navigation for features and ui. Hrefs are full paths (context path
// included) built by the features' URL writers; the app provides the router
// behind {@link NavigatorProvider}.

import {
  createContext,
  useContext,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

export interface NavigateOptions {
  /** Replace the current history entry instead of pushing one. */
  readonly replace?: boolean | undefined;
  /**
   * A submitted form's URL: it replaces the entry if it's the current one, its
   * result scrolls into view in any case.
   */
  readonly submitted?: boolean | undefined;
  /** False keeps the scroll position, e.g. a tab's link. */
  readonly scroll?: boolean | undefined;
}

export type Navigate = (href: string, options?: NavigateOptions) => void;

// Without a provider (server rendering, isolated component tests) links do nothing.
const NavigatorContext = createContext<Navigate>(() => undefined);

export function NavigatorProvider({
  navigate,
  children,
}: {
  navigate: Navigate;
  children?: ReactNode;
}) {
  return <NavigatorContext value={navigate}>{children}</NavigatorContext>;
}

export function useNavigate(): Navigate {
  return useContext(NavigatorContext);
}

/**
 * A primary-button click without modifier keys: the app handles it; other
 * clicks open the link in a new tab or window as usual.
 */
export function isPlainLeftClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export interface AppLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  replace?: boolean | undefined;
}

/** A link to an app route, followed in-app on a plain click. */
export function AppLink({
  href,
  replace,
  onClick,
  children,
  ...props
}: AppLinkProps) {
  const navigate = useNavigate();
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainLeftClick(event)) return;
        if (props.target !== undefined && props.target !== "_self") return;
        event.preventDefault();
        navigate(href, { replace });
      }}
    >
      {children}
    </a>
  );
}
