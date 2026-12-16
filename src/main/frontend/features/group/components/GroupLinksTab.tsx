import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import {
  LOADING_STATUS,
  SOCIAL_MEDIA,
  type LoadingStatus,
  type SocialMedia,
} from "../../../core/domain/enums";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import {
  characterTypeLinksQuery,
  groupCharactersQuery,
} from "../../../core/queries/group";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { LOGO_URLS } from "../../../ui/logoIcons";
import { perOpen } from "../../../ui/queryStatus";
import { Tooltip } from "../../../ui/Tooltip";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { CharacterTable } from "../../character-search";
import type { GroupController } from "../controller";
import {
  activeLimitResult,
  activeLinkCharacters,
  GROUP_LINK_OPERATIONS,
  linkResult,
  sortLinkCharacters,
  type GroupLinkResult,
} from "../model";
import { useGroupState } from "./useGroupState";

// Per link type (complete class names, plan §6.9).
const LINK_LOGOS: ReadonlyMap<SocialMedia, string> = new Map<
  SocialMedia,
  string
>([[SOCIAL_MEDIA.REPLAY_STATS, LOGO_URLS.replayStats]]);
const ERROR_CLASSES: ReadonlyMap<SocialMedia, string> = new Map<
  SocialMedia,
  string
>([[SOCIAL_MEDIA.REPLAY_STATS, "replaystats error"]]);
const MISSING_CLASSES: ReadonlyMap<SocialMedia, string> = new Map<
  SocialMedia,
  string
>([[SOCIAL_MEDIA.REPLAY_STATS, "missing replaystats"]]);
const EXCLUDED_CLASSES: ReadonlyMap<SocialMedia, string> = new Map<
  SocialMedia,
  string
>([[SOCIAL_MEDIA.REPLAY_STATS, "excluded replaystats"]]);

export interface GroupLinksTabProps {
  controller: GroupController;
}

/**
 * The "Links" tab pane `#group-links` (legacy `GroupUtil.updateLinks`): one
 * link of every group character's profile per link type, when the group's
 * active characters are within the type's limit; loaded when the tab is
 * shown.
 */
export function GroupLinksTab({ controller }: GroupLinksTabProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useGroupState(controller);
  const openId = shown?.openId ?? 0;
  const client = useApiClient();
  const characters = useQuery({
    ...perOpen(
      groupCharactersQuery(client, shown?.ids ?? NO_GROUP_IDS),
      openId,
    ),
    enabled: active && shown !== null,
  });
  const sorted = useMemo(
    () => sortLinkCharacters(characters.data ?? []),
    [characters.data],
  );
  const plans = GROUP_LINK_OPERATIONS.map((operation) => ({
    operation,
    active: activeLinkCharacters(sorted, operation.activeCharactersMax),
  }));
  const links = useQueries({
    queries: plans.map((plan) => ({
      ...perOpen(
        characterTypeLinksQuery(
          client,
          plan.operation.linkType,
          characterIds(plan.active ?? []),
        ),
        openId,
      ),
      enabled:
        active &&
        characters.isSuccess &&
        plan.active !== null &&
        plan.active.length > 0,
    })),
  });
  const results = plans.map((plan, index): GroupLinkResult | undefined => {
    if (plan.active === null) return activeLimitResult(plan.operation, sorted);
    const query = links[index];
    if (query?.isError === true)
      return {
        ...linkResult(plan.operation, [], sorted, plan.active),
        status: LOADING_STATUS.ERROR,
      };
    if (query?.data === undefined) return undefined;
    return linkResult(plan.operation, query.data, sorted, plan.active);
  });
  const loaded = characters.isSuccess && sorted.length > 0;
  const shownResults =
    loaded && results.every((result) => result !== undefined) ? results : null;
  return (
    <>
      <h3 ref={ref}>Links</h3>
      <div className="links d-flex flex-column gap-1-5 mb-3">
        {shownResults !== null && <GroupLinks results={shownResults} />}
      </div>
      <LoadingIndicator
        status={linksStatus(characters, sorted.length, results)}
      />
    </>
  );
}

