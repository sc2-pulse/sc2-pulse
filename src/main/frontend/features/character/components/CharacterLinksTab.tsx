import { useQuery } from "@tanstack/react-query";
import { useRef, type ReactNode } from "react";
import { LOADING_STATUS } from "../../../core/domain/enums";
import { isFakeBattleTag } from "../../../core/domain/player";
import { countryCodeToEmoji } from "../../../core/domain/strings";
import {
  characterLinksQuery,
  linkedExternalAccountsQuery,
  proPlayerQuery,
  type LadderProPlayer,
  type LadderTeamMember,
} from "../../../core/queries/characters";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import { CopyToClipboard } from "../../../ui/CopyToClipboard";
import { useFormats } from "../../../ui/formats";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { LOGO_URLS } from "../../../ui/logoIcons";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { profileSuffix, proPlayerFields } from "../model";
import {
  loadedData,
  loadedSince,
  queryLoadingStatus,
  queryReloadStatus,
} from "../../../ui/queryStatus";
import type { CharacterTabProps } from "./tabProps";

/**
 * The "Links" tab pane `#player-stats-player` (legacy
 * `CharacterUtil.updateCharacterLinks`): pro player info, social and profile
 * links, the BattleTag and linked accounts; loaded when the tab is shown.
 */
export function CharacterLinksTab({
  member,
  status,
  openedAt,
}: CharacterTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  return (
    <div ref={ref}>
      {member === undefined ? (
        <LoadingIndicator status={status} />
      ) : (
        <CharacterLinks member={member} openedAt={openedAt} enabled={active} />
      )}
      <RevealedReport />
    </div>
  );
}

interface CharacterLinksProps {
  member: LadderTeamMember;
  openedAt: number;
  enabled: boolean;
}

