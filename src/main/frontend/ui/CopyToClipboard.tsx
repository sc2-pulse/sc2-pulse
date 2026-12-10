import { useEffect, useState } from "react";
import { copyTextToClipboard } from "../core/browser/clipboard";
import { classNames } from "./classNames";
import { Tooltip } from "./Tooltip";

// Legacy ElementUtil.MANUAL_TOOLTIP_TIMEOUT.
export const COPIED_TOOLTIP_MILLIS = 1000;

export interface CopyToClipboardProps {
  text: string;
  /** Extra classes, e.g. "tag text-right". */
  className?: string;
}

// Legacy `.copy-to-clipboard`: copies its text and confirms with a "Copied!" tooltip. A
// button instead of the legacy span, styled to look like text.
export function CopyToClipboard({ text, className }: CopyToClipboardProps) {
  const [copyCount, setCopyCount] = useState<number | null>(null);
  useEffect(() => {
    if (copyCount === null) return;
    const timer = setTimeout(() => {
      setCopyCount(null);
    }, COPIED_TOOLTIP_MILLIS);
    return () => {
      clearTimeout(timer);
    };
  }, [copyCount]);

  return (
    <Tooltip content="Copied!" open={copyCount !== null}>
      {(triggerProps) => (
        <button
          {...triggerProps}
          type="button"
          className={classNames(
            "copy-to-clipboard border-0 bg-transparent p-0 text-reset",
            className,
          )}
          onClick={() => {
            void copyTextToClipboard(text).then(() => {
              // A new value restarts the timer on repeated copies.
              setCopyCount((previous) => (previous ?? 0) + 1);
            });
          }}
        >
          {text}
        </button>
      )}
    </Tooltip>
  );
}
