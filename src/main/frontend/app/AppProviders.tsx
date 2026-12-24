import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { ApiClient } from "../core/api/client";
import type { MyAccount } from "../core/auth/myAccount";
import type { EntityBuffer } from "../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../core/config/runtimeConfig";
import type { LadderPatch } from "../core/domain/patches";
import type { QueryDefinition } from "../core/queries/query";
import type { SettingsStore } from "../core/settings/settingsStore";
import type { CharacterActions } from "../features/character";
import type { GroupActions } from "../features/group";
import type { PersonalController } from "../features/personal";
import type { ReportsController } from "../features/reports";
import type { RevealController } from "../features/reveal";
import type { VersusActions } from "../features/versus";
import { ApiClientProvider } from "../ui/api";
import { CharacterOpenerProvider } from "../ui/characterOpener";
import { EntityBufferProvider } from "../ui/entityBuffer";
import { GroupOpenerProvider } from "../ui/groupOpener";
import { MyAccountProvider } from "../ui/myAccount";
import { PatchesProvider } from "../ui/patches";
import { RuntimeConfigProvider } from "../ui/runtimeConfig";
import { SettingsProvider } from "../ui/settings";
import { VersusOpenerProvider } from "../ui/versusOpener";
import type { Dialogs } from "./services/dialogs";
import type { RouterNavigation } from "./services/navigation";
import type { RequestStatus } from "./services/requestStatus";

/** Page-wide services of the app root. */
export interface AppContext {
  readonly config: RuntimeConfig;
  /** User requests: loading status and error dialog. */
  readonly requestStatus: RequestStatus;
  /** Modal dialogs features open: the report form, messages. */
  readonly dialogs: Dialogs;
  /** URL changes; bound to the router when it's created. */
  readonly navigation: RouterNavigation;
  readonly settings: SettingsStore;
  readonly queryClient: QueryClient;
  readonly api: ApiClient;
  readonly account: MyAccount;
  readonly buffer: EntityBuffer;
  /** Opens the character view, its actions; the view shows its URL. */
  readonly character: CharacterActions;
  /** Opens the group view; the view shows its URL. */
  readonly group: GroupActions;
  /** The game patches; failures open the error dialog. */
  readonly patches: QueryDefinition<readonly LadderPatch[]>;
  readonly personal: PersonalController;
  readonly reports: ReportsController;
  readonly reveal: RevealController;
  /** Opens the versus view; the view shows its URL. */
  readonly versus: VersusActions;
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
                    context.character.open(characterId);
                  }}
                >
                  <GroupOpenerProvider
                    open={(ids) => {
                      context.group.open(ids);
                    }}
                  >
                    <VersusOpenerProvider
                      open={(params) => {
                        context.versus.open(params);
                      }}
                    >
                      <PatchesProvider query={context.patches}>
                        {children}
                      </PatchesProvider>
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
