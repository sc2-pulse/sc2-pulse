import { useMemo } from "react";
import type { Setting } from "../../../core/settings/setting";
import {
  STREAM_FILTER_SETTINGS,
  type StreamFiltersVariant,
} from "../../../core/settings/streamFilters";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting, useSettingValues } from "../../../ui/settings";
import { useDebouncedValue } from "../../../ui/useDebouncedValue";
import { usePreferredLanguages } from "../../../ui/usePreferredLanguages";
import { STREAM_INPUT_DELAY_MILLIS, type StreamFilterValues } from "../model";

/** The stored filters of a variant; typed numbers apply after a pause. */
export function useStreamFilterValues(
  variant: StreamFiltersVariant,
): StreamFilterValues {
  const settings = STREAM_FILTER_SETTINGS[variant];
  const { streamServices } = useRuntimeConfig();
  const serviceFilters = useMemo(
    () =>
      streamServices.flatMap((service) => {
        const filter = settings.services.get(service);
        return filter === undefined ? [] : [filter];
      }),
    [settings, streamServices],
  );
  const serviceSettings = useMemo(
    () => serviceFilters.map((filter) => filter.setting),
    [serviceFilters],
  );
  const raceSettings = useMemo(
    () => settings.races.map((filter) => filter.setting),
    [settings],
  );
  const limitSettings = useMemo<readonly Setting<string>[]>(
    () => (settings.limitPlayer === undefined ? [] : [settings.limitPlayer]),
    [settings],
  );

  const serviceValues = useSettingValues(serviceSettings);
  const raceValues = useSettingValues(raceSettings);
  const identifiedOnly = useSetting(settings.identifiedOnly);
  const languagePreferred = useSetting(settings.languagePreferred);
  const lax = useSetting(settings.lax);
  const ratingMin = useDebouncedValue(
    useSetting(settings.ratingMin),
    STREAM_INPUT_DELAY_MILLIS,
  );
  const ratingMax = useDebouncedValue(
    useSetting(settings.ratingMax),
    STREAM_INPUT_DELAY_MILLIS,
  );
  const [limitPlayerText] = useSettingValues(limitSettings);
  const limitPlayer = useDebouncedValue(
    limitPlayerText ?? null,
    STREAM_INPUT_DELAY_MILLIS,
  );
  const teamFormat = useSetting(settings.teamFormat);
  const sort = useSetting(settings.sortBy);
  const preferredLanguages = usePreferredLanguages();

  return useMemo(
    () => ({
      services: serviceFilters
        .filter((_, i) => serviceValues[i] === true)
        .map((filter) => filter.value),
      races: settings.races
        .filter((_, i) => raceValues[i] === true)
        .map((filter) => filter.value),
      identifiedOnly,
      languages: languagePreferred ? preferredLanguages : null,
      lax,
      ratingMin,
      ratingMax,
      teamFormat,
      sort,
      limitPlayer,
    }),
    [
      serviceFilters,
      serviceValues,
      settings,
      raceValues,
      identifiedOnly,
      languagePreferred,
      preferredLanguages,
      lax,
      ratingMin,
      ratingMax,
      teamFormat,
      sort,
      limitPlayer,
    ],
  );
}
