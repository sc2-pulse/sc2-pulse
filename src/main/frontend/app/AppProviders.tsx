import type { ReactNode } from "react";
import type { RuntimeConfig } from "../core/config/runtimeConfig";
import type { SettingsStore } from "../core/settings/settingsStore";
import { RuntimeConfigProvider } from "../ui/runtimeConfig";
import { SettingsProvider } from "../ui/settings";

export interface AppContext {
  readonly config: RuntimeConfig;
  readonly settings: SettingsStore;
}

export interface AppProvidersProps {
  context: AppContext;
  children?: ReactNode;
}

/** Providers of every app/island root; all roots share one context. */
export function AppProviders({ context, children }: AppProvidersProps) {
  return (
    <RuntimeConfigProvider config={context.config}>
      <SettingsProvider store={context.settings}>{children}</SettingsProvider>
    </RuntimeConfigProvider>
  );
}
