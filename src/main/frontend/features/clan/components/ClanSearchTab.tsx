import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { paginationButtons } from "../../../core/domain/pagination";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { Pagination } from "../../../ui/Pagination";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  clanSearchUrlParams,
  pageCursor,
  parseClanSearchParams,
  type ClanSearchParams,
} from "../model";
import {
  CLAN_SEARCH_PATH,
  clanSearchQuery,
  clanSearchUrlQuery,
} from "../urlQuery";
import { ClanSearchForm } from "./ClanSearchForm";
import { ClanTable } from "./ClanTable";

const RESULT_ID = "search-result-clan-all";
const MIN_MEMBERS = SERVER_CONSTANTS.clanStatsMinMembers;
const DEPTH_DAYS = SERVER_CONSTANTS.clanStatsDepthDays;
const UPDATE_DAYS = SERVER_CONSTANTS.clanStatsUpdateFrameDays;

export interface ClanSearchTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
}

/** The search of the URL; null if it's invalid (the loader reports it). */
function urlSearch(search: string): ClanSearchParams | null {
  try {
    return parseClanSearchParams(new URLSearchParams(search));
  } catch {
    return null;
  }
}

// Legacy `fragments/search :: search` clan tab (`#search-clan`). The route's
// loader requests the URL's search; the form and the pages change the URL.
export function ClanSearchTab({ search, showError }: ClanSearchTabProps) {
  const client = useApiClient();
  const form = useUrlForm(CLAN_SEARCH_PATH);
  const { data: result, status } = useUrlQuery(() =>
    clanSearchUrlQuery(client, new URLSearchParams(search)),
  );
  const shown = result ?? null;

  // Hidden for tag or name results and searches without clans. A page after
  // the last one has no clans either: its First button leads back.
  const buttons =
    shown?.pages == null ||
    (shown.clans.length === 0 && shown.params.cursor === null)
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
          form.showPage(
            clanSearchUrlParams({
              ...shown.params,
              cursor: pageCursor(button.params),
            }),
          );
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
          search={urlSearch(search)}
          onSubmit={(params) => {
            try {
              form.submit(
                clanSearchUrlParams(params),
                clanSearchQuery(client, params),
              );
            } catch (error) {
              showError(error);
            }
          }}
        />
      </header>
      <div
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {shown === null && <LoadingIndicator status={status} />}
        <div id={RESULT_ID} className={shown === null ? "d-none" : undefined}>
          {pagination("top")}
          {shown !== null && (
            <>
              <FloatingLoadingIndicator status={status} />
              <ClanTable
                containerId="search-result-clan-table-container"
                id="search-result-clan"
                clans={shown.clans}
              />
            </>
          )}
          {pagination("bottom")}
        </div>
      </div>
    </>
  );
}
