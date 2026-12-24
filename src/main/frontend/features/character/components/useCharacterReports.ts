import {
  skipToken,
  useQuery,
  type UndefinedInitialDataOptions,
} from "@tanstack/react-query";
import { LOADING_STATUS } from "../../../core/domain/enums";
import {
  linkedCharactersQuery,
  type LadderDistinctCharacter,
  type LadderTeamMember,
} from "../../../core/queries/characters";
import {
  characterReportsQuery,
  type LadderPlayerCharacterReport,
} from "../../../core/queries/reports";
import { useApiClient } from "../../../ui/api";
import { loadedSince, queryReloadStatus } from "../../../ui/queryStatus";

export interface ShownReports {
  /** None until they're loaded and after a failure. */
  readonly reports: readonly LadderPlayerCharacterReport[];
  /** They're unknown: the title says so. */
  readonly failed: boolean;
}

/**
 * Reports of the character's linked characters (legacy
 * `updateCharacterReports`). Failures don't open the error dialog; the query
 * client reports them.
 *
 * @param member undefined until it's loaded
 * @param openedAt when the view was opened
 */
export function useCharacterReports(
  member: LadderTeamMember | undefined,
  openedAt: number,
): ShownReports {
  const client = useApiClient();
  const linked = useQuery<readonly LadderDistinctCharacter[]>(
    member === undefined
      ? noCharacter("linked")
      : loadedSince(linkedCharactersQuery(client, member), openedAt),
  );
  const reports = useQuery<readonly LadderPlayerCharacterReport[]>(
    linked.data === undefined
      ? noCharacter("reports")
      : loadedSince(
          characterReportsQuery(
            client,
            linked.data.flatMap(({ members }) =>
              members.character.id == null ? [] : [members.character.id],
            ),
          ),
          openedAt,
        ),
  );
  const queries = [linked, reports];
  return {
    reports: queries.some((query) => query.isError) ? [] : (reports.data ?? []),
    failed: queries.some(
      (query) => queryReloadStatus(query) === LOADING_STATUS.ERROR,
    ),
  };
}

function noCharacter<T>(part: string): UndefinedInitialDataOptions<T> {
  return { queryKey: ["no-character", part], queryFn: skipToken };
}
