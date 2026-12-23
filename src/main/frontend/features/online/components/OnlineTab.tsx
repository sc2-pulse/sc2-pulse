import { seasonStateQuery } from "../../../core/queries/seasonState";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  defaultOnlineParams,
  onlineParamsOfUrl,
  onlineSearchParams,
  parseOnlineForm,
  type OnlineParams,
} from "../model";
import { ONLINE_PATH, onlineUrlQuery } from "../urlQuery";
import { OnlineData } from "./OnlineData";
import { OnlineForm } from "./OnlineForm";

export interface OnlineTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
}

/** The period of the URL; null if it's invalid (the loader reports it). */
function urlPeriod(search: string): OnlineParams | null {
  try {
    return onlineParamsOfUrl(new URLSearchParams(search));
  } catch {
    return null;
  }
}

// Legacy `fragments/main-section :: online`. The route's loader requests the
// URL's period; a submit only changes the URL.
export function OnlineTab({ search, showError }: OnlineTabProps) {
  const client = useApiClient();
  const form = useUrlForm(ONLINE_PATH);
  const { data: states, status } = useUrlQuery(() =>
    onlineUrlQuery(client, new URLSearchParams(search)),
  );

  const submit = (fields: URLSearchParams) => {
    let params: OnlineParams;
    try {
      params = parseOnlineForm(fields);
    } catch (error) {
      showError(error);
      return;
    }
    form.submit(
      onlineSearchParams(params),
      seasonStateQuery(client, params.to, params.period),
    );
  };

  return (
    <>
      <header>
        <h2>Online</h2>
        <p>
          Ranked ladder activity. See{" "}
          <a href="https://sc2arcade.com/stats" target="_blank">
            sc2arcade
          </a>{" "}
          for arcade stats. Co-op and unranked ladder stats are unknown.
        </p>
        <OnlineForm
          period={urlPeriod(search) ?? defaultOnlineParams()}
          onSubmit={submit}
        />
      </header>
      <div
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {states === undefined ? (
          <LoadingIndicator status={status} />
        ) : (
          <>
            <FloatingLoadingIndicator status={status} />
            <OnlineData states={states} />
          </>
        )}
      </div>
    </>
  );
}