function CharacterLinks({ member, openedAt, enabled }: CharacterLinksProps) {
  const client = useApiClient();
  const characterId = member.character.id;
  const accountId = member.account.id;
  const proPlayer = useQuery({
    ...loadedSince(proPlayerQuery(client, member.proId ?? 0), openedAt),
    enabled: enabled && member.proId != null,
  });
  const links = useQuery({
    ...loadedSince(characterLinksQuery(client, characterId ?? 0), openedAt),
    enabled: enabled && characterId != null,
  });
  const accounts = useQuery({
    ...loadedSince(
      linkedExternalAccountsQuery(client, accountId ?? 0),
      openedAt,
    ),
    enabled: enabled && accountId != null,
  });
  const loadedLinks = loadedData(links);
  const linksStatus =
    (loadedLinks?.failedTypes?.length ?? 0) > 0
      ? LOADING_STATUS.ERROR
      : queryLoadingStatus(links);
  const additionalLinks = loadedLinks?.links ?? [];
  const battleNetLink = additionalLinks.findLast(
    (link) => link.type === "BATTLE_NET",
  );
  const replayStatsLink = additionalLinks.findLast(
    (link) => link.type === "REPLAY_STATS",
  );
  const pro = member.proId != null ? (loadedData(proPlayer) ?? null) : null;
  const suffix = profileSuffix(member);
  const { battleTag } = member.account;
  const discord = loadedData(accounts)?.DISCORD ?? null;
  return (
    <>
      {pro !== null && <ProPlayerInfo player={pro} />}
      {queryReloadStatus(proPlayer) === LOADING_STATUS.ERROR && (
        <LoadingIndicator status={LOADING_STATUS.ERROR} />
      )}
      {/* Legacy kept it `loading-none`, which hides the indicators inside it. */}
      <section
        id="character-links-section"
        className="container-loading loading-none"
      >
        <h3>Links</h3>
        <ul id="character-links" className="list-unstyled text-center">
          <li className="mb-3">
            <ul className="d-flex flex-center-wrap-gap list-unstyled">
              {pro !== null && <ProPlayerLinks player={pro} />}
              <li>
                <SocialLink
                  id="link-sc2arcade"
                  href={`https://sc2arcade.com/profile${suffix}/lobbies-history`}
                >
                  <img src={LOGO_URLS.sc2Arcade} alt="SC2Arcade" />
                </SocialLink>
              </li>
              <li>
                <SocialLink
                  id="link-nonapa"
                  href={`https://nonapa.com/profile${suffix}`}
                >
                  <img src={LOGO_URLS.nonapa} alt="Nonapa" />
                </SocialLink>
              </li>
              {replayStatsLink?.absoluteUrl != null && (
                <li className="additional-link-container">
                  <SocialLink
                    id="link-sc2-replay-stats"
                    className="link-additional"
                    href={`${replayStatsLink.absoluteUrl}?tab=replays`}
                  >
                    <img src={LOGO_URLS.replayStats} alt="SC2Replaystats" />
                  </SocialLink>
                </li>
              )}
              <li
                id="additional-link-loading"
                className={`container-loading ${linksStatus.className}`}
              >
                <div className="text-center">
                  <LoadingIndicator status={linksStatus} />
                </div>
              </li>
            </ul>
          </li>
          <li
            id="linked-external-accounts"
            className={`container-loading ${queryLoadingStatus(accounts).className}`}
          >
            <ul className="d-inline-flex flex-column flex-center-wrap-gap list-unstyled flex-list">
              <li>
                {!isFakeBattleTag(battleTag) && (
                  <span
                    id="link-battletag"
                    className="social-media d-flex flex-center-wrap-gap"
                  >
                    <img
                      src={LOGO_URLS.battleNet}
                      alt="BattleTag"
                      title="BattleTag"
                      className="flex-grow-1"
                    />
                    <CopyToClipboard
                      text={battleTag}
                      className="tag text-right"
                    />
                  </span>
                )}
              </li>
              <li>
                {discord?.name != null && (
                  <span
                    id="link-discord-connection"
                    className="social-media account external d-flex flex-center-wrap-gap"
                  >
                    <img
                      src={LOGO_URLS.discord}
                      alt="Discord"
                      title="Discord"
                      className="flex-grow-1"
                    />
                    <CopyToClipboard
                      text={
                        discord.name +
                        (discord.discriminator
                          ? `#${String(discord.discriminator)}`
                          : "")
                      }
                      className="tag text-right"
                    />
                  </span>
                )}
              </li>
            </ul>
            <div className="text-center">
              <LoadingIndicator status={queryLoadingStatus(accounts)} />
            </div>
          </li>
          {battleNetLink?.absoluteUrl != null && (
            <li className="additional-link-container">
              <table className="inline-table table-gap-1">
                <tbody>
                  <tr
                    id="link-sc2-battle-net"
                    className="social-media link-additional"
                  >
                    <th scope="row">
                      <img
                        src={LOGO_URLS.sc2}
                        alt="SC2 BattleNet"
                        title="SC2 BattleNet"
                      />
                    </th>
                    <td>
                      <CopyToClipboard
                        text={battleNetLink.absoluteUrl}
                        className="text-break-all"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </li>
          )}
        </ul>
      </section>
    </>
  );
}

interface SocialLinkProps {
  id: string;
  href: string;
  className?: string;
  title?: string;
  children: ReactNode;
}

function SocialLink({ id, href, className, title, children }: SocialLinkProps) {
  return (
    <a
      id={id}
      className={classNames("social-media", className)}
      href={href}
      target="_blank"
      rel="noopener"
      title={title}
    >
      {children}
    </a>
  );
}

