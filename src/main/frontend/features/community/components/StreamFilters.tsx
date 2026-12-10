import type { ReactNode } from "react";
import {
  STREAM_FILTER_SETTINGS,
  STREAM_SORT_OPTIONS,
  STREAM_TEAM_FORMAT_OPTIONS,
  type EnumFilterSetting,
  type StreamFiltersVariant,
} from "../../../core/settings/streamFilters";
import type { Setting } from "../../../core/settings/setting";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { classNames } from "../../../ui/classNames";
import {
  RACE_ICON_CLASSES,
  SOCIAL_MEDIA_ICON_CLASSES,
} from "../../../ui/icons";
import { InfoIcon } from "../../../ui/InfoIcon";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSettingState } from "../../../ui/settings";

export interface StreamFiltersProps {
  variant: StreamFiltersVariant;
}

// Legacy `fragments/search :: stream-filters`. Every control is a setting;
// element ids are the setting keys, like legacy `.serializable` inputs.
export function StreamFilters({ variant }: StreamFiltersProps) {
  const settings = STREAM_FILTER_SETTINGS[variant];
  const { streamServices } = useRuntimeConfig();
  const services = streamServices.flatMap((service) => {
    const filter = settings.services.get(service);
    return filter === undefined ? [] : [filter];
  });
  return (
    <>
      <div className="d-flex flex-wrap-gap">
        {services.map((filter) => (
          <IconCheckbox
            key={filter.javaName}
            filter={filter}
            name="service"
            iconClassName={SOCIAL_MEDIA_ICON_CLASSES.get(filter.value)}
          />
        ))}
      </div>
      <div className="d-flex flex-wrap-gap">
        {settings.races.map((filter) => (
          <IconCheckbox
            key={filter.javaName}
            filter={filter}
            name="race"
            iconClassName={RACE_ICON_CLASSES.get(filter.value)}
          />
        ))}
      </div>
      <div className="d-flex flex-wrap-gap">
        <TextCheckbox
          setting={settings.identifiedOnly}
          name="identifiedOnly"
          label="Identified only"
          info="Only identified streams with identified teams"
        />
        <TextCheckbox
          setting={settings.languagePreferred}
          name="languagePreferred"
          label="Preferred languages"
          info="Show streams with preferred browser languages"
        />
        <TextCheckbox
          setting={settings.lax}
          name="lax"
          label="Lax"
          info="Don't remove streams with unknown filtered values. For example if the terran filter is enabled and the stream race is unknown, then such stream won't be removed if the lax filter is active."
        />
      </div>
      <div className="d-flex flex-wrap-gap">
        <NumberInput
          setting={settings.ratingMin}
          label="MMR min"
          min={0}
          max={SERVER_CONSTANTS.teamRatingMax}
        />
        <NumberInput
          setting={settings.ratingMax}
          label="MMR max"
          min={0}
          max={SERVER_CONSTANTS.teamRatingMax}
        />
      </div>
      <Select
        setting={settings.teamFormat}
        label="Mode"
        options={STREAM_TEAM_FORMAT_OPTIONS}
      />
      <Select
        setting={settings.sortBy}
        label="Sort by"
        options={STREAM_SORT_OPTIONS}
      />
      {settings.limitPlayer !== undefined && (
        <NumberInput setting={settings.limitPlayer} label="Limit" min={1} />
      )}
    </>
  );
}

interface CheckboxProps {
  setting: Setting<boolean>;
  name: string;
  value: string;
  children: ReactNode;
}

function Checkbox({ setting, name, value, children }: CheckboxProps) {
  const [checked, setChecked] = useSettingState(setting);
  return (
    <div className="form-group checkbox d-flex align-items-center flex-wrap-gap-05">
      <input
        id={setting.key}
        type="checkbox"
        name={name}
        value={value}
        checked={checked}
        onChange={(event) => {
          setChecked(event.target.checked);
        }}
      />
      {children}
    </div>
  );
}

interface IconCheckboxProps<V> {
  filter: EnumFilterSetting<V>;
  name: string;
  iconClassName: string | undefined;
}

function IconCheckbox<V>({
  filter,
  name,
  iconClassName,
}: IconCheckboxProps<V>) {
  return (
    <Checkbox setting={filter.setting} name={name} value={filter.javaName}>
      <label className="form-check-label" htmlFor={filter.setting.key}>
        <div
          className={classNames(iconClassName ?? "icofont", "form-font")}
          title={filter.javaName}
        />
        <span className="sr-only">{filter.javaName}</span>
      </label>
    </Checkbox>
  );
}

interface TextCheckboxProps {
  setting: Setting<boolean>;
  name: string;
  label: string;
  info: string;
}

function TextCheckbox({ setting, name, label, info }: TextCheckboxProps) {
  return (
    <Checkbox setting={setting} name={name} value="true">
      <label
        className="form-check-label d-flex flex-wrap-gap-025"
        htmlFor={setting.key}
      >
        <span>{label}</span>
        <InfoIcon text={info} />
      </label>
    </Checkbox>
  );
}

interface NumberInputProps {
  setting: Setting<string>;
  label: string;
  min: number;
  max?: number;
}

function NumberInput({ setting, label, min, max }: NumberInputProps) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group d-flex flex-wrap-gap-05">
      <label htmlFor={setting.key}>{label}</label>
      <input
        className="form-control"
        id={setting.key}
        type="number"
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

interface SelectProps<V extends string> {
  setting: Setting<V>;
  label: string;
  options: readonly { readonly label: string; readonly value: V }[];
}

function Select<V extends string>({ setting, label, options }: SelectProps<V>) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group d-flex flex-wrap-gap-05">
      <label htmlFor={setting.key}>{label}</label>
      <select
        className="form-control"
        id={setting.key}
        value={value}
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
