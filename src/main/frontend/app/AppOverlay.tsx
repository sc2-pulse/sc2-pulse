import { CHARACTER_DEFAULT_TAB, CharacterOverlay } from "../features/character";
import { GROUP_DEFAULT_TAB, GroupOverlay } from "../features/group";
import { VersusOverlay } from "../features/versus";
import { useRuntimeConfig } from "../ui/runtimeConfig";
import type { AppContext } from "./AppProviders";
import {
  CHARACTER_TABS,
  GROUP_TABS,
  tabSegment,
  type OverlayId,
} from "./routeData";
import { useMatchedUrl } from "./routeHooks";

export interface AppOverlayProps {
  context: AppContext;
  overlay: OverlayId;
  /** The route's tab pane id. */
  tab: string | undefined;
}

/**
 * The view an overlay route shows over the last section (plan §11.3), its
 * tabs linking the overlay's tab routes.
 */
export function AppOverlay({ context, overlay, tab }: AppOverlayProps) {
  const { contextPath } = useRuntimeConfig();
  const { params, search } = useMatchedUrl();
  const { navigation, dialogs } = context;
  const onClose = navigation.closeOverlay;
  const onBack = navigation.back;
  switch (overlay) {
    case "character": {
      const base = `${contextPath}/character/${encodeURIComponent(params["id"] ?? "")}`;
      return (
        <CharacterOverlay
          controller={context.character}
          tab={tab}
          tabHref={(id) =>
            base + tabSegment(CHARACTER_TABS, id, CHARACTER_DEFAULT_TAB)
          }
          onClose={onClose}
          onBack={onBack}
          onReport={dialogs.openReportForm}
          onReveal={() => {
            context.reveal.open();
            dialogs.openRevealForm();
          }}
        />
      );
    }
    case "group":
      return (
        <GroupOverlay
          controller={context.group}
          tab={tab}
          tabHref={(id) =>
            `${contextPath}/group` +
            tabSegment(GROUP_TABS, id, GROUP_DEFAULT_TAB) +
            search
          }
          onClose={onClose}
          onBack={onBack}
        />
      );
    case "versus":
      return (
        <VersusOverlay
          controller={context.versus}
          onClose={onClose}
          onBack={onBack}
        />
      );
  }
}
