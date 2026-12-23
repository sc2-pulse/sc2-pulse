// The last filters the user chose in the VOD search form, kept as settings
// (legacy `.serializable` inputs). The tab's link opens them; the form itself
// shows its URL's search.

import {
  VOD_SEARCH_DURATION_MAX,
  VOD_SEARCH_DURATION_MIN,
  VOD_SEARCH_INCLUDE_SUB_ONLY,
  VOD_SEARCH_MAP,
  VOD_SEARCH_RACE,
  VOD_SEARCH_RATING_MAX,
  VOD_SEARCH_RATING_MIN,
  VOD_SEARCH_VERSUS_RACE,
} from "../../core/settings/keys";
import type { Setting } from "../../core/settings/setting";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { useSetting, useSettingValues } from "../../ui/settings";
import {
  submittedVodSearch,
  vodSearchUrlParams,
  type VodSearchField,
} from "./model";
import { useCurrentMaps } from "./useCurrentMaps";

const RANGE_SETTINGS: readonly Setting<string>[] = [
  VOD_SEARCH_RATING_MIN,
  VOD_SEARCH_RATING_MAX,
  VOD_SEARCH_DURATION_MIN,
  VOD_SEARCH_DURATION_MAX,
];

/** Saves a field the user changed. */
export function saveVodSearchField(
  store: SettingsStore,
  field: VodSearchField,
  value: string,
): void {
  switch (field) {
    case "race":
      save(store, VOD_SEARCH_RACE, value);
      break;
    case "raceVersus":
      save(store, VOD_SEARCH_VERSUS_RACE, value);
      break;
    case "ratingMin":
      store.set(VOD_SEARCH_RATING_MIN, value);
      break;
    case "ratingMax":
      store.set(VOD_SEARCH_RATING_MAX, value);
      break;
    case "durationMin":
      store.set(VOD_SEARCH_DURATION_MIN, value);
      break;
    case "durationMax":
      store.set(VOD_SEARCH_DURATION_MAX, value);
      break;
    case "mapId":
      store.set(VOD_SEARCH_MAP, value);
      break;
    case "includeSubOnly":
      store.set(VOD_SEARCH_INCLUDE_SUB_ONLY, value === "true");
  }
}

function save<T>(store: SettingsStore, setting: Setting<T>, value: string) {
  const parsed = setting.codec.parse(value);
  if (parsed !== undefined) store.set(setting, parsed);
}

/**
 * The URL parameters of the saved search; none if it's invalid.
 *
 * @param shown whether the search tools are shown: a saved map is checked then
 */
export function useSavedVodSearch(shown: boolean): URLSearchParams {
  const race = useSetting(VOD_SEARCH_RACE);
  const raceVersus = useSetting(VOD_SEARCH_VERSUS_RACE);
  const [ratingMin = "", ratingMax = "", durationMin = "", durationMax = ""] =
    useSettingValues(RANGE_SETTINGS);
  const savedMap = useSetting(VOD_SEARCH_MAP);
  const subOnly = useSetting(VOD_SEARCH_INCLUDE_SUB_ONLY);
  const maps = useCurrentMaps(shown && savedMap !== "");
  // A saved map of another season is no filter.
  const isOldMap =
    maps.data?.every((map) => String(map.id) !== savedMap) === true;
  try {
    return vodSearchUrlParams(
      submittedVodSearch({
        race,
        raceVersus,
        ratingMin,
        ratingMax,
        durationMin,
        durationMax,
        mapId: isOldMap ? "" : savedMap,
        includeSubOnly: subOnly ? "true" : "",
      }),
    );
  } catch {
    return new URLSearchParams();
  }
}
