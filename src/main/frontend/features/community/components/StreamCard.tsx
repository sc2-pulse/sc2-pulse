import { LEAGUE } from "../../../core/domain/enums";
import { enumOfId } from "../../../core/domain/enumUtil";
import { teamHistoryHref } from "../../../core/domain/teams";
import type {
  LadderVideoStream,
  StreamTeam,
} from "../../../core/queries/streams";
import { useLanguageName } from "../../../ui/formats";
import { LazyImage } from "../../../ui/LazyImage";
import { LeagueIcons } from "../../../ui/LeagueIcons";
import { MemberRaces } from "../../../ui/MemberRaces";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import {
  isCurrentStreamTeam,
  streamerName,
  streamingMember,
  teamFormatName,
} from "../model";

// Complete class names (plan §6.9), by Java enum name.
const FEATURED_LINK_CLASSES: ReadonlyMap<string, string> = new Map([
  ["POPULAR", "unstyled analytics-featured-popular"],
  ["SKILLED", "unstyled analytics-featured-skilled"],
  ["SPONSORED", "unstyled analytics-featured-sponsored"],
  ["RANDOM", "unstyled analytics-featured-random"],
]);
const SERVICE_CLASSES: ReadonlyMap<string, string> = new Map([
  ["ALIGULAC", "service icofont-aligulac"],
  ["TWITCH", "service icofont-twitch"],
  ["LIQUIPEDIA", "service icofont-liquipedia"],
  ["TWITTER", "service icofont-twitter"],
  ["INSTAGRAM", "service icofont-instagram"],
  ["DISCORD", "service icofont-discord"],
  ["YOUTUBE", "service icofont-youtube"],
  ["UNKNOWN", "service icofont-unknown"],
  ["BATTLE_NET", "service icofont-battle_net"],
  ["REPLAY_STATS", "service icofont-replay_stats"],
  ["BILIBILI", "service icofont-bilibili"],
]);

export interface StreamCardProps {
  stream: LadderVideoStream;
  featured: boolean;
  /** When the streams were loaded; older teams are grayed out. */
  loadedAt: number;
}

// Legacy `CommunityUtil.renderStream`.
export function StreamCard({ stream, featured, loadedAt }: StreamCardProps) {
  const languageName = useLanguageName();
  const video = stream.stream;
  if (video == null) return null;

  const streamer = streamerName(stream);
  // The Bilibili CDN rejects other referrers.
  const referrerPolicy =
    video.service === "BILIBILI" ? "same-origin" : undefined;
  const language = video.language ?? null;
  return (
    <article
      id={`stream-${video.service ?? ""}-${video.id ?? ""}`}
      className="stream"
    >
      <a
        className={
          (featured && stream.featured != null
            ? FEATURED_LINK_CLASSES.get(stream.featured)
            : undefined) ?? "unstyled"
        }
        href={video.url ?? undefined}
        target="_blank"
      >
        <LazyImage
          className="thumbnail"
          src={video.thumbnailUrl ?? undefined}
          alt="Stream preview"
          referrerPolicy={referrerPolicy}
        />
        <div className="body d-flex">
          {video.profileImageUrl ? (
            <LazyImage
              className="profile"
              src={video.profileImageUrl}
              alt="Profile img"
              referrerPolicy={referrerPolicy}
            />
          ) : (
            <span className="profile c-empty" title="No profile image" />
          )}
          <div className="body-text">
            <header>
              <h4
                className="title font-weight-bold text-truncate"
                title={video.title ?? undefined}
              >
                {video.title}
              </h4>
              <address className="streamer text-truncate" title={streamer}>
                {streamer}
              </address>
              <div className="viewers" title="viewers">
                {video.viewerCount}
              </div>
            </header>
            <footer className="meta">
              {stream.team != null && (
                <StreamTeamLink
                  stream={stream}
                  team={stream.team}
                  loadedAt={loadedAt}
                />
              )}
              <div className="tags">
                <div
                  className={SERVICE_CLASSES.get(video.service ?? "")}
                  title={video.service ?? undefined}
                />
                {language !== null && (
                  <>
                    <div
                      className="language language-code text-secondary"
                      title={languageName(language)}
                    >
                      {language}
                    </div>
                    <div
                      className="language language-name text-secondary"
                      title="language"
                    >
                      {languageName(language)}
                    </div>
                  </>
                )}
                {featured && stream.featured != null && (
                  <div className="featured text-info">{stream.featured}</div>
                )}
              </div>
            </footer>
          </div>
        </div>
      </a>
    </article>
  );
}

interface StreamTeamLinkProps {
  stream: LadderVideoStream;
  team: StreamTeam;
  loadedAt: number;
}

// Legacy `CommunityUtil.renderStreamTeamLink`. The team link is nested in the
// stream link like in legacy: the compact layout's CSS grid depends on it.
function StreamTeamLink({ stream, team, loadedAt }: StreamTeamLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const region = team.region.toLowerCase();
  return (
    <a
      className="unstyled team-link"
      href={teamHistoryHref(contextPath, team)}
      target="_blank"
    >
      <div
        className={
          isCurrentStreamTeam(team, loadedAt)
            ? "team d-flex flex-wrap-gap-05 align-items-center container-m-0"
            : "team d-flex flex-wrap-gap-05 align-items-center container-m-0 text-secondary"
        }
      >
        <span className="format">{teamFormatName(team)}</span>
        <img
          src={REGION_FLAG_URLS.get(region)}
          alt={region}
          title={region}
          className="table-image-long"
        />
        <LeagueIcons
          league={enumOfId(team.league.type, LEAGUE)}
          tierType={team.tierType}
          className="d-flex flex-wrap-gap-05 align-items-center"
        />
        <MemberRaces raceGames={streamingMember(stream, team)?.raceGames} />
        <span className="mmr">{`${String(team.rating)} MMR`}</span>
      </div>
    </a>
  );
}
