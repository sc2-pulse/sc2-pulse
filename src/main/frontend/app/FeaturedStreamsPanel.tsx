import { useState } from "react";
import { FeaturedStreams } from "../features/community";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { AppLink } from "../ui/links";
import { PortalInto } from "../ui/PortalInto";
import { useRuntimeConfig } from "../ui/runtimeConfig";

/** The shell's side column element of the featured streams (`app.html`). */
export const FEATURED_STREAMS_ROOT_ID = "featured-streams-root";

/**
 * The side column: the featured streams with links to the stream search and the
 * settings (their filters), in the app shell's server-rendered column.
 */
export function FeaturedStreamsPanel() {
  const { contextPath } = useRuntimeConfig();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  return (
    <PortalInto id={FEATURED_STREAMS_ROOT_ID}>
      <h2 className="mb-3 text-break">
        <AppLink href={`${contextPath}/search/streams`} className="link-tab">
          Featured streams
        </AppLink>{" "}
        <AppLink
          href={`${contextPath}/personal/settings`}
          className="link-tab decoration-none align-middle position-relative"
        >
          <span
            className="icofont-cog position-no-flow"
            title="Settings"
          ></span>
        </AppLink>
      </h2>
      <div
        ref={setContainer}
        className="streams-featured d-flex flex-wrap-gap-1-5 justify-content-center"
      >
        {container !== null && (
          <ErrorBoundary>
            <FeaturedStreams container={container} />
          </ErrorBoundary>
        )}
      </div>
    </PortalInto>
  );
}
