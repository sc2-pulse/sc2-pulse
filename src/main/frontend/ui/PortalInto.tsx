import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useIsClient } from "./useIsClient";

/**
 * Renders into a shell element outside the app root (e.g. the side column's
 * `#featured-streams-root`); nothing on the server or without the element.
 */
export function PortalInto({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const isClient = useIsClient();
  if (!isClient) return null;
  const target = document.getElementById(id);
  return target === null ? null : createPortal(children, target);
}
