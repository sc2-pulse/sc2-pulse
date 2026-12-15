import { useRef, useState, useSyncExternalStore } from "react";
import { VOD_MATCHES_HISTORICAL_MMR } from "../../../core/settings/keys";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { MatchesSection, type IsMainParticipant } from "../../matches";
import type { VodSearchController } from "../controller";
import { VodSearchForm } from "./VodSearchForm";

/** Legacy: the first team with a VOD is the main one (bold). */
const isVodParticipant: IsMainParticipant = (participant) =>
  participant.kind === "member" &&
  participant.team.participant.twitchVodUrl != null;

export interface VodSearchTabProps {
  controller: VodSearchController;
}

// Legacy `fragments/search :: search` VOD tab (`#search-vod`).
export function VodSearchTab({ controller }: VodSearchTabProps) {
  const { contextPath } = useRuntimeConfig();
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  const headerRef = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(headerRef);
  // The map list loads when the tab is first shown and stays.
  const [shownOnce, setShownOnce] = useState(false);
  if (active && !shownOnce) setShownOnce(true);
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
          onSubmit={(fields) => {
            void controller.show(fields);
          }}
        />
      </header>
      {/* Hidden until the first search, like legacy. */}
      <div
        id="search-result-vod-all"
        className={shown === null ? "d-none" : undefined}
      >
        <MatchesSection
          suffix="-vod"
          matches={shown?.matches ?? []}
          isMainParticipant={isVodParticipant}
          historicalSetting={VOD_MATCHES_HISTORICAL_MMR}
          footer={
            <button
              id="load-more-matches-vod"
              type="button"
              className={
                shown?.next == null
                  ? "btn btn-primary mb-3 d-none"
                  : "btn btn-primary mb-3"
              }
              onClick={() => {
                void controller.showMore();
              }}
            >
              More matches
            </button>
          }
        />
      </div>
    </>
  );
}
