import { useMyAccountData } from "../../../ui/myAccount";

/** The personal tab's label: the BattleTag when signed in. */
export function PersonalTabName() {
  const data = useMyAccountData();
  return data?.account.battleTag ?? "My";
}
