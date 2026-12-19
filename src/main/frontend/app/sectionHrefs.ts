import { useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { useRuntimeConfig } from "../ui/runtimeConfig";

/**
 * The shown route's href with the context path, like the features' URLs.
 * From the router's resolved location: \`location\` changes when a navigation
 * starts, the matched route when it's loaded.
 */
export function useCurrentHref(): string {
  const { contextPath } = useRuntimeConfig();
  return (
    contextPath +
    useRouterState({
      select: (state) => (state.resolvedLocation ?? state.location).href,
    })
  );
}

/**
 * The last URL of every tab: a tab leads back to where it was, like legacy
 * tabs restored their section's parameters (\`Session.sectionParams\`).
 *
 * @param activeId the shown tab, undefined if none of these
 * @returns the remembered href of a tab, or its fallback
 */
export function useRememberedHrefs<K extends string>(
  activeId: K | undefined,
  href: string,
): (id: K, fallback: string) => string {
  const [hrefs, setHrefs] = useState<ReadonlyMap<K, string>>(() => new Map());
  if (activeId !== undefined && hrefs.get(activeId) !== href)
    setHrefs(new Map(hrefs).set(activeId, href));
  return (id, fallback) => hrefs.get(id) ?? fallback;
}
