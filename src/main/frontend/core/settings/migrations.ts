// Port of the stored settings migration at the end of legacy
// static/script/SC2Restful.js. Legacy runs first while both coexist and sets
// the same version key, so this one only acts once legacy is gone.

import { CLAN_CURSOR, SORTING_ORDER } from "../domain/enums";
import { enumOfFullName } from "../domain/enumUtil";
import { SortParameter } from "../domain/sortParameter";
import { MULTI_VALUE_SEPARATOR } from "./setting";
import type { KeyValueStorage } from "./storage";

export const SETTINGS_VERSION_KEY = "s-local-storage-version";
export const SETTINGS_VERSION = "8";

const OLD_STREAM_SORT_FIELDS: Readonly<Record<string, string>> = {
  RATING: "rating",
  VIEWERS: "viewers",
  TOP_PERCENT_REGION: "topPercentRegion",
};

const REMOVED_MMR_Y_AXES: ReadonlySet<string> = new Set([
  "percent-global",
  "percent-league",
  "win-rate-season",
]);

function convertOldStreamSort(storage: KeyValueStorage, key: string): void {
  const sortBy = storage.getItem(key);
  if (sortBy === null) return;

  const field = OLD_STREAM_SORT_FIELDS[sortBy];
  if (field !== undefined)
    storage.setItem(
      key,
      new SortParameter(field, SORTING_ORDER.DESC).toPrefixedString(),
    );
}

function resetRemovedMmrYAxis(storage: KeyValueStorage, prefix: string): void {
  const key = prefix + "-y-axis";
  const yAxis = storage.getItem(key);
  if (yAxis !== null && REMOVED_MMR_Y_AXES.has(yAxis))
    storage.setItem(key, "mmr");
}

function convertClanSearchSort(storage: KeyValueStorage): void {
  const key = "clan-search-sort-by";
  const sortBy = storage.getItem(key);
  if (sortBy === null) return;

  // Legacy threw on unknown values and stopped the page script; those are
  // removed instead, so the default applies.
  try {
    storage.setItem(key, enumOfFullName(sortBy, CLAN_CURSOR).field);
  } catch {
    storage.removeItem(key);
  }
}

/** Upgrades stored settings of older versions; idempotent. */
export function migrateSettings(storage: KeyValueStorage): void {
  if (storage.getItem(SETTINGS_VERSION_KEY) === SETTINGS_VERSION) return;

  storage.removeItem("stats-match-up-type");
  storage.removeItem("stats-match-up-map");
  if (storage.getItem("stats-match-up-league") === "5,0")
    storage.setItem(
      "stats-match-up-league",
      "6,0" + MULTI_VALUE_SEPARATOR + "5,0",
    );
  const groupDuration = Number.parseInt(
    storage.getItem("stats-match-up-group-duration") ?? "",
    10,
  );
  if (groupDuration < 3)
    storage.setItem("stats-match-up-group-duration", String(groupDuration + 1));
  resetRemovedMmrYAxis(storage, "mmr");
  resetRemovedMmrYAxis(storage, "team-mmr");
  convertClanSearchSort(storage);
  convertOldStreamSort(storage, "stream-sort-by");
  convertOldStreamSort(storage, "stream-sort-by-featured");

  storage.setItem(SETTINGS_VERSION_KEY, SETTINGS_VERSION);
}
