// The last filters, region and order the user chose in the clan search form,
// kept as settings (legacy `.serializable` inputs). The tab's link opens them;
// the form itself shows its URL's search.

import {
  CLAN_SEARCH_ACTIVE_MEMBERS_MAX,
  CLAN_SEARCH_ACTIVE_MEMBERS_MIN,
  CLAN_SEARCH_AVG_MMR_MAX,
  CLAN_SEARCH_AVG_MMR_MIN,
  CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MAX,
  CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MIN,
  CLAN_SEARCH_REGION,
  CLAN_SEARCH_SORT_BY,
} from "../../core/settings/keys";
import type { Setting } from "../../core/settings/setting";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { useSetting, useSettingValues } from "../../ui/settings";
import {
  canonicalClanSearch,
  clanSearchUrlParams,
  submittedClanSearch,
  type ClanSearchField,
} from "./model";

const FILTER_SETTINGS: readonly (readonly [
  ClanSearchField,
  Setting<string>,
])[] = [
  ["activeMembersMin", CLAN_SEARCH_ACTIVE_MEMBERS_MIN],
  ["activeMembersMax", CLAN_SEARCH_ACTIVE_MEMBERS_MAX],
  ["avgRatingMin", CLAN_SEARCH_AVG_MMR_MIN],
  ["avgRatingMax", CLAN_SEARCH_AVG_MMR_MAX],
  [
    "gamesPerActiveMemberPerDayMin",
    CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MIN,
  ],
  [
    "gamesPerActiveMemberPerDayMax",
    CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MAX,
  ],
];
const SETTINGS = FILTER_SETTINGS.map(([, setting]) => setting);

/** Saves a field the user changed; the tag or name isn't kept. */
export function saveClanSearchField(
  store: SettingsStore,
  field: ClanSearchField,
  value: string,
): void {
  if (field === "region") {
    const region = CLAN_SEARCH_REGION.codec.parse(value);
    if (region !== undefined) store.set(CLAN_SEARCH_REGION, region);
  } else if (field === "sortBy") {
    const sortBy = CLAN_SEARCH_SORT_BY.codec.parse(value);
    if (sortBy !== undefined) store.set(CLAN_SEARCH_SORT_BY, sortBy);
  } else {
    const setting = FILTER_SETTINGS.find(([name]) => name === field)?.[1];
    if (setting !== undefined) store.set(setting, value);
  }
}

/** The URL parameters of the saved search; none if it's invalid. */
export function useSavedClanSearch(): URLSearchParams {
  const filters = useSettingValues(SETTINGS);
  const region = useSetting(CLAN_SEARCH_REGION);
  const sortBy = useSetting(CLAN_SEARCH_SORT_BY);
  const saved = submittedClanSearch([
    ...FILTER_SETTINGS.map(([name], i) => [name, filters[i] ?? ""] as const),
    ["region", region],
    ["sortBy", sortBy],
  ]);
  try {
    return canonicalClanSearch(clanSearchUrlParams(saved));
  } catch {
    return new URLSearchParams();
  }
}
