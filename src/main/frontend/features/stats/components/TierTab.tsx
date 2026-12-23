import { useMemo } from "react";
import { LEAGUE_ICON_URLS, TIER_ICON_URLS } from "../../../ui/leagueIcons";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { tierTable } from "../model/tierThresholds";
import type { LadderStats } from "../urlQuery";
import type { StatsTabProps } from "./ActivityTab";

// Legacy `#stats-tier`: MMR ranges of league tiers by region.
export function TierTab({ stats, status }: StatsTabProps) {
  return (
    <div className="position-relative">
      {stats !== undefined && (
        // Below the caption.
        <div className="position-absolute w-100 pt-4">
          <LoadingIndicator status={status} />
        </div>
      )}
      <div className="table-responsive">
        <table id="league-bounds-table" className="table table-sm table-hover">
          <caption>
            <h3>Tier MMR ranges</h3>
          </caption>
          {stats === undefined ? (
            <>
              <thead>
                <tr />
              </thead>
              <tbody />
            </>
          ) : (
            <TierRows stats={stats} />
          )}
        </table>
      </div>
    </div>
  );
}

function TierRows({ stats }: { stats: LadderStats }) {
  const { tierThresholds: thresholds } = stats;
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
