import { z } from "zod";
import { REGION, SOCIAL_MEDIA } from "../domain/enums";

/** Element id of the config block rendered by the page shell. */
export const RUNTIME_CONFIG_ELEMENT_ID = "sc2pulse-config";

function enumOfFullName<V extends { readonly fullName: string }>(
  enumObj: Readonly<Record<string, V>>,
) {
  return z.string().transform((fullName, ctx) => {
    const value = Object.values(enumObj).find((v) => v.fullName === fullName);
    if (value === undefined) {
      ctx.addIssue({ code: "custom", message: `Unknown value: ${fullName}` });
      return z.NEVER;
    }
    return value;
  });
}

/**
 * Runtime values of the page shell, backend `FrontendRuntimeConfig`.
 * Build-time constants are in `serverConstants` instead.
 */
export const runtimeConfigSchema = z.object({
  /** Servlet context path without the trailing slash, "" for the root. */
  contextPath: z.string(),
  applicationVersion: z.string(),
  debug: z.boolean(),
  authenticatedName: z.string().nullable(),
  sessionTimeoutSeconds: z.number().int().nonnegative(),
  alternativeUpdateRegions: z.array(enumOfFullName(REGION)),
  matchBatchSize: z.number().int().positive(),
  /** 0 if unknown */
  patchLastBuild: z.number().int().nonnegative(),
  streamServices: z.array(enumOfFullName(SOCIAL_MEDIA)),
});

export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export function parseRuntimeConfig(json: string): RuntimeConfig {
  return runtimeConfigSchema.parse(JSON.parse(json));
}
