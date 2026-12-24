import {
  CHARACTER_DEFAULT_TAB,
  CharacterOverlay,
  characterUrlQuery,
} from "../features/character";
import {
  GROUP_DEFAULT_TAB,
  GroupOverlay,
  groupUrlQuery,
  isEmptyGroupEntities,
} from "../features/group";
import {
  isMissingVersus,
  VersusOverlay,
  versusUrlQuery,
} from "../features/versus";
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
  switch (overlay) {
    case "character":
      return <CharacterRoute {...props} />;
    case "group":
      return <GroupRoute {...props} />;
    case "versus":
      return <VersusRoute {...props} />;
  }
}

type OverlayRouteProps = Omit<AppOverlayProps, "overlay">;

function CharacterRoute({ context, tab }: OverlayRouteProps) {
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

function GroupRoute({ context, tab }: OverlayRouteProps) {
  const { contextPath } = useRuntimeConfig();
  const { search } = useMatchedUrl();
  const { navigation } = context;
  const { data: entities, status } = useUrlEntity(() =>
    groupUrlQuery(context.api, new URLSearchParams(search)),
  );
  if (entities !== undefined && isEmptyGroupEntities(entities))
    return <NotFoundView />;
  return (
    <GroupOverlay
      search={search}
      entities={entities}
      status={status}
      actions={context.group}
      tab={tab}
      tabHref={(id) =>
        `${contextPath}/group` +
        tabSegment(GROUP_TABS, id, GROUP_DEFAULT_TAB) +
        search
      }
      onClose={navigation.closeOverlay}
      onBack={navigation.back}
    />
  );
}

function VersusRoute({ context }: OverlayRouteProps) {
  const { search } = useMatchedUrl();
  const { navigation } = context;
  // Read with the versus: a view started over must not get the old one, which it
  // would keep while loading.
  const { reopened } = useStoreState(context.versus);
  const { data: versus, status } = useUrlEntity(() =>
    versusUrlQuery(context.api, new URLSearchParams(search)),
  );
  if (versus !== undefined && isMissingVersus(versus.versus))
    return <NotFoundView />;
  return (
    <VersusOverlay
      search={search}
      versus={versus}
      status={status}
      reopened={reopened}
      showError={context.requestStatus.showError}
      onClose={navigation.closeOverlay}
      onBack={navigation.back}
    />
  );
}
