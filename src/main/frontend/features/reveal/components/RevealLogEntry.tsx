import { groupHref } from "../../../core/domain/group";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import { classNames } from "../../../ui/classNames";
import { useFormats } from "../../../ui/formats";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import {
  LOG_ACTION_CLASSES,
  logAuthorName,
  logDataRows,
  logEntityLinks,
  type LogEntities,
  type RevealLogEntry as LogEntry,
} from "../model";

export interface RevealLogEntryProps {
  entry: LogEntry;
  entities: LogEntities;
}

/**
 * Legacy `RevealUtil.renderLogEntry`: author, action, table and time; links
 * to the accounts and players the entry names (new tabs); the row's data with
 * the changed values.
 */
export function RevealLogEntry({ entry, entities }: RevealLogEntryProps) {
  const { contextPath } = useRuntimeConfig();
  const formats = useFormats();
  const { action, table, created } = entry.entry;
  const links = logEntityLinks(entry, entities);
  const rows = logDataRows(entry);
  return (
    <article className="entry d-flex flex-column gap-1 mb-4">
      <header className="bg-transparent-05 d-flex flex-wrap-gap p-2">
        <address className="author">
          {logAuthorName(entry.entry, entities.accounts)}
        </address>
        <span className={classNames("action", LOG_ACTION_CLASSES[action])}>
          {action}
        </span>
        <span className="table-name text-info">{table}</span>
        <time className="text-secondary" dateTime={created}>
          {formats.dateTime.format(parseIsoDateTime(created))}
        </time>
      </header>
      <div className="content d-flex flex-column gap-1 px-2">
        <div
          className={classNames(
            "entities d-flex flex-wrap-gap",
            links.length === 0 && "d-none",
          )}
        >
          {links.map(({ ids, text }) => (
            <a
              key={groupHref(contextPath, ids)}
              href={groupHref(contextPath, ids)}
              target="_blank"
            >
              {text}
            </a>
          ))}
        </div>
        {rows.length === 0 ? (
          <div className="d-none"></div>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm table-hover">
              <thead>
                <tr></tr>
              </thead>
              <tbody>
                {rows.map(({ column, value, changedValue }) => (
                  <tr key={column}>
                    <th scope="row">{column}</th>
                    <td
                      className={classNames(
                        changedValue !== undefined && "text-danger",
                      )}
                    >
                      {value}
                    </td>
                    <td className="text-success">{changedValue ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  );
}
