import type { ReactNode } from "react";
import { groupHref, type GroupIds } from "../../../core/domain/group";
import { useGroupOpener } from "../../../ui/groupOpener";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";

export interface GroupLinkProps {
  ids: GroupIds;
  children: ReactNode;
}

/** Legacy `GroupUtil.createGroupLink`: opens the group view in the page. */
export function GroupLink({ ids, children }: GroupLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const openGroup = useGroupOpener();
  return (
    <a
      href={groupHref(contextPath, ids)}
      onClick={(event) => {
        event.preventDefault();
        openGroup(ids);
      }}
    >
      {children}
    </a>
  );
}
