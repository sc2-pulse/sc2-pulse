import {
  skipToken,
  useQuery,
  type UndefinedInitialDataOptions,
} from "@tanstack/react-query";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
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
import { loadedSince, queryLoadingStatus } from "../../../ui/queryStatus";

export interface ShownReports {
  readonly status: LoadingStatus;
  readonly reports: readonly LadderPlayerCharacterReport[];
}

/**
 * Reports of the character's linked characters (legacy
 * `updateCharacterReports`). Failures only mark the section (legacy
 * `Session.load`); the query client reports them.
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
  let status = queryLoadingStatus(reports);
  if (linked.isError) status = LOADING_STATUS.ERROR;
  else if (linked.data === undefined && linked.isFetching)
    status = LOADING_STATUS.IN_PROGRESS;
  return { status, reports: reports.data ?? [] };
}

function noCharacter<T>(part: string): UndefinedInitialDataOptions<T> {
  return { queryKey: ["no-character", part], queryFn: skipToken };
}
