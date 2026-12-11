import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { openLegacyClanGroup } from "../../../legacy-bridge/legacyGroup";

export interface ClanTagLinkProps {
  clan: { readonly id?: number | null; readonly tag: string };
}

/** Legacy `ClanUtil.createClanTagElem`: the tag, opening the clan's group. */
export function ClanTagLink({ clan }: ClanTagLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const { id } = clan;
  return (
    <a
      className="clan-auto-search"
      href={
        id == null
          ? undefined
          : `${contextPath}/?type=group&clanId=${String(id)}#group-group`
      }
      onClick={(event) => {
        event.preventDefault();
        if (id != null) openLegacyClanGroup(id);
      }}
    >
      {clan.tag}
    </a>
  );
}
