import { useLayoutEffect, useRef } from "react";
import {
  pageScrollY,
  scrollIntoViewIfPresent,
  scrollPageTo,
} from "../core/browser/environment";
import type { OverlayId } from "./routeData";

/** The overlays' element ids (legacy modal ids). */
const OVERLAY_ELEMENT_IDS: Readonly<Record<OverlayId, string>> = {
  character: "player-info",
  group: "group",
  versus: "versus-modal",
};

/**
 * Legacy `BootstrapUtil.showModal` of embedded modals: a shown overlay
 * scrolls into view; closing it restores the section's scroll position.
 */
export function useOverlayScroll(overlay: OverlayId | undefined): void {
  const sectionScroll = useRef(0);
  const previous = useRef<OverlayId | undefined>(undefined);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = overlay;
    if (overlay === last) return;
    if (overlay === undefined) {
      scrollPageTo(sectionScroll.current);
      return;
    }
    if (last === undefined) sectionScroll.current = pageScrollY();
    // None for a missing entity: the not-found view (plan §11.4 D3).
    scrollIntoViewIfPresent(OVERLAY_ELEMENT_IDS[overlay]);
  }, [overlay]);
}
