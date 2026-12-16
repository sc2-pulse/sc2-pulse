import { CLAN_MEMBER_EVENT_TYPE } from "../../../core/domain/enums";
import type { ClanMemberEventType } from "../../../core/domain/enums";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import { useFormats } from "../../../ui/formats";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { ClanTagLink } from "../../clan";
import { PlayerLink } from "../../player";
import type { ClanHistoryRow } from "../model";

// Legacy `ElementUtil.createIcoFontElement` of the event type (complete class
// names, plan §6.9).
const EVENT_ICON_CLASSES: ReadonlyMap<ClanMemberEventType, string> = new Map<
  ClanMemberEventType,
  string
>([
  [CLAN_MEMBER_EVENT_TYPE.JOIN, "text-success icofont-arrow-right"],
  [CLAN_MEMBER_EVENT_TYPE.LEAVE, "text-danger icofont-arrow-left"],
]);

export interface ClanHistoryTableProps {
  id: string;
  rows: readonly ClanHistoryRow[];
}

// Legacy `fragments/table :: clan-history` filled by
// `ClanUtil.updateClanHistoryTable`.
export function ClanHistoryTable({ id, rows }: ClanHistoryTableProps) {
  const formats = useFormats();
  return (
    <div className="table-responsive">
      <table
        id={id}
        className="table table-sm table-hover inline-table clan-history"
      >
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Player</th>
            <th scope="col">Action</th>
            <th scope="col">R</th>
            <th scope="col">Clan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const region = row.clan.region.toLowerCase();
            return (
              // Events have no id; rows are only ever appended.
              <tr key={index}>
                <td>
                  {formats.dateTime.format(parseIsoDateTime(row.event.created))}
                </td>
                <td className="text-right">
                  <span className="team-member-info col-lg-12 col-md-12">
                    <PlayerLink member={row.character.members} />
                  </span>
                </td>
                <td>
                  <span
                    className={EVENT_ICON_CLASSES.get(row.type)}
                    title={row.type.description}
                  />
                </td>
                <td>
                  <img
                    src={REGION_FLAG_URLS.get(region)}
                    alt={region}
                    title={region}
                    className="table-image-long"
                  />
                </td>
                <td className="cell-main text-left">
                  <ClanTagLink clan={row.clan} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
