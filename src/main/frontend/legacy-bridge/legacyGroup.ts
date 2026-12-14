// The legacy group view (`GroupUtil`), opened by clan links. REMOVE WHEN:
// Phase 6 (`group` feature).

import "./legacyGlobals";

/** Legacy `GroupUtil.onGroupLinkClick` of a `?type=group&clanId=` link. */
export function openLegacyClanGroup(clanId: number): void {
  void GroupUtil.loadAndShowGroup(
    new URLSearchParams([["clanId", String(clanId)]]),
  );
}

/** Legacy `GroupUtil.onGroupLinkClick` of a group link's ids (`clanId`, …). */
export function openLegacyGroup(groupParams: URLSearchParams): void {
  void GroupUtil.loadAndShowGroup(groupParams);
}
