import { useQuery } from "@tanstack/react-query";
import {
  CHARACTER_REPORTS_RESOURCE,
  fetchAllReports,
} from "../../../core/queries/reports";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { useMyAccountData } from "../../../ui/myAccount";
import { useSetting } from "../../../ui/settings";
import { unreviewedReports } from "../model";

/**
 * The reports tab's list, loaded once and by its Refresh. "Only unreviewed" is
 * applied when it's loaded, so it isn't part of the key: changing it shows
 * nothing else until Refresh, and evidence stays after the vote on it.
 */
export function useAllReports(enabled = true) {
  const client = useApiClient();
  const accountId = useMyAccountData()?.account.id;
  const onlyUnreviewed = useSetting(CHARACTER_REPORT_ONLY_UNREVIEWED);
  return useQuery({
    queryKey: [CHARACTER_REPORTS_RESOURCE, "all"],
    queryFn: async () => {
      const reports = await fetchAllReports(client);
      return onlyUnreviewed && accountId != null
        ? unreviewedReports(reports, accountId)
        : reports;
    },
    staleTime: Infinity,
    enabled,
  });
}
