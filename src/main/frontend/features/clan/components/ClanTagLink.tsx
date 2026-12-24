import { groupHref, groupIds } from "../../../core/domain/group";
import { useGroupOpener } from "../../../ui/groupOpener";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";

export interface ClanTagLinkProps {
  clan: { readonly id?: number | null; readonly tag: string };
}

/** The clan's tag, opening the clan's group. */
export function ClanTagLink({ clan }: ClanTagLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const openGroup = useGroupOpener();
  const { id } = clan;
  return (
    <a
      className="clan-auto-search"
      href={
        id == null
          ? undefined
          : groupHref(contextPath, groupIds({ clanId: [id] }))
      }
      onClick={(event) => {
        event.preventDefault();
        if (id != null) openGroup(groupIds({ clanId: [id] }));
      }}
    >
      {clan.tag}
    </a>
  );
}
