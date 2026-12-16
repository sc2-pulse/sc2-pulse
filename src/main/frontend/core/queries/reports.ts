import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderPlayerCharacterReport =
  components["schemas"]["LadderPlayerCharacterReport"];
export type LadderEvidence = components["schemas"]["LadderEvidence"];
export type LadderEvidenceVote = components["schemas"]["LadderEvidenceVote"];

/**
 * Reports of the characters (legacy `CharacterUtil.getCharacterReports`).
 * Staff also gets the ones that aren't confirmed; 404: none.
 */
export function characterReportsQuery(
  client: ApiClient,
  characterIds: readonly number[],
): QueryDefinition<readonly LadderPlayerCharacterReport[]> {
  return {
    queryKey: ["character-reports", characterIds],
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
