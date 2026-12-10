import { useMemo } from "react";
import { tierThresholdsQuery } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import { LEAGUE_ICON_URLS, TIER_ICON_URLS } from "../../../ui/leagueIcons";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import type { StatsShown } from "../controller";
import { tierTable } from "../model/tierThresholds";
import type { StatsTabProps } from "./ActivityTab";
import { useLoaded, useStatsShown } from "./statsData";

// Legacy `#stats-tier`: MMR ranges of league tiers by region.
export function TierTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return <Tiers shown={shown} />;
}

function Tiers({ shown }: { shown: StatsShown | null }) {
  return (
    <div className="table-responsive">
      <table id="league-bounds-table" className="table table-sm table-hover">
        <caption>
          <h3>Tier MMR ranges</h3>
        </caption>
        {shown === null ? (
          <>
            <thead>
              <tr />
            </thead>
            <tbody />
          </>
        ) : (
          <TierRows shown={shown} />
        )}
      </table>
    </div>
  );
}

function TierRows({ shown }: { shown: StatsShown }) {
  const client = useApiClient();
  const thresholds = useLoaded(tierThresholdsQuery(client, shown.filter));
  const table = useMemo(
    () => (thresholds === undefined ? undefined : tierTable(thresholds)),
    [thresholds],
  );
  const empty = table === undefined || table.regions.length === 0;
  return (
    <>
      <thead>
        <tr>
          {!empty && (
            <>
              <th scope="col">Tier</th>
              {table.regions.map((region) => (
                <th key={region} scope="col">
                  <img
                    src={REGION_FLAG_URLS.get(region)}
                    alt={region}
                    title={region}
                    className="table-image table-image-long"
                  />
                </th>
              ))}
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {!empty &&
          table.rows.map((row) => {
            const tierName = `tier-${String(row.tier + 1)}`;
            return (
              <tr key={`${row.league.name}-${tierName}`}>
                <th scope="row">
                  <div className="text-nowrap">
                    <img
                      src={LEAGUE_ICON_URLS.get(row.league)}
                      alt={row.league.name}
                      title={row.league.name}
                      className="table-image table-image-square mr-1"
                    />
                    <img
                      src={TIER_ICON_URLS[row.tier]}
                      alt={tierName}
                      title={tierName}
                      className="table-image-additional"
                    />
                  </div>
                </th>
                {row.cells.map((cell, index) => (
                  <td key={index}>{cell}</td>
                ))}
              </tr>
            );
          })}
      </tbody>
    </>
  );
}
