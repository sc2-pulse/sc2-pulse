import {
  parseRuntimeConfig,
  RUNTIME_CONFIG_ELEMENT_ID,
} from "../config/runtimeConfig";
import type { RuntimeConfig } from "../config/runtimeConfig";

/** Reads the config block rendered by the page shell. */
export function readRuntimeConfig(): RuntimeConfig {
  const json = document.getElementById(RUNTIME_CONFIG_ELEMENT_ID)?.textContent;
  if (json == null)
    throw new Error(`#${RUNTIME_CONFIG_ELEMENT_ID} config block not found`);
  return parseRuntimeConfig(json);
}
