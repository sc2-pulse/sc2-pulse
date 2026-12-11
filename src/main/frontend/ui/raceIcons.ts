// Race icons as Vite assets (hashed URLs; unversioned /static URLs are cached
// for a year).
import protoss from "../../resources/static/icon/race/protoss.svg";
import random from "../../resources/static/icon/race/random.svg";
import terran from "../../resources/static/icon/race/terran.svg";
import zerg from "../../resources/static/icon/race/zerg.svg";
import { RACE, type Race } from "../core/domain/enums";

export const RACE_ICON_URLS: ReadonlyMap<Race, string> = new Map<Race, string>([
  [RACE.TERRAN, terran],
  [RACE.PROTOSS, protoss],
  [RACE.ZERG, zerg],
  [RACE.RANDOM, random],
]);