function characterIds(
  characters: readonly LadderDistinctCharacter[],
): number[] {
  return characters.flatMap((character) =>
    character.members.character.id == null
      ? []
      : [character.members.character.id],
  );
}

// Legacy: complete without characters; an error if any link type failed.
function linksStatus(
  characters: {
    readonly isError: boolean;
    readonly isSuccess: boolean;
    readonly isFetching: boolean;
  },
  characterCount: number,
  results: readonly (GroupLinkResult | undefined)[],
): LoadingStatus {
  if (characters.isError) return LOADING_STATUS.ERROR;
  if (!characters.isSuccess)
    return characters.isFetching
      ? LOADING_STATUS.IN_PROGRESS
      : LOADING_STATUS.NONE;
  if (characterCount === 0) return LOADING_STATUS.COMPLETE;
  if (results.some((result) => result === undefined))
    return LOADING_STATUS.IN_PROGRESS;
  return results.some((result) => result?.status === LOADING_STATUS.ERROR)
    ? LOADING_STATUS.ERROR
    : LOADING_STATUS.COMPLETE;
}

// Legacy `GroupUtil.updateLinksView`.
function GroupLinks({ results }: { results: readonly GroupLinkResult[] }) {
  const linked = results.filter((result) => result.url !== null);
  const errors = results.flatMap((result) =>
    result.errors.map((error) => ({ type: result.type, error })),
  );
  return (
    <>
      <div className="container-links d-flex flex-center-wrap-gap">
        {linked.map((result) => (
          <a
            key={result.type.name}
            className="social-media"
            href={result.url ?? undefined}
            target="_blank"
            rel="noopener"
          >
            <img
              src={LINK_LOGOS.get(result.type)}
              alt={result.type.name}
              title={result.type.name}
              className=""
            />
          </a>
        ))}
      </div>
      <div className="c-divider-hr my-0" />
      {errors.length > 0 && (
        <ul className="errors mx-auto text-danger">
          {errors.map(({ type, error }) => (
            <li
              key={`${type.name}-${error}`}
              className={ERROR_CLASSES.get(type)}
            >
              {`${type.name}: ${error}`}
            </li>
          ))}
        </ul>
      )}
      {linked.map((result) => (
        <LinkCharacters key={result.type.name} result={result} />
      ))}
    </>
  );
}

function LinkCharacters({ result }: { result: GroupLinkResult }) {
  const { type } = result;
  return (
    <>
      {result.missing.length > 0 && (
        <MissingCharacters
          characters={result.missing}
          title={`Missing ${type.name} characters`}
          description={`Profiles that don't exist on ${type.name}`}
          className={MISSING_CLASSES.get(type)}
        />
      )}
      {result.excluded.length > 0 && (
        <MissingCharacters
          characters={result.excluded}
          title={`Excluded ${type.name} characters`}
          description={
            "Inactive profiles(based on 1v1 stats) that have been excluded to meet the " +
            `${type.name} group limit(${String(activeLimit(type))})`
          }
          className={EXCLUDED_CLASSES.get(type)}
        />
      )}
    </>
  );
}

function activeLimit(type: SocialMedia): number {
  return (
    GROUP_LINK_OPERATIONS.find((operation) => operation.type === type)
      ?.activeCharactersMax ?? -1
  );
}

interface MissingCharactersProps {
  characters: readonly LadderDistinctCharacter[];
  title: string;
  description: string;
  className: string | undefined;
}

// Legacy `GroupUtil.renderMissingLinkCharacters`.
function MissingCharacters({
  characters,
  title,
  description,
  className,
}: MissingCharactersProps) {
  return (
    <CharacterTable
      containerClassName={className}
      className="table-character"
      allQueueHeaders
      caption={
        <h4 className="text-warning">
          {`${title} `}
          <Tooltip content={description}>
            {(triggerProps) => (
              <span
                {...triggerProps}
                className="text-primary icofont-info"
                aria-label={description}
              />
            )}
          </Tooltip>
        </h4>
      }
      characters={characters}
    />
  );
}
