import { useMyAccountData } from "../../../ui/myAccount";
import { CharacterTable } from "../../character-search";

/** Characters of the followed accounts (legacy `updateFollowingCharactersView`). */
export function FollowingCharacters() {
  const data = useMyAccountData();
  return (
    <CharacterTable
      id="following-characters-table"
      caption="Players you follow"
      characters={data?.followingCharacters ?? []}
    />
  );
}
