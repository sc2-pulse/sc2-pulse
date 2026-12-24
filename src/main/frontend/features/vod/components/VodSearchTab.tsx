import { useRef, useState } from "react";
import { VOD_MATCHES_HISTORICAL_MMR } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  MatchesSection,
  useMoreMatches,
  type IsMainParticipant,
} from "../../matches";
import {
  parseVodSearchParams,
  submittedVodSearch,
  vodSearchUrlParams,
  type VodSearchFields,
  type VodSearchParams,
} from "../model";
import {
  VOD_SEARCH_PATH,
  vodSearchQuery,
  vodSearchUrlQuery,
} from "../urlQuery";
import { VodSearchForm } from "./VodSearchForm";

/** Legacy: the first team with a VOD is the main one (bold). */
const isVodParticipant: IsMainParticipant = (participant) =>
  participant.kind === "member" &&
  participant.team.participant.twitchVodUrl != null;

export interface VodSearchTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
  /** Shows a submitted form's invalid parameters and failed next pages. */
  showError: (error: unknown) => void;
}

/** The search of the URL; null if it's invalid (the loader reports it). */
function urlSearch(search: string): VodSearchParams | null {
  try {
    return parseVodSearchParams(new URLSearchParams(search));
  } catch {
    return null;
  }
}

// Legacy `fragments/search :: search` VOD tab (`#search-vod`). The route's
// loader requests the URL's search; a submit only changes the URL.
export function VodSearchTab({ search, showError }: VodSearchTabProps) {
  const client = useApiClient();
  const { contextPath } = useRuntimeConfig();
  const form = useUrlForm(VOD_SEARCH_PATH);
  const { data: firstPage, status } = useUrlQuery(() =>
    vodSearchUrlQuery(client, new URLSearchParams(search)),
  );
  const more = useMoreMatches(
    firstPage,
    ({ params, next }) =>
      next === null ? null : vodSearchQuery(client, params, next),
    showError,
  );
  const headerRef = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(headerRef);
  // The map list loads when the tab is first shown and stays.
  const [shownOnce, setShownOnce] = useState(false);
  if (active && !shownOnce) setShownOnce(true);

  const submit = (fields: VodSearchFields) => {
    let params: VodSearchParams;
    try {
      params = submittedVodSearch(fields);
    } catch (error) {
      showError(error);
      return;
    }
    form.submit(vodSearchUrlParams(params), vodSearchQuery(client, params));
  };

  const { shown } = more;
  return (
    <>
      <header ref={headerRef}>
        <h2>Twitch VOD search</h2>
        <p>
          Please <a href={`${contextPath}/contacts`}>contact me</a> if you are a
          streamer and want your VoDs to be indexed by this search, or if you
          want to report a sub-only VoD.
        </p>
        <VodSearchForm
          active={shownOnce}
          search={urlSearch(search)}
          onSubmit={submit}
        />
      </header>
      <div
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {shown === undefined ? (
          <LoadingIndicator status={status} />
        ) : (
          <FloatingLoadingIndicator status={status} />
        )}
        {/* Hidden until a search is loaded. */}
        <div
          id="search-result-vod-all"
          className={shown === undefined ? "d-none" : undefined}
        >
          <MatchesSection
            suffix="-vod"
            matches={shown?.matches ?? []}
            isMainParticipant={isVodParticipant}
            historicalSetting={VOD_MATCHES_HISTORICAL_MMR}
            footer={
              <>
                <button
                  id="load-more-matches-vod"
                  type="button"
                  className={
                    shown?.next == null
                      ? "btn btn-primary mb-3 d-none"
                      : "btn btn-primary mb-3"
                  }
                  onClick={more.showMore}
                >
                  More matches
                </button>
                {/* After the button: nothing above it moves. */}
                <LoadingIndicator status={more.status} />
              </>
            }
          />
        </div>
      </div>
    </>
  );
}
