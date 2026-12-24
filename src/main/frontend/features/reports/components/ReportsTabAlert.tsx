import { hasRole } from "../../../core/auth/auth";
import { classNames } from "../../../ui/classNames";
import { useMyAccountData } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { loadedData } from "../../../ui/queryStatus";
import { unreviewedEvidenceCount } from "../model";
import { useAllReports } from "./useAllReports";

/**
 * Legacy `Session.updateReportsNotifications`: the number of loaded evidence a
 * moderator hasn't voted on, next to the personal and reports tab names.
 * The reports tab's viewers (moderators, admins) load the reports with the
 * page, like legacy startup: the alert shows before the tab is opened.
 */
export function ReportsTabAlert() {
  const { roles } = useRuntimeConfig();
  const accountId = useMyAccountData()?.account.id;
  const viewer = hasRole(roles, "MODERATOR") || hasRole(roles, "ADMIN");
  const reports = loadedData(useAllReports(viewer)) ?? [];
  const count =
    hasRole(roles, "MODERATOR") && accountId != null
      ? unreviewedEvidenceCount(reports, accountId)
      : 0;
  return (
    <span
      className={classNames(
        "tab-alert parenthesis text-danger ml-1",
        count === 0 && "d-none",
      )}
    >
      {count === 0 ? null : count}
    </span>
  );
}
