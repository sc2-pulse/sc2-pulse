// Legacy radio groups store every radio's `checked` under the radio's id
// (`.serializable` radios), not one value per group.

import type { Setting } from "./setting";
import type { SettingsStore } from "./settingsStore";

export interface RadioOption<V extends string> {
  readonly value: V;
  readonly setting: Setting<boolean>;
}

export interface RadioGroup<V extends string> {
  /** In form order; legacy writes them in this order. */
  readonly options: readonly RadioOption<V>[];
  /** Selected unless another option is checked (legacy readers check the others first). */
  readonly fallback: V;
}

export function defineRadioGroup<V extends string>(
  options: readonly RadioOption<V>[],
  fallback: V,
): RadioGroup<V> {
  if (!options.some((option) => option.value === fallback))
    throw new Error(`Fallback ${fallback} is not an option`);
  return Object.freeze({ options: Object.freeze([...options]), fallback });
}

export function readRadioGroup<V extends string>(
  group: RadioGroup<V>,
  store: SettingsStore,
): V {
  const checked = group.options.find(
    (option) => option.value !== group.fallback && store.get(option.setting),
  );
  return checked === undefined ? group.fallback : checked.value;
}

export function writeRadioGroup<V extends string>(
  group: RadioGroup<V>,
  store: SettingsStore,
  value: V,
): void {
  for (const option of group.options)
    store.set(option.setting, option.value === value);
}
