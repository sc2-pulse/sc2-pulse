import type { ReactNode } from "react";
import { LEAGUE } from "../../../core/domain/enums";
import { enumOfId } from "../../../core/domain/enumUtil";
import type { Clan } from "../../../core/queries/clans";
import { classNames } from "../../../ui/classNames";
import { useFormats } from "../../../ui/formats";
import { LeagueIcons } from "../../../ui/LeagueIcons";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { rowKeys } from "../../../ui/rowKeys";
import { ClanBufferToggle } from "../../../ui/BufferToggle";
import { gamesPerActiveMemberPerDay } from "../model";
import { ClanTagLink } from "./ClanTagLink";

export interface ClanTableProps {
  /** The `.table-responsive` container's id. */
  containerId?: string;
  id: string;
  className?: string | undefined;
  clans: readonly Clan[];
  /** Content before the misc cell's toggle, e.g. the buffer's group select. */
  miscPrefix?: (clan: Clan) => ReactNode;
  /** For lists whose clans change all at once, see {@link rowKeys}. */
  reuseRows?: boolean;
}

export function ClanTable({
  containerId,
  id,
  className,
  clans,
  miscPrefix,
  reuseRows = false,
}: ClanTableProps) {
  const keys = rowKeys(clans, ({ id }) => id, reuseRows);
  return (
    <div id={containerId} className="table-responsive">
      <table
        id={id}
        className={classNames("table table-sm table-hover", className)}
      >
        <thead>
          <tr>
            <th>Avg league</th>
            <th>Region</th>
            <th>Tag</th>
            <th>Active members</th>
            <th>Members</th>
            <th>Avg MMR</th>
            <th className="font-small-6">Games per active member per day</th>
            <th>Name</th>
            <th>Misc</th>
          </tr>
        </thead>
        <tbody>
          {clans.map((clan) => (
            <ClanRow
              key={keys.get(clan)}
              clan={clan}
              miscPrefix={miscPrefix?.(clan)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClanRow({ clan, miscPrefix }: { clan: Clan; miscPrefix: ReactNode }) {
  const formats = useFormats();
  const region = clan.region.toLowerCase();
  const league =
    clan.avgLeagueType == null ? null : enumOfId(clan.avgLeagueType, LEAGUE);
  const games = gamesPerActiveMemberPerDay(clan);
  return (
    <tr data-clan-id={clan.id ?? undefined}>
      <td>
        {league !== null && <LeagueIcons league={league} tierType={null} />}
      </td>
      <td>
        <img
          src={REGION_FLAG_URLS.get(region)}
          alt={region}
          title={region}
          className="table-image-long"
        />
      </td>
      <td>
        <ClanTagLink clan={clan} />
      </td>
      <td>{clan.activeMembers}</td>
      <td>{clan.members}</td>
      <td>{clan.avgRating}</td>
      <td>{games === null ? null : formats.decimal.format(games)}</td>
      <td className="cell-main complex">{clan.name}</td>
      <td className="text-nowrap misc text-right">
        {miscPrefix}
        <ClanBufferToggle clan={clan} />
      </td>
    </tr>
  );
}
