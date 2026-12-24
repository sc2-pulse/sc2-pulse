import { Component, createContext, useContext, type ReactNode } from "react";
import { LOADING_STATUS } from "../core/domain/enums";
import { LoadingIndicator } from "./LoadingIndicator";

/** Failed boundaries retry when it changes; null: hidden, no retries. */
const ErrorResetContext = createContext<string | null>("");

/** Resets the failed {@link ErrorBoundary}s inside when the key changes. */
export function ErrorResetProvider({
  resetKey,
  children,
}: {
  resetKey: string;
  children?: ReactNode;
}) {
  return <ErrorResetContext value={resetKey}>{children}</ErrorResetContext>;
}

/**
 * Failed boundaries inside a hidden view stay as they are, so that they don't
 * fail and report again on every navigation. They retry once it's shown.
 */
export function ErrorResetScope({
  shown,
  children,
}: {
  shown: boolean;
  children?: ReactNode;
}) {
  const resetKey = useContext(ErrorResetContext);
  return (
    <ErrorResetContext value={shown ? resetKey : null}>
      {children}
    </ErrorResetContext>
  );
}

/**
 * Shows the error mark instead of content that failed to render; the rest of
 * the page stays. The root's `onCaughtError` reports the error.
 */
export function ErrorBoundary({ children }: { children?: ReactNode }) {
  return (
    <ResettableBoundary resetKey={useContext(ErrorResetContext)}>
      {children}
    </ResettableBoundary>
  );
}

interface BoundaryProps {
  readonly resetKey: string | null;
  readonly children?: ReactNode;
}

interface BoundaryState {
  readonly failed: boolean;
  readonly resetKey: string | null;
}

class ResettableBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = {
    failed: false,
    resetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    { resetKey }: BoundaryProps,
    state: BoundaryState,
  ): BoundaryState | null {
    if (resetKey === state.resetKey) return null;
    return { resetKey, failed: state.failed && resetKey === null };
  }

  override render(): ReactNode {
    return this.state.failed ? (
      <LoadingIndicator status={LOADING_STATUS.ERROR} />
    ) : (
      this.props.children
    );
  }
}
