import { useMyAccountData } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { CharacterTable } from "../../character-search";

/** The signed-in account's characters (legacy `updatePersonalCharactersView`). */
export function PersonalCharacters() {
  const { contextPath } = useRuntimeConfig();
  const data = useMyAccountData();
  return (
    <>
      <CharacterTable
        id="personal-characters-table"
        caption="Your characters"
        characters={data?.characters ?? []}
      />
      <p>
        {"Are some of your characters missing? "}
        <a href={`${contextPath}/data/battle-net`}>
          Import your BattleNet profile
        </a>
        {" to fix it."}
      </p>
    </>
  );
}
