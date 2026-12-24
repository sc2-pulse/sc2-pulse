import { LOADING_STATUS } from "../../../core/domain/enums";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import {
  AUDIT_LOG_ACTIONS,
  isAuditLogAction,
  type RevealLogFilter,
} from "../../../core/queries/reveal";
import {
  REVEAL_LOG_ACTION,
  REVEAL_LOG_REVEALER,
} from "../../../core/settings/keys";
import { useFormats } from "../../../ui/formats";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useSettingState } from "../../../ui/settings";
import { useCursorPages } from "../../../ui/useCursorPages";
import { accountName } from "../../group";
import type { RevealController } from "../controller";
import type { RevealLogEntry as LogEntry } from "../model";
import { RevealLogEntry } from "./RevealLogEntry";
import { useRevealState } from "./useRevealState";

const EXCLUDE_SYSTEM = "EXCLUDE_SYSTEM";

/**
 * Legacy `RevealUtil.updateLogEntries`: a revealer's entries (a numeric
 * account id), every author's but the system's, or everyone's; one action or
 * all.
 */
export function revealLogFilter(
  revealer: string,
  action: string,
): RevealLogFilter {
  const authorAccountId = Number.parseInt(revealer, 10);
  return {
    ...(Number.isNaN(authorAccountId) ? {} : { authorAccountId }),
    ...(isAuditLogAction(action) ? { action } : {}),
    excludeSystemAuthor: revealer === EXCLUDE_SYSTEM,
  };
}

export interface RevealLogProps {
  controller: RevealController;
}

/**
 * The revealer log (legacy `.log`): who revealed the shown account, the
 * filters (stored), the entries, loaded while the indicator is near the
 * viewport. Every open starts over; another filter replaces the shown entries
 * once its first page is loaded.
 */
export function RevealLog({ controller }: RevealLogProps) {
  const { openId, blame, revealers, logEntities } = useRevealState(controller);
  const formats = useFormats();
  const [revealer, setRevealer] = useSettingState(REVEAL_LOG_REVEALER);
  const [action, setAction] = useSettingState(REVEAL_LOG_ACTION);
  const filter = revealLogFilter(revealer, action);
  const { items, isReplacing, status, observeIndicator } =
    useCursorPages<LogEntry>({
      key: String(openId),
      filter: `${revealer}:${action}`,
      enabled: openId > 0,
      loadPage: (after) => controller.loadLogPage(filter, after),
    });
  return (
    <section className="log">
      <section className="blame text-info">
        {blame !== null && (
          <>
            {`Revealed by ${blame.author} on ${formats.dateTime.format(
              parseIsoDateTime(blame.created),
            )}`}
            <div className="c-divider-hr"></div>
          </>
        )}
      </section>
      <section>
        <header>
          <form
            id="form-reveal-log"
            className="form-inline d-flex form-flex form-group-column flex-wrap-gap row-gap-1-5 justify-content-center mb-3"
          >
            <div className="form-group d-flex flex-wrap-gap-05">
              <label htmlFor="reveal-log-revealer" className="d-flex gap-tiny">
                Revealer
              </label>
              <select
                className="form-control"
                id="reveal-log-revealer"
                name="revealer"
                required
                value={revealer}
                onChange={(event) => {
                  setRevealer(event.target.value);
                }}
              >
                <option value="ALL">All</option>
                <option value={EXCLUDE_SYSTEM}>Non-system</option>
                {revealers.map((account) => (
                  <option key={account.id} value={String(account.id)}>
                    {accountName(account)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group d-flex flex-wrap-gap-05">
              <label htmlFor="reveal-log-action" className="d-flex gap-tiny">
                Action
              </label>
              <select
                className="form-control"
                id="reveal-log-action"
                name="action"
                required
                value={action}
                onChange={(event) => {
                  setAction(event.target.value);
                }}
              >
                <option value="ALL">ALL</option>
                {AUDIT_LOG_ACTIONS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </form>
        </header>
        <div id="reveal-log-entries-container" className="position-relative">
          {isReplacing && (
            <FloatingLoadingIndicator status={LOADING_STATUS.IN_PROGRESS} />
          )}
          <div id="reveal-log-entries" className="log-entries">
            {items.map((entry) => (
              <RevealLogEntry
                key={entry.entry.id}
                entry={entry}
                entities={logEntities}
              />
            ))}
          </div>
          <LoadingIndicator ref={observeIndicator} status={status} />
        </div>
      </section>
    </section>
  );
}
