import { CHEATER_FLAG, type CheaterFlag } from "../../../core/domain/enums";
import { groupIds } from "../../../core/domain/group";
import { classNames } from "../../../ui/classNames";
import { useGroupOpener } from "../../../ui/groupOpener";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { CharacterController } from "../controller";
import { characterTitle, reportsCheaterFlag } from "../model";
import { useCharacterState } from "./useCharacterState";

// Complete class names (plan §6.9), legacy `ElementUtil.createCheaterFlag`.
const REPORT_FLAG_CLASSES: ReadonlyMap<CheaterFlag, string> = new Map<
  CheaterFlag,
  string
>([
  [
    CHEATER_FLAG.REPORTED,
    "player-flag player-flag-class-cheater player-flag-reported btn btn-outline-info",
  ],
  [
    CHEATER_FLAG.SUSPICIOUS,
    "player-flag player-flag-class-cheater player-flag-suspicious btn btn-outline-warning",
  ],
  [
    CHEATER_FLAG.CHEATER,
    "player-flag player-flag-class-cheater player-flag-cheater btn btn-outline-danger",
  ],
]);

interface TitleClanLinkProps {
  id: string;
  clan: { readonly id: number; readonly tag: string };
}

// Legacy `.clan-auto-search` links: the clan's group view.
function TitleClanLink({ id, clan }: TitleClanLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const openGroup = useGroupOpener();
  return (
    <a
      id={id}
      className="clan-auto-search player-team"
      href={`${contextPath}/?type=group&clanId=${String(clan.id)}#group-group`}
      onClick={(event) => {
        event.preventDefault();
        openGroup(groupIds({ clanId: [clan.id] }));
      }}
    >
      {clan.tag}
    </a>
  );
}

export interface CharacterTitleProps {
  controller: CharacterController;
}

/**
 * The modal title `#player-info-title` (legacy `updateCharacterInfoName`):
 * region, shown name with clan or pro team, the in-game name, the pro flag
 * and the report flag, which toggles the reports. Whitespace like the legacy
 * markup's.
 */
export function CharacterTitle({ controller }: CharacterTitleProps) {
  const state = useCharacterState(controller);
  const member = state.shown?.character.members;
  if (member === undefined) return null;
  const title = characterTitle(member);
  const flag = reportsCheaterFlag(state.reports.reports);
  return (
    <>
      {title.region !== undefined && (
        <img
          src={REGION_FLAG_URLS.get(title.region.name)}
          alt={title.region.name}
          title={title.region.name}
          className="table-image-long player-info-region"
        />
      )}{" "}
      {title.clan !== null && (
        <TitleClanLink id="player-info-title-clan" clan={title.clan} />
      )}{" "}
      {title.team !== null && (
        <span id="player-info-title-team" className="player-team">
          {title.team}
        </span>
      )}{" "}
      <span id="player-info-title-name">{title.name}</span>{" "}
      <span id="player-info-additional-container">
        {" "}
        <span className="text-secondary">(</span>{" "}
        {title.additionalClan !== null && (
          <TitleClanLink
            id="player-info-title-clan-additional"
            clan={title.additionalClan}
          />
        )}{" "}
        <span id="player-info-title-name-additional" className="text-secondary">
          {title.additionalName}
        </span>{" "}
        <span className="text-secondary">)</span>{" "}
        {title.pro && (
          <span
            className="player-flag player-flag-pro"
            title="This player has been identified by sc2revealed.com or pulse."
          >
            revealed
          </span>
        )}
        {flag !== null && (
          <button
            type="button"
            className={classNames(REPORT_FLAG_CLASSES.get(flag))}
            title={flag.description}
            aria-expanded={state.reportsExpanded}
            aria-controls="character-reports"
            onClick={() => {
              controller.toggleReports();
            }}
          >
            {flag.name.toUpperCase()}
          </button>
        )}
      </span>{" "}
    </>
  );
}
