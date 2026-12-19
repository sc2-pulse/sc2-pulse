import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { ApiClient } from "../core/api/client";
import type { MyAccount } from "../core/auth/myAccount";
import type { EntityBuffer } from "../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../core/config/runtimeConfig";
import type { SettingsStore } from "../core/settings/settingsStore";
import type { CharacterController } from "../features/character";
import type { CharacterSearchController } from "../features/character-search";
import type { ClanSearchController } from "../features/clan";
import type { GroupController } from "../features/group";
import type {
  FollowingLadderController,
  LadderController,
} from "../features/ladder";
import type { OnlineController } from "../features/online";
import type { PersonalController } from "../features/personal";
import type { ReportsController } from "../features/reports";
import type { RevealController } from "../features/reveal";
import type { StatsController } from "../features/stats";
import type { TeamSearchController } from "../features/team";
import type { TeamMmrController } from "../features/team-mmr";
import type { VersusController } from "../features/versus";
import type { VodSearchController } from "../features/vod";
import { ApiClientProvider } from "../ui/api";
import { CharacterOpenerProvider } from "../ui/characterOpener";
import { EntityBufferProvider } from "../ui/entityBuffer";
import { GroupOpenerProvider } from "../ui/groupOpener";
import { MyAccountProvider } from "../ui/myAccount";
import { RuntimeConfigProvider } from "../ui/runtimeConfig";
import { SettingsProvider } from "../ui/settings";
import { VersusOpenerProvider } from "../ui/versusOpener";
import type { Dialogs } from "./services/dialogs";
import type { RouterNavigation } from "./services/navigation";
import type { RequestStatus } from "./services/requestStatus";

/** Page-wide services; all island roots share them. */
export interface AppContext {
  readonly config: RuntimeConfig;
  /** User requests: loading status and error dialog. */
  readonly requestStatus: RequestStatus;
  /** Modal dialogs features open: the report form, messages. */
  readonly dialogs: Dialogs;
  /** URL changes of controllers; bound to the router when it's created. */
  readonly navigation: RouterNavigation;
  readonly settings: SettingsStore;
  readonly queryClient: QueryClient;
  readonly api: ApiClient;
  readonly account: MyAccount;
  readonly buffer: EntityBuffer;
  readonly character: CharacterController;
  readonly characterSearch: CharacterSearchController;
  readonly clanSearch: ClanSearchController;
  readonly followingLadder: FollowingLadderController;
  readonly group: GroupController;
  readonly ladder: LadderController;
  readonly online: OnlineController;
  readonly personal: PersonalController;
  readonly reports: ReportsController;
  readonly reveal: RevealController;
  readonly stats: StatsController;
  readonly teamSearch: TeamSearchController;
  readonly teamMmr: TeamMmrController;
  readonly versus: VersusController;
  readonly vodSearch: VodSearchController;
}

export interface AppProvidersProps {
  context: AppContext;
  children?: ReactNode;
}

export function AppProviders({ context, children }: AppProvidersProps) {
  return (
    <RuntimeConfigProvider config={context.config}>
      <SettingsProvider store={context.settings}>
        <QueryClientProvider client={context.queryClient}>
          <ApiClientProvider client={context.api}>
            <MyAccountProvider account={context.account}>
              <EntityBufferProvider buffer={context.buffer}>
                <CharacterOpenerProvider
                  open={(characterId) => {
                    void context.character.open(characterId);
                  }}
                >
                  <GroupOpenerProvider
                    open={(ids) => {
                      void context.group.open(ids);
                    }}
                  >
                    <VersusOpenerProvider
                      open={(params) => {
                        void context.versus.open(params);
                      }}
                    >
                      {children}
                    </VersusOpenerProvider>
                  </GroupOpenerProvider>
                </CharacterOpenerProvider>
              </EntityBufferProvider>
            </MyAccountProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
}
