import { groupIds } from "../../../core/domain/group";
import { InfoIcon } from "../../../ui/InfoIcon";
import { CharacterTable } from "../../character-search";
import { ClanTable } from "../../clan";
import type { GroupController } from "../controller";
import { accountName, proPlayerName } from "../model";
import { GroupLink } from "./GroupLink";
import { useGroupState } from "./useGroupState";

export interface GroupEntitiesTabProps {
  controller: GroupController;
}

const ENTITIES_INFO = "Entities used to create this group.";

/**
 * The "Group" tab pane `#group-group` (legacy `GroupUtil.updateGroup`): the
 * entities the group was built from; sections without entities are hidden.
 */
export function GroupEntitiesTab({ controller }: GroupEntitiesTabProps) {
  const { shown } = useGroupState(controller);
  const characters = shown?.entities.characters ?? [];
  const clans = shown?.entities.clans ?? [];
  const proPlayers = shown?.entities.proPlayers ?? [];
  const accounts = shown?.entities.accounts ?? [];
  return (
    <>
      <h3>
        {"Group "}
        <InfoIcon text={ENTITIES_INFO} className={null} alt={ENTITIES_INFO} />
      </h3>
      <section className={characters.length === 0 ? "d-none" : undefined}>
        <h4>Characters</h4>
        <CharacterTable
          id="group-group-characters-table"
          className="table-character table-selectable-row"
          // Legacy rendered the fragment's caption empty.
          caption=""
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
    </>
  );
}
