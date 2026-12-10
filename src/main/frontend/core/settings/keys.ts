// Settings shared by core modules. Feature settings move here from legacy
// together with their feature (plan §7.4), with identical keys.

import { BOOLEAN_CODEC, defineSetting } from "./setting";

// The theme radio group: legacy stores every radio's `checked` by element id.
export const THEME_DEVICE = defineSetting("theme-device", BOOLEAN_CODEC, false);
export const THEME_LIGHT = defineSetting("theme-light", BOOLEAN_CODEC, false);
export const THEME_DARK = defineSetting("theme-dark", BOOLEAN_CODEC, false);
// Settings tab: close embedded (no-popup) modals by clicking the side columns.
export const EMBED_BACKDROP_CLOSE = defineSetting(
  "embed-backdrop-close",
  BOOLEAN_CODEC,
  false,
);
