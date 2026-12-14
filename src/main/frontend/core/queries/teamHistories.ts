import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { SERVER_CONSTANTS } from "../config/serverConstants";
import type {
  TeamHistoryHistoryColumn,
  TeamHistorySummaryColumn,
} from "../domain/enums";
import { batched } from "./batches";
import type { QueryDefinition } from "./query";

export type TeamHistory = components["schemas"]["TeamHistory"];
export type TeamHistorySummary =
  components["schemas"]["TeamHistorySummaryRawTeamHistoryStaticDataRawTeamHistorySummaryData"];

/** Teams and an optional time range of team histories and summaries. */
export interface TeamHistoryRange {
  readonly legacyUids: readonly string[];
  /** Epoch millis; both or neither. */
  readonly from: number | null;
  readonly to: number | null;
}

function rangeQuery(range: TeamHistoryRange) {
  return {
    ...(range.from !== null && { from: new Date(range.from).toISOString() }),
    ...(range.to !== null && { to: new Date(range.to).toISOString() }),
  };
}

/** History columns of the teams in a time range. */
export function teamHistoriesQuery(
  client: ApiClient,
  range: TeamHistoryRange,
  columns: readonly TeamHistoryHistoryColumn[],
): QueryDefinition<readonly TeamHistory[]> {
  const history = columns.map((column) => column.fullName);
  return {
    queryKey: ["team-histories", range, history],
    queryFn: () =>
      batched(
        range.legacyUids,
        SERVER_CONSTANTS.teamLegacyUidCountMax,
        (batch) =>
          unwrap(
            client.GET("/api/team-histories", {
              params: {
                query: { teamLegacyUid: batch, history, ...rangeQuery(range) },
              },
            }),
          ),
      ),
  };
}

/** Summary columns of the teams in a time range. */
export function teamHistorySummariesQuery(
  client: ApiClient,
  range: TeamHistoryRange,
  columns: readonly TeamHistorySummaryColumn[],
): QueryDefinition<readonly TeamHistorySummary[]> {
  const summary = columns.map((column) => column.fullName);
  return {
    queryKey: ["team-history-summaries", range, summary],
    queryFn: () =>
      batched(
        range.legacyUids,
        SERVER_CONSTANTS.teamLegacyUidCountMax,
        (batch) =>
          unwrap(
            client.GET("/api/team-history-summaries", {
              params: {
                query: { teamLegacyUid: batch, summary, ...rangeQuery(range) },
              },
            }),
          ),
      ),
  };
}
