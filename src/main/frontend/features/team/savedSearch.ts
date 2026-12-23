// The last format, league and region the user chose in the team search form,
// kept as settings (legacy `.serializable` selects). The tab's link opens them;
// the form itself shows its URL's search.

import {
  TEAM_SEARCH_LEAGUE,
  TEAM_SEARCH_QUEUE,
  TEAM_SEARCH_REGION,
} from "../../core/settings/keys";
import type { Setting } from "../../core/settings/setting";
import type { SettingsStore } from "../../core/settings/settingsStore";
import { useSetting } from "../../ui/settings";
import {
  submittedTeamSearch,
  teamSearchFields,
  teamSearchUrlParams,
  type TeamSearchFields,
} from "./model";

/** Saves a field the user changed; race, MMR and wins aren't kept. */
export function saveTeamSearchField(
  store: SettingsStore,
  field: keyof TeamSearchFields,
  value: string,
): void {
  if (field === "queue") save(store, TEAM_SEARCH_QUEUE, value);
  else if (field === "league") save(store, TEAM_SEARCH_LEAGUE, value);
  else if (field === "region") save(store, TEAM_SEARCH_REGION, value);
}

function save<T>(store: SettingsStore, setting: Setting<T>, value: string) {
  const parsed = setting.codec.parse(value);
  if (parsed !== undefined) store.set(setting, parsed);
}

/** The URL parameters of the saved search. */
export function useSavedTeamSearch(): URLSearchParams {
  const queue = useSetting(TEAM_SEARCH_QUEUE);
  const league = useSetting(TEAM_SEARCH_LEAGUE);
  const region = useSetting(TEAM_SEARCH_REGION);
  return teamSearchUrlParams(
    submittedTeamSearch({ ...teamSearchFields(null), queue, league, region }),
  );
}
