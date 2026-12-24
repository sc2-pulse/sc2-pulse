import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderPlayerCharacterReport =
  components["schemas"]["LadderPlayerCharacterReport"];
export type LadderEvidence = components["schemas"]["LadderEvidence"];
export type LadderEvidenceVote = components["schemas"]["LadderEvidenceVote"];

/** The first element of the characters' reports' query keys. */
export const CHARACTER_REPORTS_RESOURCE = "character-reports";

/**
 * Reports of the characters (legacy `CharacterUtil.getCharacterReports`).
 * Staff also gets the ones that aren't confirmed; 404: none.
 */
export function characterReportsQuery(
  client: ApiClient,
  characterIds: readonly number[],
): QueryDefinition<readonly LadderPlayerCharacterReport[]> {
  return {
    queryKey: [CHARACTER_REPORTS_RESOURCE, characterIds],
    queryFn: async () =>
      characterIds.length === 0
        ? []
        : ((await unwrap(
            client.GET("/api/character/report/list/{id}", {
              params: { path: { id: [...characterIds] } },
            }),
            { allowedStatuses: [200, 404] },
          )) ?? []),
  };
}

/** A moderator's vote on an evidence; the evidence's votes after it. */
export async function voteOnEvidence(
  client: ApiClient,
  evidenceId: number,
  vote: boolean,
): Promise<readonly LadderEvidenceVote[]> {
  return (
    (await unwrap(
      client.POST("/api/character/report/vote/{evidenceId}/{vote}", {
        params: { path: { evidenceId, vote } },
      }),
    )) ?? []
  );
}

/**
 * Every report with its evidence and votes, for moderators (legacy
 * `CharacterUtil.updateAllCharacterReportsModel`).
 */
export async function fetchAllReports(
  client: ApiClient,
): Promise<readonly LadderPlayerCharacterReport[]> {
  return (await unwrap(client.GET("/api/character/report/list"))) ?? [];
}

/** The report form (`/api/character/report/new`, a form body). */
export type NewReport = Omit<
  components["schemas"]["PlayerCharacterReportForm"],
  "additionalPlayerCharacterId"
>;
export type ReportType = NewReport["type"];

/**
 * A new report or evidence (legacy `CharacterUtil.reportCharacter`), a form
 * body. 429: the reporter's daily cap; 409: the report's confirmed evidence
 * cap.
 */
export async function reportCharacter(
  client: ApiClient,
  report: NewReport,
): Promise<void> {
  await unwrap(
    client.POST("/api/character/report/new", {
      body: report,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      parseAs: "text",
    }),
  );
}

// Every report type, checked against the API's by the compiler.
const REPORT_TYPES: Readonly<Record<ReportType, true>> = Object.freeze({
  CHEATER: true,
  LINK: true,
  GRIEFER: true,
  ACQUITTAL: true,
});

export function isReportType(name: string): name is ReportType {
  return Object.hasOwn(REPORT_TYPES, name);
}

/** The moderators' BattleTags (the report form names them). */
export function modTagsQuery(
  client: ApiClient,
): QueryDefinition<readonly string[]> {
  return {
    queryKey: ["mod-tags"],
    queryFn: async () =>
      (await unwrap(client.GET("/api/user/mods/tags"))) ?? [],
  };
}
