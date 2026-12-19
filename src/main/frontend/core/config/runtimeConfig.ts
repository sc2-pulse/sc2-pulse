import { z } from "zod";
import { isAccountRole } from "../auth/auth";
import { REGION, SOCIAL_MEDIA } from "../domain/enums";

/** Element id of the config block rendered by the page shell. */
export const RUNTIME_CONFIG_ELEMENT_ID = "sc2pulse-config";

/**
 * Java enum names are the keys of the domain enum objects (`fullName` can
 * differ: `SOCIAL_MEDIA.UNKNOWN` has an empty one, like legacy).
 */
function enumOfJavaName<V>(enumObj: Readonly<Record<string, V>>) {
  return z.string().transform((name, ctx) => {
    const value = Object.hasOwn(enumObj, name) ? enumObj[name] : undefined;
    if (value === undefined) {
      ctx.addIssue({ code: "custom", message: `Unknown value: ${name}` });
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
  /** Roles of the authenticated user (empty if anonymous), unknown ones dropped. */
  roles: z.array(z.string()).transform((roles) => roles.filter(isAccountRole)),
  sessionTimeoutSeconds: z.number().int().nonnegative(),
  alternativeUpdateRegions: z.array(enumOfJavaName(REGION)),
  matchBatchSize: z.number().int().positive(),
  /** 0 if unknown */
  patchLastBuild: z.number().int().nonnegative(),
  streamServices: z.array(enumOfJavaName(SOCIAL_MEDIA)),
  /** The global BattleNet login (US, EU, KR) is offered. */
  battleNetGlobalLoginEnabled: z.boolean(),
  /** The player complaint policy the report form links to, null if not configured. */
  playerComplaintPolicyLink: z.string().nullable(),
  /** Players an account can follow. */
  followingMax: z.number().int(),
  /** The moderators' reports tab's values; null unless a moderator or admin. */
  characterReportInfo: z
    .object({
      requiredVotes: z.number().int(),
      /** When reports are updated next. */
      nextUpdate: z.iso.datetime({ offset: true }),
      modTags: z.array(z.string()),
    })
    .nullable(),
});

export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export function parseRuntimeConfig(json: string): RuntimeConfig {
  return runtimeConfigSchema.parse(JSON.parse(json));
}
