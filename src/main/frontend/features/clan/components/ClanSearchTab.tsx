import { useRef, useSyncExternalStore } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { paginationButtons } from "../../../core/domain/pagination";
import { Pagination } from "../../../ui/Pagination";
import { useScrollIntoView } from "../../../ui/useScrollIntoView";
import type { ClanSearchController } from "../controller";
import { pageCursor } from "../model";
import { ClanSearchForm } from "./ClanSearchForm";
import { ClanTable } from "./ClanTable";

const RESULT_ID = "search-result-clan-all";
const MIN_MEMBERS = SERVER_CONSTANTS.clanStatsMinMembers;
const DEPTH_DAYS = SERVER_CONSTANTS.clanStatsDepthDays;
const UPDATE_DAYS = SERVER_CONSTANTS.clanStatsUpdateFrameDays;

export interface ClanSearchTabProps {
  controller: ClanSearchController;
}

// Legacy `fragments/search :: search` clan tab (`#search-clan`).
export function ClanSearchTab({ controller }: ClanSearchTabProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  const resultRef = useRef<HTMLDivElement>(null);
  useScrollIntoView(resultRef, shown);
  // Hidden for tag/name results and empty pages, like legacy.
  const buttons =
    shown?.pages == null || shown.clans.length === 0
      ? null
      : paginationButtons(
          shown.pages.navigation,
          shown.pages.meta.page,
          shown.pages.meta.isLastPage,
        );
  const pagination = (position: string) =>
    buttons !== null &&
    shown !== null && (
      <Pagination
        buttons={buttons}
        label={`Clan search navigation ${position}`}
        className="pagination-clan-search"
        anchor={`#${RESULT_ID}`}
        onNavigate={(button) => {
          void controller.show({
            ...shown.params,
            cursor: pageCursor(button.params),
          });
        }}
      />
    );
  return (
    <>
      <header>
        <h2>Clan search</h2>
        {/* One text node per run between the strong parts, like the legacy
            markup: split text nodes render a few pixels differently. */}
        <p>
          {"Only clans that have "}
          <strong>{`${String(MIN_MEMBERS)} or more members`}</strong>
          {" are listed. All stats except member count are based on "}
          <strong>ranked 1v1</strong>
          {" data. Active member count, average MMR, and games per active " +
            "member per day are based on data for the "}
          <strong>{`last ${String(DEPTH_DAYS)} days`}</strong>
          {`. Clan names are not always available. Stats are updated every ${String(UPDATE_DAYS)} days.`}
        </p>
        <ClanSearchForm
          shown={shown?.params ?? null}
          onSubmit={(params) => {
            void controller.show(params);
          }}
        />
      </header>
      <div
        ref={resultRef}
        id={RESULT_ID}
        className={shown === null ? "d-none" : undefined}
      >
        {pagination("top")}
        {shown !== null && (
          <ClanTable
            containerId="search-result-clan-table-container"
            id="search-result-clan"
            clans={shown.clans}
          />
        )}
        {pagination("bottom")}
      </div>
    </>
  );
}
