import { useMemo, useSyncExternalStore } from "react";
import {
  VERSUS_MATCH_TYPE,
  VERSUS_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import type { Clan } from "../../../core/queries/clans";
import type { LadderTeam } from "../../../core/queries/teams";
import { useSetting } from "../../../ui/settings";
import { ClanTable } from "../../clan";
import { MatchesHeader, MatchTable } from "../../matches";
import { TeamTable } from "../../team";
import type { VersusController, VersusState } from "../controller";
import { isMainVersusParticipant } from "../model";

export interface VersusViewProps {
  controller: VersusController;
}

function useVersusState(controller: VersusController): VersusState {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
}

const NO_CLANS: readonly Clan[] = [];
const NO_TEAMS: readonly LadderTeam[] = [];

/**
 * The versus view `section[data-view-name="versus"]` (legacy
 * `fragments/versus :: versus`, `VersusUtil.updateVersusView`): the matches
 * form, the groups with the summary, the matches.
 */
export function VersusView({ controller }: VersusViewProps) {
  const { shown } = useVersusState(controller);
  const historical = useSetting(VERSUS_MATCHES_HISTORICAL_MMR);
  const versus = shown?.versus;
  const isMainParticipant = useMemo(
    () =>
      versus === undefined ? () => false : isMainVersusParticipant(versus),
    [versus],
  );
  return (
    <>
      <MatchesHeader
        suffix="-versus"
        historicalSetting={VERSUS_MATCHES_HISTORICAL_MMR}
        typeSetting={VERSUS_MATCH_TYPE}
        onTypeChange={(value) => {
          void controller.changeMatchType(value);
        }}
      />
      <section>
        <h3>Summary</h3>
        <VersusClans index={1} clans={versus?.clansGroup1 ?? NO_CLANS} />
        <VersusTeams
          index={1}
          teams={versus?.teamsGroup1 ?? NO_TEAMS}
          loadedAt={shown?.loadedAt ?? 0}
        />
        <div className="mb-4 font-large-2">
          <strong>
            <span id="versus-result-1">{versus?.summary.wins ?? 0}</span>
            {" - "}
            <span id="versus-result-2">{versus?.summary.losses ?? 0}</span>
          </strong>
        </div>
        <VersusClans index={2} clans={versus?.clansGroup2 ?? NO_CLANS} />
        <VersusTeams
          index={2}
          teams={versus?.teamsGroup2 ?? NO_TEAMS}
          loadedAt={shown?.loadedAt ?? 0}
        />
      </section>
      <section>
        <h3>Matches</h3>
        <MatchTable
          id="matches-versus"
          matches={shown?.matches ?? []}
          isMainParticipant={isMainParticipant}
          historical={historical}
          versusFrom={shown?.params}
        />
        <button
          id="load-more-matches-versus"
          type="button"
          className={
            shown?.more === true
              ? "btn btn-primary mb-3"
              : "btn btn-primary mb-3 d-none"
          }
          onClick={() => {
            void controller.loadMoreMatches();
          }}
        >
          More matches
        </button>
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
