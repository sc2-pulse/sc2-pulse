import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { LoadingStatus } from "../../../core/domain/enums";
import {
  matchTypesOfValue,
  parseVersusParams,
  versusMatchTypeValue,
  type VersusParams,
} from "../../../core/domain/versus";
import {
  VERSUS_MATCH_TYPE,
  VERSUS_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import type { Clan } from "../../../core/queries/clans";
import type { LadderTeam } from "../../../core/queries/teams";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { nextPageOf } from "../../../ui/nextPage";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting, useSettingState } from "../../../ui/settings";
import { useShownWhileLoading } from "../../../ui/useShownWhileLoading";
import { useVersusOpener } from "../../../ui/versusOpener";
import { ClanTable } from "../../clan";
import { MatchesHeader, MatchTable, MatchTypeSelect } from "../../matches";
import { TeamTable } from "../../team";
import { isMainVersusParticipant } from "../model";
import { versusMatchesPages, type VersusShown } from "../urlQuery";

export interface VersusViewProps {
  /** The URL's search. */
  search: string;
  /** Undefined until it's loaded and after a failure. */
  versus: VersusShown | undefined;
  /** The versus' request. */
  status: LoadingStatus;
  /** Shows failed next matches. */
  showError: (error: unknown) => void;
}

/**
 * The versus view `section[data-view-name="versus"]` (legacy
 * `fragments/versus :: versus`, `VersusUtil.updateVersusView`): the matches
 * form, the groups with the summary, the matches.
 */
export function VersusView({
  search,
  versus,
  status,
  showError,
}: VersusViewProps) {
  // The previous match type's while another one loads.
  const shown = useShownWhileLoading(versus ?? null, status);
  const params = urlVersus(search);
  return (
    <>
      <MatchesHeader
        suffix="-versus"
        historicalSetting={VERSUS_MATCHES_HISTORICAL_MMR}
        typeSelect={params !== null && <VersusMatchType params={params} />}
      />
      <div
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {shown === null ? (
          <LoadingIndicator status={status} />
        ) : (
          <FloatingLoadingIndicator status={status} />
        )}
      </div>
      {shown !== null && <VersusResult first={shown} showError={showError} />}
    </>
  );
}

/** The versus of the URL; null if it's invalid (the loader reports it). */
function urlVersus(search: string): VersusParams | null {
  try {
    return parseVersusParams(new URLSearchParams(search));
  } catch {
    return null;
  }
}

/** The URL's match type; a selected one opens its URL and is remembered. */
function VersusMatchType({ params }: { params: VersusParams }) {
  const openVersus = useVersusOpener();
  const [, saveType] = useSettingState(VERSUS_MATCH_TYPE);
  return (
    <MatchTypeSelect
      suffix="-versus"
      value={versusMatchTypeValue(params)}
      onChange={(value) => {
        saveType(value);
        openVersus({ ...params, matchType: matchTypesOfValue(value) });
      }}
    />
  );
}

interface VersusResultProps {
  first: VersusShown;
  showError: (error: unknown) => void;
}

function VersusResult({ first, showError }: VersusResultProps) {
  const client = useApiClient();
  const { matchBatchSize } = useRuntimeConfig();
  const historical = useSetting(VERSUS_MATCHES_HISTORICAL_MMR);
  const { params, versus, loadedAt } = first;
  const query = useInfiniteQuery({
    ...versusMatchesPages(client, first, matchBatchSize),
    initialData: { pages: [first.matches], pageParams: [null] },
    // Only the button requests pages; a left versus starts over.
    enabled: false,
    gcTime: 0,
  });
  const nextPage = nextPageOf(query, showError);
  const { pages } = query.data;
  const matches = useMemo(() => pages.flat(), [pages]);
  const isMainParticipant = useMemo(
    () => isMainVersusParticipant(versus),
    [versus],
  );
  return (
    <>
      <section>
        <h3>Summary</h3>
        <VersusClans index={1} clans={versus.clansGroup1} />
        <VersusTeams index={1} teams={versus.teamsGroup1} loadedAt={loadedAt} />
        <div className="mb-4 font-large-2">
          <strong>
            <span id="versus-result-1">{versus.summary.wins}</span>
            {" - "}
            <span id="versus-result-2">{versus.summary.losses}</span>
          </strong>
        </div>
        <VersusClans index={2} clans={versus.clansGroup2} />
        <VersusTeams index={2} teams={versus.teamsGroup2} loadedAt={loadedAt} />
      </section>
      <section>
        <h3>Matches</h3>
        <MatchTable
          id="matches-versus"
          matches={matches}
          isMainParticipant={isMainParticipant}
          historical={historical}
          versusFrom={params}
        />
        <button
          id="load-more-matches-versus"
          type="button"
          className={
            query.hasNextPage
              ? "btn btn-primary mb-3"
              : "btn btn-primary mb-3 d-none"
          }
          onClick={nextPage.show}
        >
          More matches
        </button>
        {/* After the button: nothing above it moves. */}
        <LoadingIndicator status={nextPage.status} />
      </section>
    </>
  );
}

// Legacy `VersusUtil.updateVersusClans`: hidden without clans.
function VersusClans({
  index,
  clans,
}: {
  index: 1 | 2;
  clans: readonly Clan[];
}) {
  return (
    <div>
      <ClanTable
        containerId={`versus-clans${String(index)}-container`}
        id={`versus-clans${String(index)}`}
        className={clans.length === 0 ? "d-none" : undefined}
        clans={clans}
      />
    </div>
  );
}

interface VersusTeamsProps {
  index: 1 | 2;
  teams: readonly LadderTeam[];
  loadedAt: number;
}

// Legacy `VersusUtil.updateVersusTeams`: hidden without teams.
function VersusTeams({ index, teams, loadedAt }: VersusTeamsProps) {
  return (
    <div>
      <TeamTable
        containerId={`versus-teams${String(index)}-container`}
        id={`versus-teams${String(index)}`}
        className={teams.length === 0 ? "d-none" : undefined}
        teams={teams}
        loadedAt={loadedAt}
        // Like the character Teams tab; legacy meant to (the fragment's
        // format flag), but compared it with a string, so it never did.
        showFormat
        membersBreakpoint="xl"
      />
    </div>
  );
}
