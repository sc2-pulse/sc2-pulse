import type { ReadonlyStore } from "../core/services/store";
import {
  CHARACTER_DEFAULT_TAB,
  CharacterOverlay,
  characterUrlQuery,
} from "../features/character";
import { GROUP_DEFAULT_TAB, GroupOverlay } from "../features/group";
import { VersusOverlay } from "../features/versus";
import { NotFoundView } from "../ui/NotFoundView";
import { useRuntimeConfig } from "../ui/runtimeConfig";
import { useStoreState } from "../ui/useStoreState";
import { useUrlEntity } from "../ui/useUrlQuery";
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
 * The view an overlay route shows over the last section, its tabs linking the
 * overlay's tab routes; the not-found view if its entity doesn't exist.
 */
export function AppOverlay({ overlay, ...props }: AppOverlayProps) {
  return overlay === "character" ? (
    <CharacterRoute {...props} />
  ) : (
    <ControllerOverlay overlay={overlay} {...props} />
  );
}

function CharacterRoute({ context, tab }: Omit<AppOverlayProps, "overlay">) {
  const { contextPath } = useRuntimeConfig();
  const id = useMatchedUrl().params["id"] ?? "";
  const { navigation, dialogs } = context;
  const { data: character, status } = useUrlEntity(() =>
    characterUrlQuery(context.api, id),
  );
  if (character === null) return <NotFoundView />;
  const base = `${contextPath}/character/${encodeURIComponent(id)}`;
  return (
    <CharacterOverlay
      characterId={id}
      character={character}
      status={status}
      actions={context.character}
      tab={tab}
      tabHref={(tabId) =>
        base + tabSegment(CHARACTER_TABS, tabId, CHARACTER_DEFAULT_TAB)
      }
      onClose={navigation.closeOverlay}
      onBack={navigation.back}
      onReport={dialogs.openReportForm}
      onReveal={() => {
        context.reveal.open();
        dialogs.openRevealForm();
      }}
    />
  );
}

interface ControllerOverlayProps extends AppOverlayProps {
  overlay: Exclude<OverlayId, "character">;
}

// Views that aren't loaded by their URL's query yet.
function ControllerOverlay({ context, overlay, tab }: ControllerOverlayProps) {
  const { contextPath } = useRuntimeConfig();
  const { search } = useMatchedUrl();
  const { navigation } = context;
  const isMissing = () => {
    switch (overlay) {
      case "group":
        return context.group.isMissing(new URLSearchParams(search));
      case "versus":
        return context.versus.isMissing(new URLSearchParams(search));
    }
  };
  const controller: ReadonlyStore<unknown> = context[overlay];
  const missing = useStoreState(controller, isMissing);
  if (missing) return <NotFoundView />;
  const onClose = navigation.closeOverlay;
  const onBack = navigation.back;
  switch (overlay) {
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
