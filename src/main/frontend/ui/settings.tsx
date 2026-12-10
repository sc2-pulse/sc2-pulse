import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Setting } from "../core/settings/setting";
import type { SettingsStore } from "../core/settings/settingsStore";

const SettingsContext = createContext<SettingsStore | null>(null);

export interface SettingsProviderProps {
  store: SettingsStore;
  children?: ReactNode;
}

/** Provides the app's settings store (plan §6.3); one per app or island root. */
export function SettingsProvider({ store, children }: SettingsProviderProps) {
  return <SettingsContext value={store}>{children}</SettingsContext>;
}

/**
 * The current value of a setting; re-renders when it changes in this tab, in
 * another tab or in legacy code. Settings are read only this way (plan §6.10).
 * The server renders the default (localStorage is browser-only).
 */
export function useSetting<T>(setting: Setting<T>): T {
  const store = useContext(SettingsContext);
  if (store === null) throw new Error("useSetting needs a SettingsProvider");
  const subscribe = useCallback(
    (onChange: () => void) =>
      store.subscribe((key) => {
        if (key === undefined || key === setting.key) onChange();
      }),
    [store, setting],
  );
  return useSyncExternalStore(
    subscribe,
    () => store.get(setting),
    () => setting.defaultValue,
  );
}
