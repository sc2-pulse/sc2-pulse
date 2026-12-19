import { useLayoutEffect, useRef } from "react";

export interface ServerSlotProps {
  /** Id of the shell's `<template>` element. */
  id: string;
  /** Runs once the markup is in the document, e.g. to fill ad slots. */
  onInserted?: (container: HTMLElement) => void;
  /** Hides the markup, keeping it in the document (`d-none`). */
  hidden?: boolean;
}

/**
 * Server-rendered markup the shell provides as `<template id>` (plan §11.3:
 * the global announcement, sponsor banner and ad slots keep their Thymeleaf
 * logic). The markup is cloned, never parsed from strings; a missing
 * template renders nothing. The wrapper has no box (`display: contents`), so
 * the markup lays out like the template's children in place.
 */
export function ServerSlot({ id, onInserted, hidden }: ServerSlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = ref.current;
    const template = document.getElementById(id);
    if (container === null || !(template instanceof HTMLTemplateElement))
      return;
    container.replaceChildren(template.content.cloneNode(true));
    onInserted?.(container);
    return () => {
      container.replaceChildren();
    };
  }, [id, onInserted]);
  // d-none (!important) wins over the inline display.
  return (
    <div
      ref={ref}
      className={hidden === true ? "d-none" : undefined}
      style={{ display: "contents" }}
    />
  );
}
