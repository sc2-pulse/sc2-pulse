// Flag icons as Vite assets (hashed URLs; unversioned /static URLs are cached
// for a year).
import cnFlag from "../../resources/static/icon/flag/cn.svg";
import euFlag from "../../resources/static/icon/flag/eu.svg";
import krFlag from "../../resources/static/icon/flag/kr.svg";
import usFlag from "../../resources/static/icon/flag/us.svg";

/** By lowercase region name, like legacy chart labels. */
export const REGION_FLAG_URLS: ReadonlyMap<string, string> = new Map([
  ["us", usFlag],
  ["eu", euFlag],
  ["kr", krFlag],
  ["cn", cnFlag],
]);
