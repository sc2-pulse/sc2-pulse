import type { LoadingStatus } from "../../../core/domain/enums";
import { groupIds } from "../../../core/domain/group";
import type { GroupEntities } from "../../../core/queries/group";
import { InfoIcon } from "../../../ui/InfoIcon";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { CharacterTable } from "../../character-search";
import { ClanTable } from "../../clan";
import { accountName, proPlayerName } from "../model";
import { GroupLink } from "./GroupLink";

export interface GroupEntitiesTabProps {
  /** Undefined until they're loaded. */
  entities: GroupEntities | undefined;
  status: LoadingStatus;
}

const ENTITIES_INFO = "Entities used to create this group.";

/**
 * The "Group" tab pane `#group-group` (legacy `GroupUtil.updateGroup`): the
 * entities the group was built from; sections without entities are hidden.
 */
export function GroupEntitiesTab({ entities, status }: GroupEntitiesTabProps) {
  const characters = entities?.characters ?? [];
  const clans = entities?.clans ?? [];
  const proPlayers = entities?.proPlayers ?? [];
  const accounts = entities?.accounts ?? [];
  return (
    <div className="position-relative">
      {entities !== undefined && <FloatingLoadingIndicator status={status} />}
      <h3>
        {"Group "}
        <InfoIcon text={ENTITIES_INFO} className={null} alt={ENTITIES_INFO} />
      </h3>
      <section className={characters.length === 0 ? "d-none" : undefined}>
        <h4 className="mb-3">Characters</h4>
        <CharacterTable
          id="group-group-characters-table"
          className="table-character table-selectable-row"
          characters={characters}
        />
      </section>
      <section className={clans.length === 0 ? "d-none" : undefined}>
        <h4>Clans</h4>
        <ClanTable
          containerId="group-group-clans-table-container"
          id="group-group-clans-table"
          className="table-clan table-selectable-row"
          clans={clans}
        />
      </section>
      <section className={proPlayers.length === 0 ? "d-none" : undefined}>
        <h4>Players</h4>
        <div className="d-flex flex-wrap-gap justify-content-center players">
          {proPlayers.map((player, index) => (
            <GroupLink
              key={player.proPlayer?.id ?? `index-${String(index)}`}
              ids={groupIds({
                proPlayerId:
                  player.proPlayer?.id == null ? [] : [player.proPlayer.id],
              })}
            >
              {proPlayerName(player)}
            </GroupLink>
          ))}
        </div>
      </section>
      <section className={accounts.length === 0 ? "d-none" : undefined}>
        <h4>Accounts</h4>
        <div className="d-flex flex-wrap-gap justify-content-center accounts">
          {accounts.map((account, index) => (
            <GroupLink
              key={account.id ?? `index-${String(index)}`}
              ids={groupIds({
                accountId: account.id == null ? [] : [account.id],
              })}
            >
              {accountName(account)}
            </GroupLink>
          ))}
        </div>
      </section>
      {entities === undefined && <LoadingIndicator status={status} />}
    </div>
  );
}
