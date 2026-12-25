import type { ReactNode } from "react";
import type { RadioGroup } from "../../../core/settings/radioGroup";
import type { Setting } from "../../../core/settings/setting";
import { useRadioGroupSetting, useSettingState } from "../../../ui/settings";

// Settings tab controls. Element ids are the setting keys.

export interface SettingRadioGroupProps<V extends string> {
  group: RadioGroup<V>;
  name: string;
  labels: Readonly<Record<V, string>>;
}

export function SettingRadioGroup<V extends string>({
  group,
  name,
  labels,
}: SettingRadioGroupProps<V>) {
  const [selected, select] = useRadioGroupSetting(group);
  return group.options.map((option) => (
    <div key={option.value} className="form-check mb-3">
      <input
        className="form-check-input"
        type="radio"
        name={name}
        id={option.setting.key}
        value={option.value}
        checked={option.value === selected}
        onChange={() => {
          select(option.value);
        }}
      />
      <label className="form-check-label" htmlFor={option.setting.key}>
        {labels[option.value]}
      </label>
    </div>
  ));
}

export interface SettingCheckboxProps {
  setting: Setting<boolean>;
  /** Defaults to the setting key. */
  name?: string;
  label: string;
}

export function SettingCheckbox({
  setting,
  name,
  label,
}: SettingCheckboxProps) {
  const [checked, setChecked] = useSettingState(setting);
  return (
    <div className="form-check mb-3">
      <input
        className="form-check-input"
        type="checkbox"
        name={name ?? setting.key}
        id={setting.key}
        checked={checked}
        onChange={(event) => {
          setChecked(event.target.checked);
        }}
      />
      <label className="form-check-label" htmlFor={setting.key}>
        {label}
      </label>
    </div>
  );
}

export interface SettingSelectProps<V extends string> {
  setting: Setting<V>;
  label: string;
  options: readonly { readonly value: V; readonly label: string }[];
  /** The setting has no effect now. */
  disabled?: boolean;
}

export function SettingSelect<V extends string>({
  setting,
  label,
  options,
  disabled = false,
}: SettingSelectProps<V>) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group col">
      <label className="text-nowrap" htmlFor={setting.key}>
        {label}
      </label>
      <select
        className="form-control"
        name={setting.key}
        id={setting.key}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const option = options.find((o) => o.value === event.target.value);
          if (option !== undefined) setValue(option.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface SettingNumberInputProps {
  setting: Setting<string>;
  label: ReactNode;
  min: number;
  max: number;
}

export function SettingNumberInput({
  setting,
  label,
  min,
  max,
}: SettingNumberInputProps) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group col">
      <label htmlFor={setting.key}>{label}</label>
      <input
        className="form-control"
        type="number"
        name={setting.key}
        id={setting.key}
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
    </div>
  );
}
