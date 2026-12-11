import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import { streamsQuery } from "../../../core/queries/streams";
import { STREAM_LAYOUT } from "../../../core/settings/streamFilters";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import { Collapse, collapseTriggerProps } from "../../../ui/Collapse";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useSettingState } from "../../../ui/settings";
import { useIsTabPaneShown } from "../../../ui/useIsTabPaneShown";
import { useIsTouchDevice } from "../../../ui/useIsTouchDevice";
import {
  ratingRangeError,
  STREAM_REFRESH_MILLIS,
  streamParameters,
} from "../model";
import { StreamCard } from "./StreamCard";
import { StreamFilters } from "./StreamFilters";
import { useStreamFilterValues } from "./useStreamFilterValues";

const FORM_ID = "stream-filters";

// Complete class names (plan §6.9), by layout.
const STREAMS_CLASSES = {
  twitch: "streams twitch d-flex flex-wrap-gap-1-5 justify-content-center",
  compact: "streams compact d-flex flex-wrap-gap-1-5 justify-content-center",
} as const;

// Legacy `#search-stream`: live streams of the filters, refreshed every
// minute while the tab is shown and the page is visible.
export function StreamSearchTab() {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useIsTabPaneShown(ref);
  const touch = useIsTouchDevice();
  const [formOpen, setFormOpen] = useState<boolean | null>(null);
  // Collapsed on mobile (legacy `data-collapse-on="mobile"`).
  const open = formOpen ?? !touch;
  const [layout, setLayout] = useSettingState(STREAM_LAYOUT);

  const values = useStreamFilterValues("search");
  const formError = ratingRangeError(values.ratingMin, values.ratingMax);
  const parameters = useMemo(() => streamParameters(values), [values]);
  const query = useQuery({
    ...streamsQuery(useApiClient(), parameters),
    enabled: shown && formError === null,
    refetchInterval: STREAM_REFRESH_MILLIS,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });

  // Legacy skipped invalid filters as if they had loaded.
  const status: LoadingStatus =
    formError !== null
      ? LOADING_STATUS.COMPLETE
      : query.isFetching
        ? LOADING_STATUS.IN_PROGRESS
        : query.isError
          ? LOADING_STATUS.ERROR
          : query.data === undefined
            ? LOADING_STATUS.NONE
            : (query.data.result.errors?.length ?? 0) > 0
              ? LOADING_STATUS.ERROR
              : LOADING_STATUS.COMPLETE;
  return (
    <>
      <header>
        <h2>
          <a
            {...collapseTriggerProps(FORM_ID, open)}
            className={classNames("c-dropdown", !open && "collapsed")}
            href={`#${FORM_ID}`}
            role="button"
            onClick={(event) => {
              event.preventDefault();
              setFormOpen(!open);
            }}
          >
            {/* Legacy markup ends with a space before the arrow. */}
            {"Stream search "}
          </a>
        </h2>
        <Collapse open={open} id={FORM_ID}>
          <form
            className="stream-filters form-inline d-flex form-flex flex-wrap-gap row-gap-1-5 justify-content-center mb-3"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <StreamFilters variant="search" />
            <div className="form-group d-flex flex-wrap-gap-05">
              <label htmlFor="stream-layout">Layout</label>
              <select
                className="form-control"
                id="stream-layout"
                value={layout}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "twitch" || value === "compact")
                    setLayout(value);
                }}
              >
                <option value="twitch">Twitch</option>
                <option value="compact">Compact</option>
              </select>
            </div>
          </form>
        </Collapse>
        {formError !== null && (
          <p className="error-out text-danger">{formError}</p>
        )}
      </header>
      <p>
        Gray teams represent inferred data and are displayed when the
        streamer&apos;s actual team is unknown.
      </p>
      <div
        ref={ref}
        id="search-stream-container"
        className={`container-loading ${status.className}`}
      >
        <div className={STREAMS_CLASSES[layout]}>
          {query.data?.result.streams?.map((stream) => (
            <StreamCard
              key={`${stream.stream?.service ?? ""}-${stream.stream?.id ?? ""}`}
              stream={stream}
              featured={false}
              loadedAt={query.data.loadedAt}
            />
          ))}
        </div>
        <LoadingIndicator status={status} />
      </div>
    </>
  );
}