// Legacy `CharacterUtil.doUpdateCharacterProInfo`: rows with a value.
function ProPlayerInfo({ player }: { player: LadderProPlayer }) {
  const formats = useFormats();
  const fields = proPlayerFields(player);
  const rows: readonly (readonly [string, string, string | null])[] = [
    ["pro-player-name", "Name", fields.name],
    [
      "pro-player-birthday",
      "Birthday",
      fields.birthday === null ? null : formats.date.format(fields.birthday),
    ],
    [
      "pro-player-country",
      "Country",
      fields.country === null ? null : countryCodeToEmoji(fields.country),
    ],
    ["pro-player-team", "Team", fields.team],
    [
      "pro-player-earnings",
      "Earnings",
      fields.earnings === null
        ? null
        : `$${formats.number.format(fields.earnings)}`,
    ],
  ];
  return (
    <section id="pro-player-info" className="pro-player-info container-loading">
      <h3>Player</h3>
      <table className="table c-table-simple m-auto">
        <tbody>
          {rows.map(
            ([id, label, value]) =>
              value !== null && (
                <tr key={id} id={id} className="pro-player-info">
                  <th scope="row">{label}</th>
                  <td>{value}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
    </section>
  );
}

// The pro player's social links, in the legacy markup's order; the last link
// of a type wins, like legacy.
const SOCIAL_LINKS: readonly (readonly [string, string, ReactNode])[] = [
  [
    "LIQUIPEDIA",
    "link-liquipedia",
    <img key="i" src={LOGO_URLS.liquipedia} alt="Liquipedia" />,
  ],
  ["ALIGULAC", "link-aligulac", "∑"],
  [
    "INSTAGRAM",
    "link-instagram",
    <img key="i" src={LOGO_URLS.instagram} alt="Instagram" />,
  ],
  [
    "TWITTER",
    "link-twitter",
    <img key="i" src={LOGO_URLS.twitter} alt="Twitter" />,
  ],
  [
    "TWITCH",
    "link-twitch",
    <img key="i" src={LOGO_URLS.twitch} alt="Twitch" />,
  ],
  [
    "BILIBILI",
    "link-bilibili",
    <span key="i" className="icofont icofont-bilibili" />,
  ],
  [
    "YOUTUBE",
    "link-youtube",
    <img key="i" src={LOGO_URLS.youtube} alt="Youtube" />,
  ],
  [
    "DISCORD",
    "link-discord",
    <img key="i" src={LOGO_URLS.discord} alt="Discord" />,
  ],
];

function ProPlayerLinks({ player }: { player: LadderProPlayer }) {
  const links = player.links ?? [];
  return SOCIAL_LINKS.map(([type, id, icon]) => {
    const link = links.findLast((candidate) => candidate.type === type);
    return (
      link !== undefined && (
        <li key={id} className="pro-player-info">
          <SocialLink
            id={id}
            href={link.url}
            {...(type === "BILIBILI" ? { title: "Bilibili" } : {})}
          >
            {icon}
          </SocialLink>
        </li>
      )
    );
  });
}

// Legacy `#revealed-report`: how to fix missing data. One text node per
// legacy one: split nodes render differently.
function RevealedReport() {
  const { contextPath } = useRuntimeConfig();
  return (
    <section id="revealed-report">
      <ul className="d-inline-block">
        <li>
          {"Is your BattleTag missing or invalid? "}
          <a href={`${contextPath}/data/battle-net`}>
            Import your BattleNet profile
          </a>
          {" to fix it."}
        </li>
        <li>
          {"Do you know which pro player plays on this account? Please "}
          <a href={`${contextPath}/contacts`}>contact me</a>
          {"."}
        </li>
        <li>
          {"Some information is taken from "}
          <a href="http://aligulac.com/" rel="noopener" target="_blank">
            aligulac
          </a>
          {" and "}
          <a
            href="https://liquipedia.net/starcraft2/"
            rel="noopener"
            target="_blank"
          >
            liquipedia
          </a>
          {". "}
          <aside>
            {'Found incorrect information in the "player"/"links" section? ' +
              "Report this to the respective project or "}
            <a href={`${contextPath}/contacts`}>contact me</a>
            {"."}
          </aside>
        </li>
      </ul>
    </section>
  );
}
