import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  readRadioGroup,
  writeRadioGroup,
  type RadioGroup,
} from "../core/settings/radioGroup";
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

function useSettingsStore(): SettingsStore {
  const store = useContext(SettingsContext);
  if (store === null) throw new Error("Settings need a SettingsProvider");
  return store;
}

function useSettingsSnapshot<T>(
  keys: readonly string[],
  read: (store: SettingsStore) => T,
  serverValue: T,
): T {
  const store = useSettingsStore();
  const subscribe = useCallback(
    (onChange: () => void) =>
      store.subscribe((key) => {
        if (key === undefined || keys.includes(key)) onChange();
      }),
    [store, keys],
  );
  return useSyncExternalStore(
    subscribe,
    () => read(store),
    () => serverValue,
  );
}

/**
 * The current value of a setting; re-renders when it changes in this tab, in
 * another tab or in legacy code. Settings are read only this way (plan §6.10).
 * The server renders the default (localStorage is browser-only).
 */
export function useSetting<T>(setting: Setting<T>): T {
  const keys = useMemo(() => [setting.key], [setting]);
  return useSettingsSnapshot(
    keys,
    (store) => store.get(setting),
    setting.defaultValue,
  );
}

/** {@link useSetting} plus a setter that persists the value. */
export function useSettingState<T>(
  setting: Setting<T>,
): [T, (value: T) => void] {
  const store = useSettingsStore();
  const value = useSetting(setting);
  const setValue = useCallback(
    (newValue: T) => {
      store.set(setting, newValue);
    },
    [store, setting],
  );
  return [value, setValue];
}

/** The selected option of a legacy radio group and a setter writing every radio. */
export function useRadioGroupSetting<V extends string>(
  group: RadioGroup<V>,
): [V, (value: V) => void] {
  const store = useSettingsStore();
  const keys = useMemo(
    () => group.options.map((option) => option.setting.key),
    [group],
  );
  const value = useSettingsSnapshot(
    keys,
    (settings) => readRadioGroup(group, settings),
    group.fallback,
  );
  const setValue = useCallback(
    (newValue: V) => {
      writeRadioGroup(group, store, newValue);
    },
    [store, group],
  );
  return [value, setValue];
}
