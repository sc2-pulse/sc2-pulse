import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";

// SSR smoke test (plan §6.10): rendering must not throw or touch browser APIs. Run in the
// Vitest `node` environment, where window/document/navigator don't exist.
export function renderOnServer(element: ReactNode): string {
  if (typeof document !== "undefined") {
    throw new Error("SSR smoke tests must run in the node environment");
  }
  return renderToString(element);
}
